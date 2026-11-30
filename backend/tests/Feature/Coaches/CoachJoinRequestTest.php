<?php

use App\Enums\CoachJoinRequestStatus;
use App\Enums\Role;
use App\Models\CoachJoinRequest;
use App\Models\Organization;
use App\Models\User;
use App\Notifications\PlatformNotification;
use Illuminate\Support\Facades\Notification;

/**
 * A club with one admin, and a coach who is not on its staff yet.
 *
 * @return array{0: Organization, 1: User, 2: User}
 */
function clubAndOutsideCoach(): array
{
    $admin = User::factory()->withRole(Role::OrgAdmin)->create();
    $club = Organization::factory()->administeredBy($admin)->create(['slug' => 'remera-fa', 'name' => 'Remera FA']);
    $coach = User::factory()->coach()->create(['first_name' => 'Aline', 'last_name' => 'Uwase']);

    return [$club, $admin, $coach];
}

describe('asking to join a club', function () {
    it('lets a coach ask and tells the club admins', function () {
        Notification::fake();
        [, $admin, $coach] = clubAndOutsideCoach();

        $this->withToken(bearerFor($coach))
            ->postJson('/api/v1/organizations/remera-fa/coach-requests', ['message' => 'I coach U14 girls in Gasabo.'])
            ->assertCreated()
            ->assertJsonPath('data.status', 'PENDING')
            ->assertJsonPath('data.organization.slug', 'remera-fa');

        Notification::assertSentTo($admin, PlatformNotification::class, fn (PlatformNotification $notification): bool => $notification->toArray($admin)['kind'] === 'COACH_REQUEST');
    });

    it('only lets coaches ask', function () {
        clubAndOutsideCoach();
        $guardian = User::factory()->guardian()->create();

        $this->withToken(bearerFor($guardian))
            ->postJson('/api/v1/organizations/remera-fa/coach-requests')
            ->assertForbidden();
    });

    it('rejects a second request while the first is waiting', function () {
        [, , $coach] = clubAndOutsideCoach();
        $this->withToken(bearerFor($coach))->postJson('/api/v1/organizations/remera-fa/coach-requests')->assertCreated();

        $this->withToken(bearerFor($coach))
            ->postJson('/api/v1/organizations/remera-fa/coach-requests')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['message' => 'already asked']);
    });

    it('rejects a request from a coach already on the staff', function () {
        [$club, $admin, $coach] = clubAndOutsideCoach();
        $club->coaches()->attach($coach->id, ['appointed_by_id' => $admin->id]);

        $this->withToken(bearerFor($coach))
            ->postJson('/api/v1/organizations/remera-fa/coach-requests')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['message' => 'already coach']);
    });

    it('makes a coach wait before asking again after a decline', function () {
        [$club, , $coach] = clubAndOutsideCoach();
        CoachJoinRequest::factory()->declined(now()->subDays(5))->create(['organization_id' => $club->id, 'user_id' => $coach->id]);

        $this->withToken(bearerFor($coach))
            ->postJson('/api/v1/organizations/remera-fa/coach-requests')
            ->assertUnprocessable();

        $this->travel(CoachJoinRequest::ASK_AGAIN_AFTER_DECLINE_DAYS)->days();

        $this->withToken(bearerFor($coach))
            ->postJson('/api/v1/organizations/remera-fa/coach-requests')
            ->assertCreated()
            ->assertJsonPath('data.status', 'PENDING');

        expect(CoachJoinRequest::count())->toBe(1);
    });

    it('lists a coach’s own requests and lets them withdraw a waiting one', function () {
        [$club, , $coach] = clubAndOutsideCoach();
        $request = CoachJoinRequest::factory()->create(['organization_id' => $club->id, 'user_id' => $coach->id]);
        CoachJoinRequest::factory()->create();

        $this->withToken(bearerFor($coach))
            ->getJson('/api/v1/me/coach-requests')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.organization.name', 'Remera FA');

        $this->withToken(bearerFor($coach))->deleteJson("/api/v1/coach-requests/{$request->id}")->assertNoContent();

        expect(CoachJoinRequest::whereKey($request->id)->exists())->toBeFalse();
    });

    it('does not let anyone else withdraw a coach’s request', function () {
        [$club, , $coach] = clubAndOutsideCoach();
        $request = CoachJoinRequest::factory()->create(['organization_id' => $club->id, 'user_id' => $coach->id]);
        $otherCoach = User::factory()->coach()->create();

        $this->withToken(bearerFor($otherCoach))->deleteJson("/api/v1/coach-requests/{$request->id}")->assertNotFound();
    });
});

describe('answering coach requests', function () {
    it('shows club admins the waiting requests only', function () {
        [$club, $admin, $coach] = clubAndOutsideCoach();
        CoachJoinRequest::factory()->create(['organization_id' => $club->id, 'user_id' => $coach->id]);
        CoachJoinRequest::factory()->declined()->create(['organization_id' => $club->id]);

        $this->withToken(bearerFor($admin))
            ->getJson('/api/v1/organizations/remera-fa/coach-requests')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.coach.name', 'Aline Uwase');
    });

    it('hides a club’s requests from people who do not run it', function () {
        [, , $coach] = clubAndOutsideCoach();

        $this->withToken(bearerFor($coach))
            ->getJson('/api/v1/organizations/remera-fa/coach-requests')
            ->assertForbidden();
    });

    it('adds the coach to the club when an admin accepts', function () {
        Notification::fake();
        [$club, $admin, $coach] = clubAndOutsideCoach();
        $request = CoachJoinRequest::factory()->create(['organization_id' => $club->id, 'user_id' => $coach->id]);

        $this->withToken(bearerFor($admin))
            ->postJson("/api/v1/organizations/remera-fa/coach-requests/{$request->id}/accept", ['title' => 'U14 coach'])
            ->assertCreated()
            ->assertJsonPath('data.name', 'Aline Uwase')
            ->assertJsonPath('data.title', 'U14 coach');

        expect($coach->fresh()->isLinkedCoach())->toBeTrue()
            ->and($request->fresh()->status)->toBe(CoachJoinRequestStatus::Accepted)
            ->and($request->fresh()->responded_by_id)->toBe($admin->id);
        Notification::assertSentTo($coach, PlatformNotification::class, fn (PlatformNotification $notification): bool => $notification->toArray($coach)['kind'] === 'COACH_APPOINTED');
    });

    it('tells the coach when an admin declines', function () {
        Notification::fake();
        [$club, $admin, $coach] = clubAndOutsideCoach();
        $request = CoachJoinRequest::factory()->create(['organization_id' => $club->id, 'user_id' => $coach->id]);

        $this->withToken(bearerFor($admin))
            ->postJson("/api/v1/organizations/remera-fa/coach-requests/{$request->id}/decline")
            ->assertOk()
            ->assertJsonPath('data.status', 'DECLINED');

        expect($coach->fresh()->isLinkedCoach())->toBeFalse();
        Notification::assertSentTo($coach, PlatformNotification::class, fn (PlatformNotification $notification): bool => $notification->toArray($coach)['kind'] === 'COACH_REQUEST_DECLINED');
    });

    it('does not answer a request twice', function () {
        [$club, $admin, $coach] = clubAndOutsideCoach();
        $request = CoachJoinRequest::factory()->declined()->create(['organization_id' => $club->id, 'user_id' => $coach->id]);

        $this->withToken(bearerFor($admin))
            ->postJson("/api/v1/organizations/remera-fa/coach-requests/{$request->id}/accept")
            ->assertUnprocessable();
    });

    it('does not let one club answer another club’s request', function () {
        [, $admin] = clubAndOutsideCoach();
        $request = CoachJoinRequest::factory()->create();

        $this->withToken(bearerFor($admin))
            ->postJson("/api/v1/organizations/remera-fa/coach-requests/{$request->id}/accept")
            ->assertNotFound();
    });
});

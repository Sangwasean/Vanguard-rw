<?php

use App\Enums\Role;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\User;

function eventPayload(array $overrides = []): array
{
    $start = now()->addDays(10)->setTime(9, 0);

    return array_replace_recursive([
        'type' => 'TRYOUT',
        'visibility' => 'PUBLIC',
        'sport' => 'BASKETBALL',
        'title' => 'Huye youth basketball tryout',
        'description' => 'Bring trainers and water. Drills, then small-sided games.',
        'startsAt' => $start->toIso8601String(),
        'endsAt' => $start->copy()->addHours(4)->toIso8601String(),
        'feeRwf' => 2000,
        'capacity' => 40,
        'minAge' => 13,
        'maxAge' => 17,
        'hostName' => 'Huye Hoops Academy',
        'location' => ['province' => 'Southern Province', 'district' => 'Huye'],
        'venueName' => 'University court',
        'lat' => -2.6,
        'lng' => 29.74,
    ], $overrides);
}

describe('public listing', function () {
    it('lists upcoming published public events with registration counts', function () {
        $event = Event::factory()->create();
        EventRegistration::factory()->count(2)->for($event)->create();
        Event::factory()->past()->create();
        Event::factory()->cancelled()->create();
        Event::factory()->create(['visibility' => 'INVITE_ONLY']);
        Event::factory()->create(['published_at' => null]);

        $this->getJson('/api/v1/events')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', (string) $event->id)
            ->assertJsonPath('data.0.registered', 2)
            ->assertJsonPath('data.0.host', 'Remera Football Academy')
            ->assertJsonPath('data.0.venue', 'Kimironko pitch')
            ->assertJsonPath('data.0.isOrganizer', false);
    });

    it('shows an event page without sign-in, including invite-only events opened by link', function () {
        $event = Event::factory()->create(['visibility' => 'INVITE_ONLY']);

        $this->getJson("/api/v1/events/{$event->id}")
            ->assertOk()
            ->assertJsonPath('data.title', $event->title)
            ->assertJsonPath('data.acceptingRegistrations', true);
    });

    it('hides unpublished events from everyone but the organiser', function () {
        $event = Event::factory()->create(['published_at' => null]);

        $this->getJson("/api/v1/events/{$event->id}")->assertNotFound();

        $this->withToken(bearerFor($event->organizer))
            ->getJson("/api/v1/events/{$event->id}")
            ->assertOk()
            ->assertJsonPath('data.isOrganizer', true);
    });
});

describe('organising', function () {
    it('lets organisers, clubs and admins publish an event', function (Role $role) {
        $organizer = User::factory()->withRole($role)->create();

        $this->withToken(bearerFor($organizer))
            ->postJson('/api/v1/events', eventPayload())
            ->assertCreated()
            ->assertJsonPath('data.title', 'Huye youth basketball tryout')
            ->assertJsonPath('data.district', 'Huye')
            ->assertJsonPath('data.feeRwf', 2000)
            ->assertJsonPath('data.registered', 0)
            ->assertJsonPath('data.isOrganizer', true);

        expect(Event::firstOrFail()->organizer_id)->toBe($organizer->id)
            ->and(Event::firstOrFail()->isPublished())->toBeTrue();
    })->with([Role::EventOrganizer, Role::OrgAdmin, Role::SuperAdmin]);

    it('refuses guardians, scouts and accounts without a role', function (?Role $role) {
        $user = $role ? User::factory()->withRole($role)->create() : User::factory()->create();

        $this->withToken(bearerFor($user))
            ->postJson('/api/v1/events', eventPayload())
            ->assertForbidden();

        expect(Event::count())->toBe(0);
    })->with(['guardian' => [Role::Guardian], 'scout' => [Role::Scout], 'no role' => [null]]);

    it('validates dates, ages and the location', function () {
        $organizer = User::factory()->withRole(Role::EventOrganizer)->create();

        $this->withToken(bearerFor($organizer))
            ->postJson('/api/v1/events', eventPayload([
                'startsAt' => now()->subDay()->toIso8601String(),
                'minAge' => 18,
                'maxAge' => 12,
                'location' => ['province' => 'Southern Province', 'district' => 'Gasabo'],
                'lat' => 10,
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['startsAt', 'maxAge', 'lat']);

        $this->withToken(bearerFor($organizer))
            ->postJson('/api/v1/events', eventPayload([
                'location' => ['province' => 'Southern Province', 'district' => 'Gasabo'],
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['location.district']);
    });

    it('lets the organiser edit, but not below the number already registered', function () {
        $event = Event::factory()->create();
        EventRegistration::factory()->count(3)->for($event)->create();
        $token = bearerFor($event->organizer);

        $this->withToken($token)
            ->putJson("/api/v1/events/{$event->id}", eventPayload(['capacity' => 2]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['capacity']);

        $this->withToken($token)
            ->putJson("/api/v1/events/{$event->id}", eventPayload(['capacity' => 5, 'title' => 'Updated tryout title']))
            ->assertOk()
            ->assertJsonPath('data.title', 'Updated tryout title')
            ->assertJsonPath('data.registered', 3);
    });

    it('stops other organisers editing or cancelling an event', function () {
        $event = Event::factory()->create();
        $otherToken = bearerFor(User::factory()->withRole(Role::EventOrganizer)->create());

        $this->withToken($otherToken)->putJson("/api/v1/events/{$event->id}", eventPayload())->assertForbidden();
        $this->withToken($otherToken)->postJson("/api/v1/events/{$event->id}/cancel")->assertForbidden();

        expect($event->fresh()->isCancelled())->toBeFalse();
    });

    it('cancels an event and keeps it for families to see', function () {
        $event = Event::factory()->create();

        $this->withToken(bearerFor($event->organizer))
            ->postJson("/api/v1/events/{$event->id}/cancel")
            ->assertOk()
            ->assertJsonPath('data.cancelled', true)
            ->assertJsonPath('data.acceptingRegistrations', false);

        $this->getJson('/api/v1/events')->assertJsonCount(0, 'data');
    });

    it('lists the organiser’s own events, past and future', function () {
        $organizer = User::factory()->withRole(Role::EventOrganizer)->create();
        Event::factory()->for($organizer, 'organizer')->create();
        Event::factory()->past()->for($organizer, 'organizer')->create();
        Event::factory()->create();

        $this->withToken(bearerFor($organizer))
            ->getJson('/api/v1/me/events')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    });
});

<?php

use App\Enums\Role;
use App\Models\AthleteCoachNote;
use App\Models\AthleteProfile;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use App\Models\User;
use App\Notifications\PlatformNotification;
use Illuminate\Support\Facades\Notification;

/**
 * A club with an admin, a coach on its staff and one athlete confirmed on its roster.
 *
 * @return array{0: Organization, 1: User, 2: User, 3: AthleteProfile}
 */
function clubWithCoach(): array
{
    $admin = User::factory()->withRole(Role::OrgAdmin)->create();
    $club = Organization::factory()->administeredBy($admin)->create(['slug' => 'remera-fa', 'name' => 'Remera FA']);
    $coach = User::factory()->coach()->create(['first_name' => 'Didier', 'last_name' => 'Nshimiyimana']);
    $club->coaches()->attach($coach->id, ['appointed_by_id' => $admin->id, 'title' => 'U16 coach']);

    $athlete = AthleteProfile::factory()->aged(15)->playing('SOCCER', 'LW')->create();
    OrganizationRosterEntry::factory()->confirmed()->create(['organization_id' => $club->id, 'athlete_profile_id' => $athlete->id]);

    return [$club, $admin, $coach, $athlete];
}

describe('becoming a coach', function () {
    it('lets a new account choose the coach role during onboarding', function () {
        $user = User::factory()->create(['account_type' => null, 'is_onboarded' => false]);

        $this->withToken(bearerFor($user))
            ->putJson('/api/v1/onboarding', ['goal' => 'coach'])
            ->assertOk()
            ->assertJsonPath('data.account_type', 'COACH')
            ->assertJsonPath('data.coach_linked', false);
    });

    it('gives a coach no access to athletes until a club adds them', function () {
        $coach = User::factory()->coach()->create();
        $athlete = AthleteProfile::factory()->create();

        expect($coach->canViewTalent())->toBeFalse();
        $this->withToken(bearerFor($coach))->getJson("/api/v1/athletes/{$athlete->slug}")->assertForbidden();
        $this->withToken(bearerFor($coach))->getJson('/api/v1/coach/squad')->assertOk()->assertJsonCount(0, 'data');
    });

    it('lets a club admin add a coach by email with a title, then remove them', function () {
        Notification::fake();
        $admin = User::factory()->withRole(Role::OrgAdmin)->create();
        $club = Organization::factory()->administeredBy($admin)->create();
        $coach = User::factory()->coach()->create(['email' => 'coach@example.com']);

        $this->withToken(bearerFor($admin))
            ->postJson("/api/v1/organizations/{$club->slug}/coaches", ['email' => 'COACH@example.com', 'title' => 'Goalkeeping coach'])
            ->assertCreated()
            ->assertJsonPath('data.title', 'Goalkeeping coach');

        expect($coach->fresh()->isLinkedCoach())->toBeTrue()
            ->and($coach->fresh()->canViewTalent())->toBeTrue();
        Notification::assertSentTo($coach, PlatformNotification::class);

        $this->withToken(bearerFor($admin))->getJson("/api/v1/organizations/{$club->slug}/coaches")->assertOk()->assertJsonCount(1, 'data');

        resetAuth();
        $this->withToken(bearerFor($admin))->deleteJson("/api/v1/organizations/{$club->slug}/coaches/{$coach->id}")->assertNoContent();

        expect($coach->fresh()->hasRole(Role::Coach))->toBeTrue()
            ->and($coach->fresh()->isLinkedCoach())->toBeFalse();
    });

    it('refuses accounts that hold another role', function (Role $role) {
        $admin = User::factory()->withRole(Role::OrgAdmin)->create();
        $club = Organization::factory()->administeredBy($admin)->create();
        User::factory()->withRole($role)->create(['email' => 'someone@example.com']);

        $this->withToken(bearerFor($admin))
            ->postJson("/api/v1/organizations/{$club->slug}/coaches", ['email' => 'someone@example.com'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('email');
    })->with([Role::Guardian, Role::Scout, Role::Registrar, Role::SuperAdmin]);

    it('turns an account without a role into a coach when added', function () {
        $admin = User::factory()->withRole(Role::OrgAdmin)->create();
        $club = Organization::factory()->administeredBy($admin)->create();
        $person = User::factory()->create(['email' => 'new@example.com', 'account_type' => null, 'is_onboarded' => false]);

        $this->withToken(bearerFor($admin))
            ->postJson("/api/v1/organizations/{$club->slug}/coaches", ['email' => 'new@example.com'])
            ->assertCreated();

        expect($person->fresh()->hasRole(Role::Coach))->toBeTrue()
            ->and($person->fresh()->is_onboarded)->toBeTrue();
    });

    it('only lets the club’s own admins manage its coaches', function () {
        [$club] = clubWithCoach();
        $otherAdmin = User::factory()->withRole(Role::OrgAdmin)->create();

        $this->withToken(bearerFor($otherAdmin))->getJson("/api/v1/organizations/{$club->slug}/coaches")->assertForbidden();
    });

    it('lists coaches with their titles on the public club page', function () {
        [$club] = clubWithCoach();

        $this->getJson("/api/v1/organizations/{$club->slug}")
            ->assertOk()
            ->assertJsonPath('data.coaches.0.name', 'Didier Nshimiyimana')
            ->assertJsonPath('data.coaches.0.title', 'U16 coach')
            ->assertJsonMissingPath('data.coaches.0.email');
    });
});

describe('the coach’s squad', function () {
    it('lists the club’s rostered and managed athletes', function () {
        [$club, , $coach, $athlete] = clubWithCoach();
        $managed = AthleteProfile::factory()->unpublished()->create(['managed_by_organization_id' => $club->id]);
        AthleteProfile::factory()->create();

        $response = $this->withToken(bearerFor($coach))->getJson('/api/v1/coach/squad')->assertOk();

        $response->assertJsonPath('data.0.organization.slug', 'remera-fa')
            ->assertJsonPath('data.0.title', 'U16 coach');
        expect(collect($response->json('data.0.athletes'))->pluck('slug')->sort()->values()->all())
            ->toBe(collect([$athlete->slug, $managed->slug])->sort()->values()->all());
    });

    it('lets coaches open their own athletes, even unpublished ones', function () {
        [$club, , $coach] = clubWithCoach();
        $managed = AthleteProfile::factory()->unpublished()->create(['managed_by_organization_id' => $club->id]);
        $stranger = AthleteProfile::factory()->unpublished()->create();

        $this->withToken(bearerFor($coach))->getJson("/api/v1/athletes/{$managed->slug}")->assertOk();
        $this->withToken(bearerFor($coach))->getJson("/api/v1/athletes/{$stranger->slug}")->assertForbidden();
    });

    it('is only for coaches', function () {
        $this->withToken(bearerFor(User::factory()->guardian()->create()))->getJson('/api/v1/coach/squad')->assertForbidden();
    });
});

describe('coach notes', function () {
    it('lets a coach write a note that the family can read and is told about', function () {
        Notification::fake();
        [, , $coach, $athlete] = clubWithCoach();

        $this->withToken(bearerFor($coach))
            ->postJson("/api/v1/athletes/{$athlete->slug}/coach-notes", ['body' => 'Work on the weaker foot this month.'])
            ->assertCreated()
            ->assertJsonPath('data.author.name', 'Didier Nshimiyimana')
            ->assertJsonPath('data.organization.name', 'Remera FA')
            ->assertJsonPath('data.mine', true);

        Notification::assertSentTo($athlete->owner, PlatformNotification::class);

        resetAuth();
        $this->withToken(bearerFor($athlete->owner))
            ->getJson("/api/v1/athletes/{$athlete->slug}/coach-notes")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.body', 'Work on the weaker foot this month.')
            ->assertJsonPath('meta.canWrite', false);
    });

    it('keeps notes from scouts, other clubs’ coaches and strangers', function () {
        [, , , $athlete] = clubWithCoach();
        $otherCoach = User::factory()->coach()->create();
        Organization::factory()->create()->coaches()->attach($otherCoach->id);

        foreach ([User::factory()->approvedScout()->create(), $otherCoach, User::factory()->guardian()->create()] as $user) {
            resetAuth();
            $this->withToken(bearerFor($user))->getJson("/api/v1/athletes/{$athlete->slug}/coach-notes")->assertForbidden();
            $this->withToken(bearerFor($user))->postJson("/api/v1/athletes/{$athlete->slug}/coach-notes", ['body' => 'Hello there'])->assertForbidden();
        }
    });

    it('lets registrars read notes but not write them', function () {
        [$club, $admin, , $athlete] = clubWithCoach();
        $registrar = User::factory()->withRole(Role::Registrar)->create();
        $club->registrars()->attach($registrar->id, ['appointed_by_id' => $admin->id]);

        $this->withToken(bearerFor($registrar))->getJson("/api/v1/athletes/{$athlete->slug}/coach-notes")->assertOk();
        $this->withToken(bearerFor($registrar))->postJson("/api/v1/athletes/{$athlete->slug}/coach-notes", ['body' => 'Hello there'])->assertForbidden();
    });

    it('validates the note', function () {
        [, , $coach, $athlete] = clubWithCoach();

        $this->withToken(bearerFor($coach))
            ->postJson("/api/v1/athletes/{$athlete->slug}/coach-notes", ['body' => str_repeat('a', 1001)])
            ->assertJsonValidationErrors('body');
    });

    it('lets only the author delete a note', function () {
        [$club, , $coach, $athlete] = clubWithCoach();
        $colleague = User::factory()->coach()->create();
        $club->coaches()->attach($colleague->id);
        $note = AthleteCoachNote::factory()->create(['athlete_profile_id' => $athlete->id, 'organization_id' => $club->id, 'author_id' => $coach->id]);

        $this->withToken(bearerFor($colleague))->deleteJson("/api/v1/coach-notes/{$note->id}")->assertForbidden();
        resetAuth();
        $this->withToken(bearerFor($coach))->deleteJson("/api/v1/coach-notes/{$note->id}")->assertNoContent();

        expect(AthleteCoachNote::count())->toBe(0);
    });
});

describe('coach profiles', function () {
    it('shows a coach on a club’s staff to signed-in members, with their clubs and no contact details', function () {
        [, , $coach] = clubWithCoach();
        $coach->coachProfile()->create(['bio' => 'U16 girls coach.', 'sports' => ['SOCCER'], 'years_experience' => 8, 'qualifications' => 'CAF C licence']);

        $this->withToken(bearerFor(User::factory()->guardian()->create()))
            ->getJson("/api/v1/coaches/{$coach->id}")
            ->assertOk()
            ->assertJsonPath('data.name', 'Didier Nshimiyimana')
            ->assertJsonPath('data.bio', 'U16 girls coach.')
            ->assertJsonPath('data.yearsExperience', 8)
            ->assertJsonPath('data.qualifications', 'CAF C licence')
            ->assertJsonPath('data.clubs.0.name', 'Remera FA')
            ->assertJsonPath('data.clubs.0.title', 'U16 coach')
            ->assertJsonPath('data.isMe', false)
            ->assertJsonMissingPath('data.email')
            ->assertJsonMissingPath('data.phone');
    });

    it('hides coaches no club has added, except from themselves', function () {
        $coach = User::factory()->coach()->create();

        $this->withToken(bearerFor(User::factory()->guardian()->create()))->getJson("/api/v1/coaches/{$coach->id}")->assertNotFound();
        resetAuth();
        $this->withToken(bearerFor($coach))->getJson("/api/v1/coaches/{$coach->id}")->assertOk()->assertJsonPath('data.isMe', true)->assertJsonPath('data.clubs', []);
    });

    it('only shows coach accounts and requires sign-in', function () {
        [, $admin, $coach] = clubWithCoach();

        $this->getJson("/api/v1/coaches/{$coach->id}")->assertUnauthorized();
        $this->withToken(bearerFor($coach))->getJson("/api/v1/coaches/{$admin->id}")->assertNotFound();
    });

    it('lets a coach create and then update their profile', function () {
        $coach = User::factory()->coach()->create();
        $payload = ['bio' => 'Basketball coach.', 'sports' => ['BASKETBALL'], 'coachingTypes' => [['sport' => 'BASKETBALL', 'types' => ['HEAD_COACH']]], 'yearsExperience' => 5, 'qualifications' => 'FIBA level 1'];

        $this->withToken(bearerFor($coach))->putJson('/api/v1/me/coach-profile', $payload)
            ->assertOk()
            ->assertJsonPath('data.sports', ['BASKETBALL'])
            ->assertJsonPath('data.yearsExperience', 5);

        $this->withToken(bearerFor($coach))->putJson('/api/v1/me/coach-profile', [...$payload, 'yearsExperience' => 6])->assertOk();

        expect($coach->coachProfile()->count())->toBe(1)
            ->and($coach->coachProfile->years_experience)->toBe(6);
    });

    it('validates the coach profile and is only for coaches', function () {
        $coach = User::factory()->coach()->create();

        $this->withToken(bearerFor($coach))
            ->putJson('/api/v1/me/coach-profile', ['sports' => ['CRICKET'], 'yearsExperience' => 99])
            ->assertJsonValidationErrors(['sports.0', 'yearsExperience']);

        resetAuth();
        $this->withToken(bearerFor(User::factory()->guardian()->create()))
            ->putJson('/api/v1/me/coach-profile', ['sports' => []])
            ->assertForbidden();
    });
});

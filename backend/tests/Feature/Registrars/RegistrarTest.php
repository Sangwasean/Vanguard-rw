<?php

use App\Enums\Role;
use App\Enums\RosterStatus;
use App\Models\AthleteProfile;
use App\Models\AthleteRecordChange;
use App\Models\Event;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use App\Models\User;
use App\Notifications\AthleteClaimInvitation;
use App\Notifications\PlatformNotification;
use App\Policies\EventPolicy;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Notification;

/** A full registrar payload: unlike families, registrars must give positions, sides and milestones. */
function registrarPayload(array $overrides = []): array
{
    return array_replace_recursive([
        'organizationSlug' => 'remera-fa',
        'ownerEmail' => 'parent@example.com',
        'firstName' => 'Divine',
        'lastName' => 'Mukamana',
        'dateOfBirth' => Carbon::today('Africa/Kigali')->subYears(14)->subMonths(2)->toDateString(),
        'gender' => 'FEMALE',
        'location' => ['province' => 'City of Kigali', 'district' => 'Gasabo', 'sector' => 'Gisozi', 'cell' => null, 'village' => null],
        'bio' => null,
        'sports' => [
            ['sport' => 'SOCCER', 'isPrimary' => true, 'position' => 'LW', 'dominantSide' => 'LEFT', 'yearsPlaying' => 4, 'style' => null],
        ],
        'milestones' => [
            ['title' => 'District U15 champion', 'sport' => 'SOCCER', 'achievedOn' => '2026-06-01', 'source' => 'Gasabo district'],
        ],
        'consent' => true,
    ], $overrides);
}

function familyPayload(array $overrides = []): array
{
    return array_replace_recursive([
        'firstName' => 'Grace',
        'lastName' => 'Ingabire',
        'dateOfBirth' => Carbon::today('Africa/Kigali')->subYears(20)->subMonths(2)->toDateString(),
        'gender' => 'FEMALE',
        'location' => ['province' => 'City of Kigali', 'district' => 'Gasabo'],
        'sports' => [['sport' => 'VOLLEYBALL', 'isPrimary' => true]],
        'consent' => true,
    ], $overrides);
}

function clubWithRegistrar(): array
{
    $admin = User::factory()->withRole(Role::OrgAdmin)->create();
    $club = Organization::factory()->administeredBy($admin)->create(['slug' => 'remera-fa', 'name' => 'Remera FA']);
    $registrar = User::factory()->withRole(Role::Registrar)->create();
    $club->registrars()->attach($registrar->id, ['appointed_by_id' => $admin->id]);

    return [$club, $admin, $registrar];
}

describe('appointing registrars', function () {
    it('lets a club admin appoint a registrar by email and remove them again', function () {
        $admin = User::factory()->withRole(Role::OrgAdmin)->create();
        $club = Organization::factory()->administeredBy($admin)->create();
        $person = User::factory()->create(['email' => 'clerk@example.com']);

        $this->withToken(bearerFor($admin))
            ->postJson("/api/v1/organizations/{$club->slug}/registrars", ['email' => 'CLERK@example.com'])
            ->assertCreated()
            ->assertJsonPath('data.email', 'clerk@example.com');

        expect($person->fresh()->account_type)->toBe(Role::Registrar)
            ->and($person->fresh()->registrarOrganizations()->count())->toBe(1);

        $this->withToken(bearerFor($admin))
            ->getJson("/api/v1/organizations/{$club->slug}/registrars")
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->withToken(bearerFor($admin))
            ->deleteJson("/api/v1/organizations/{$club->slug}/registrars/{$person->id}")
            ->assertNoContent();

        expect($person->fresh()->account_type)->toBeNull();
    });

    it('refuses accounts that cannot become registrars', function (Closure $makeUser, string $message) {
        $admin = User::factory()->withRole(Role::OrgAdmin)->create();
        $club = Organization::factory()->administeredBy($admin)->create();
        $user = $makeUser();

        $this->withToken(bearerFor($admin))
            ->postJson("/api/v1/organizations/{$club->slug}/registrars", ['email' => $user->email])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['email' => $message]);
    })->with([
        'platform admin' => [fn () => User::factory()->withRole(Role::SuperAdmin)->create(), 'admin or organiser role'],
        'unverified' => [fn () => User::factory()->unverified()->create(), 'not verified'],
        'owns athletes' => [fn () => AthleteProfile::factory()->create()->owner, 'manages athlete profiles'],
    ]);

    it('stops anyone but the club admins appointing registrars', function () {
        [$club] = clubWithRegistrar();
        $person = User::factory()->create();

        $this->withToken(bearerFor(User::factory()->withRole(Role::OrgAdmin)->create()))
            ->postJson("/api/v1/organizations/{$club->slug}/registrars", ['email' => $person->email])
            ->assertForbidden();
    });
});

describe('registrar athlete entry', function () {
    it('creates an unpublished athlete awaiting the family and logs it', function () {
        Notification::fake();
        [$club, , $registrar] = clubWithRegistrar();

        $response = $this->withToken(bearerFor($registrar))
            ->postJson('/api/v1/registrar/athletes', registrarPayload())
            ->assertCreated()
            ->assertJsonPath('data.status', 'AWAITING_FAMILY')
            ->assertJsonPath('data.lastName', 'Mukamana')
            ->assertJsonPath('data.ownerEmail', 'parent@example.com')
            ->assertJsonPath('data.organization.slug', 'remera-fa')
            ->assertJsonPath('data.milestones.0.verified', true);

        $athlete = AthleteProfile::firstWhere('slug', $response->json('data.slug'));

        expect($athlete->isPublished())->toBeFalse()
            ->and($athlete->owner_id)->toBeNull()
            ->and($athlete->managed_by_organization_id)->toBe($club->id)
            ->and($athlete->recordChanges()->where('action', AthleteRecordChange::ACTION_CREATED)->count())->toBe(1);

        Notification::assertSentOnDemand(AthleteClaimInvitation::class, fn ($notification, $channels, AnonymousNotifiable $notifiable) => $notifiable->routes['mail'] === 'parent@example.com');
    });

    it('notifies a family that already has an account', function () {
        Notification::fake();
        [, , $registrar] = clubWithRegistrar();
        $guardian = User::factory()->guardian()->create(['email' => 'parent@example.com']);

        $this->withToken(bearerFor($registrar))->postJson('/api/v1/registrar/athletes', registrarPayload())->assertCreated();

        Notification::assertSentTo($guardian, PlatformNotification::class, fn (PlatformNotification $notification) => $notification->title === 'Remera FA added Divine');
    });

    it('requires the full sport details and a family email', function () {
        [, , $registrar] = clubWithRegistrar();

        $this->withToken(bearerFor($registrar))
            ->postJson('/api/v1/registrar/athletes', registrarPayload(['ownerEmail' => null]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['ownerEmail']);

        $this->withToken(bearerFor($registrar))
            ->postJson('/api/v1/registrar/athletes', registrarPayload([
                'sports' => [['sport' => 'SOCCER', 'isPrimary' => true, 'position' => null, 'dominantSide' => null, 'yearsPlaying' => null, 'style' => null]],
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['sports.0.position', 'sports.0.dominantSide']);
    });

    it('refuses an organisation the registrar does not belong to', function () {
        [, , $registrar] = clubWithRegistrar();
        Organization::factory()->create(['slug' => 'other-club']);

        $this->withToken(bearerFor($registrar))
            ->postJson('/api/v1/registrar/athletes', registrarPayload(['organizationSlug' => 'other-club']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['organizationSlug']);
    });

    it('keeps registrars to their own athletes and out of discovery and messaging', function () {
        [, , $registrar] = clubWithRegistrar();
        $stranger = AthleteProfile::factory()->create();

        $this->withToken(bearerFor($registrar))->getJson("/api/v1/registrar/athletes/{$stranger->slug}")->assertForbidden();
        $this->withToken(bearerFor($registrar))->getJson('/api/v1/discover/athletes')->assertForbidden();
        $this->withToken(bearerFor($registrar))->getJson('/api/v1/contact-requests')->assertOk()->assertJsonCount(0, 'data');
    });

    it('lists and corrects athletes, recording the change', function () {
        Notification::fake();
        [, , $registrar] = clubWithRegistrar();
        $slug = $this->withToken(bearerFor($registrar))->postJson('/api/v1/registrar/athletes', registrarPayload())->json('data.slug');

        $this->withToken(bearerFor($registrar))->getJson('/api/v1/registrar/athletes')->assertOk()->assertJsonCount(1, 'data');

        $this->withToken(bearerFor($registrar))
            ->putJson("/api/v1/registrar/athletes/{$slug}", registrarPayload([
                'organizationSlug' => null,
                'sports' => [['sport' => 'SOCCER', 'isPrimary' => true, 'position' => 'ST', 'dominantSide' => 'RIGHT', 'yearsPlaying' => 5, 'style' => null]],
            ]))
            ->assertOk()
            ->assertJsonPath('data.sports.0.position', 'ST');

        $change = AthleteProfile::firstWhere('slug', $slug)->recordChanges()->where('action', AthleteRecordChange::ACTION_UPDATED)->first();
        expect($change->changes)->toHaveKey('sports')
            ->and($change->user_id)->toBe($registrar->id);
    });

    it('also manages athletes on the club’s confirmed roster', function () {
        [$club, , $registrar] = clubWithRegistrar();
        $athlete = AthleteProfile::factory()->create();
        OrganizationRosterEntry::factory()->confirmed()->create(['organization_id' => $club->id, 'athlete_profile_id' => $athlete->id]);

        $this->withToken(bearerFor($registrar))
            ->getJson("/api/v1/registrar/athletes/{$athlete->slug}")
            ->assertOk()
            ->assertJsonPath('data.managedHere', false)
            ->assertJsonPath('data.ownerEmail', null);
    });
});

describe('family confirmation', function () {
    beforeEach(function () {
        Notification::fake();
        [$this->club, , $this->registrar] = clubWithRegistrar();
    });

    it('lets a guardian confirm and publish, joining the club roster', function () {
        $guardian = User::factory()->guardian()->create(['email' => 'parent@example.com']);
        $slug = $this->withToken(bearerFor($this->registrar))->postJson('/api/v1/registrar/athletes', registrarPayload())->json('data.slug');
        resetAuth();

        $this->withToken(bearerFor($guardian))
            ->getJson('/api/v1/me/athlete-claims')
            ->assertOk()
            ->assertJsonPath('data.0.slug', $slug)
            ->assertJsonPath('data.0.organization.name', 'Remera FA');

        $this->withToken(bearerFor($guardian))
            ->postJson("/api/v1/me/athlete-claims/{$slug}/confirm", ['publish' => true])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['guardianRelationship']);

        $this->withToken(bearerFor($guardian))
            ->postJson("/api/v1/me/athlete-claims/{$slug}/confirm", ['publish' => true, 'guardianRelationship' => 'parent'])
            ->assertOk()
            ->assertJsonPath('data.published', true);

        $athlete = AthleteProfile::firstWhere('slug', $slug);
        expect($athlete->owner_id)->toBe($guardian->id)
            ->and($athlete->isAwaitingOwner())->toBeFalse()
            ->and(OrganizationRosterEntry::where('athlete_profile_id', $athlete->id)->value('status'))->toBe(RosterStatus::Confirmed);

        $this->withToken(bearerFor($guardian))->getJson('/api/v1/me/athletes')->assertJsonCount(1, 'data');
        $this->withToken(bearerFor($guardian))->getJson('/api/v1/me/athlete-claims')->assertJsonCount(0, 'data');
    });

    it('shows the claim to someone who signs up later and makes an adult an athlete', function () {
        $slug = $this->withToken(bearerFor($this->registrar))
            ->postJson('/api/v1/registrar/athletes', registrarPayload([
                'ownerEmail' => 'olivier@example.com',
                'dateOfBirth' => Carbon::today('Africa/Kigali')->subYears(19)->subMonths(2)->toDateString(),
            ]))
            ->json('data.slug');
        resetAuth();

        $newcomer = User::factory()->create(['email' => 'olivier@example.com']);

        $this->withToken(bearerFor($newcomer))
            ->postJson("/api/v1/me/athlete-claims/{$slug}/confirm", ['publish' => false])
            ->assertOk()
            ->assertJsonPath('data.published', false);

        expect($newcomer->fresh()->account_type)->toBe(Role::Athlete);
    });

    it('lets the family decline, deleting the record', function () {
        $guardian = User::factory()->guardian()->create(['email' => 'parent@example.com']);
        $slug = $this->withToken(bearerFor($this->registrar))->postJson('/api/v1/registrar/athletes', registrarPayload())->json('data.slug');
        resetAuth();

        $this->withToken(bearerFor($guardian))->postJson("/api/v1/me/athlete-claims/{$slug}/decline")->assertNoContent();

        expect(AthleteProfile::where('slug', $slug)->exists())->toBeFalse();
    });

    it('hides the claim from everyone else, and the profile from scouts until confirmed', function () {
        $slug = $this->withToken(bearerFor($this->registrar))->postJson('/api/v1/registrar/athletes', registrarPayload())->json('data.slug');
        resetAuth();

        $this->withToken(bearerFor(User::factory()->guardian()->create()))
            ->postJson("/api/v1/me/athlete-claims/{$slug}/confirm", ['publish' => true, 'guardianRelationship' => 'parent'])
            ->assertNotFound();
        resetAuth();

        $this->withToken(bearerFor(User::factory()->approvedScout()->create()))
            ->getJson("/api/v1/athletes/{$slug}")
            ->assertForbidden();
    });

    it('shows the owner the change history', function () {
        $guardian = User::factory()->guardian()->create(['email' => 'parent@example.com']);
        $slug = $this->withToken(bearerFor($this->registrar))->postJson('/api/v1/registrar/athletes', registrarPayload())->json('data.slug');
        resetAuth();
        $this->withToken(bearerFor($guardian))->postJson("/api/v1/me/athlete-claims/{$slug}/confirm", ['publish' => true, 'guardianRelationship' => 'parent']);

        $this->withToken(bearerFor($guardian))
            ->getJson("/api/v1/athletes/{$slug}/history")
            ->assertOk()
            ->assertJsonPath('data.0.action', 'CONFIRMED')
            ->assertJsonPath('data.1.action', 'CREATED')
            ->assertJsonPath('data.1.by.organization', 'Remera FA');
        resetAuth();

        $this->withToken(bearerFor(User::factory()->approvedScout()->create()))
            ->getJson("/api/v1/athletes/{$slug}/history")
            ->assertForbidden();
    });
});

describe('athlete accounts and family entry', function () {
    it('lets an adult athlete publish one profile for themselves', function () {
        $athlete = User::factory()->withRole(Role::Athlete)->create();

        $this->withToken(bearerFor($athlete))->postJson('/api/v1/athletes', familyPayload())->assertCreated();
        $this->withToken(bearerFor($athlete))
            ->postJson('/api/v1/athletes', familyPayload(['firstName' => 'Second']))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['firstName']);
    });

    it('refuses an athlete account for someone under 18', function () {
        $athlete = User::factory()->withRole(Role::Athlete)->create();

        $this->withToken(bearerFor($athlete))
            ->postJson('/api/v1/athletes', familyPayload(['dateOfBirth' => Carbon::today('Africa/Kigali')->subYears(15)->toDateString()]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['dateOfBirth']);
    });

    it('accepts a family profile without positions or milestones', function () {
        $guardian = User::factory()->guardian()->create();

        $this->withToken(bearerFor($guardian))
            ->postJson('/api/v1/athletes', familyPayload([
                'dateOfBirth' => Carbon::today('Africa/Kigali')->subYears(13)->subMonths(1)->toDateString(),
                'sports' => [['sport' => 'SOCCER', 'isPrimary' => true]],
                'guardianRelationship' => 'parent',
            ]))
            ->assertCreated()
            ->assertJsonPath('data.sports.0.position', null);
    });

    it('keeps the club’s sport details and milestones when the owner edits', function () {
        $athlete = AthleteProfile::factory()->playing('SOCCER', 'ST')->create();
        $athlete->milestones()->create(['title' => 'Cup winner', 'sport' => 'SOCCER', 'achieved_on' => '2026-05-01']);

        $this->withToken(bearerFor($athlete->owner))
            ->putJson("/api/v1/athletes/{$athlete->slug}", familyPayload([
                'dateOfBirth' => $athlete->date_of_birth->toDateString(),
                'guardianRelationship' => 'parent',
                'sports' => [['sport' => 'SOCCER', 'isPrimary' => true]],
            ]))
            ->assertOk()
            ->assertJsonPath('data.sports.0.position', 'ST')
            ->assertJsonPath('data.milestones.0.title', 'Cup winner');
    });

    it('lets athletes register for events like guardians', function () {
        expect((new EventPolicy)->register(User::factory()->withRole(Role::Athlete)->create(), Event::factory()->create()))->toBeTrue()
            ->and((new EventPolicy)->register(User::factory()->withRole(Role::Registrar)->create(), Event::factory()->create()))->toBeFalse();
    });
});

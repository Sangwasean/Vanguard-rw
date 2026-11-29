<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

function athletePayload(array $overrides = []): array
{
    return array_replace_recursive([
        'firstName' => 'Aline',
        'lastName' => 'Uwase',
        'dateOfBirth' => Carbon::today('Africa/Kigali')->subYears(15)->subMonths(2)->toDateString(),
        'gender' => 'FEMALE',
        'location' => [
            'province' => 'City of Kigali',
            'district' => 'Gasabo',
            'sector' => 'Gisozi',
            'cell' => null,
            'village' => null,
        ],
        'bio' => 'Left-footed winger.',
        'sports' => [
            ['sport' => 'SOCCER', 'isPrimary' => true, 'position' => 'LW', 'dominantSide' => 'LEFT', 'yearsPlaying' => 4, 'style' => null],
            ['sport' => 'SWIMMING', 'isPrimary' => false, 'position' => null, 'dominantSide' => null, 'yearsPlaying' => null, 'style' => 'FREESTYLE'],
        ],
        'milestones' => [
            ['title' => 'District cup winner', 'sport' => 'SOCCER', 'achievedOn' => '2026-05-01', 'source' => null],
        ],
        'guardianRelationship' => 'parent',
        'consent' => true,
    ], $overrides);
}

describe('publishing', function () {
    it('publishes a profile from the wizard payload and clears the draft', function () {
        $guardian = User::factory()->guardian()->create();
        DB::table('athlete_drafts')->insert(['user_id' => $guardian->id, 'profile' => '{}']);

        $response = $this->withToken(bearerFor($guardian))
            ->postJson('/api/v1/athletes', athletePayload())
            ->assertCreated()
            ->assertJsonPath('data.firstName', 'Aline')
            ->assertJsonPath('data.lastName', 'Uwase')
            ->assertJsonPath('data.age', 15)
            ->assertJsonPath('data.published', true)
            ->assertJsonPath('data.verified', false)
            ->assertJsonPath('data.isOwner', true)
            ->assertJsonPath('data.sports.0.sport', 'SOCCER')
            ->assertJsonPath('data.sports.0.isPrimary', true)
            ->assertJsonPath('data.sports.1.attributes.primaryStroke', 'FREESTYLE')
            ->assertJsonPath('data.milestones.0.title', 'District cup winner');

        expect($response->json('data.slug'))->toMatch('/^aline-uwase-[a-z0-9]{6}$/')
            ->and($guardian->athleteProfiles()->count())->toBe(1)
            ->and(DB::table('athlete_drafts')->where('user_id', $guardian->id)->exists())->toBeFalse();
    });

    it('lets a guardian publish several athletes', function () {
        $guardian = User::factory()->guardian()->create();
        $token = bearerFor($guardian);

        $this->withToken($token)->postJson('/api/v1/athletes', athletePayload())->assertCreated();
        $this->withToken($token)->postJson('/api/v1/athletes', athletePayload(['firstName' => 'Eric']))->assertCreated();

        $this->withToken($token)
            ->getJson('/api/v1/me/athletes')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.firstName', 'Eric');
    });

    it('applies the same validation as the draft', function () {
        $guardian = User::factory()->guardian()->create();

        $this->withToken(bearerFor($guardian))
            ->postJson('/api/v1/athletes', athletePayload(['guardianRelationship' => null]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['guardianRelationship']);

        expect(AthleteProfile::count())->toBe(0);
    });

    it('refuses accounts that are not parents, guardians or athletes', function (Role $role) {
        $user = User::factory()->withRole($role)->create();

        $this->withToken(bearerFor($user))
            ->postJson('/api/v1/athletes', athletePayload())
            ->assertForbidden();

        expect(AthleteProfile::count())->toBe(0);
    })->with([Role::Scout, Role::OrgAdmin, Role::EventOrganizer]);

    it('refuses an account that has not chosen a role', function () {
        $user = User::factory()->create();

        $this->withToken(bearerFor($user))
            ->postJson('/api/v1/athletes', athletePayload())
            ->assertForbidden();
    });

    it('requires sign-in', function () {
        $this->postJson('/api/v1/athletes', athletePayload())->assertUnauthorized();
    });
});

describe('viewing', function () {
    it('shows a scout a published minor without private details', function () {
        $athlete = AthleteProfile::factory()->aged(14)->create([
            'last_name' => 'Mukamana',
            'cell' => 'Musezero',
            'village' => 'Ruhango',
        ]);
        $scout = User::factory()->approvedScout()->create();

        $response = $this->withToken(bearerFor($scout))
            ->getJson("/api/v1/athletes/{$athlete->slug}")
            ->assertOk()
            ->assertJsonPath('data.lastName', 'M.')
            ->assertJsonPath('data.age', 14)
            ->assertHeader('Cache-Control', 'no-store, private');

        expect($response->json('data'))->not->toHaveKeys([
            'dateOfBirth', 'cell', 'village', 'guardianRelationship', 'isOwner',
        ]);
    });

    it('shows an adult athlete’s full name to scouts', function () {
        $athlete = AthleteProfile::factory()->aged(20)->create(['last_name' => 'Habimana']);

        $this->withToken(bearerFor(User::factory()->approvedScout()->create()))
            ->getJson("/api/v1/athletes/{$athlete->slug}")
            ->assertOk()
            ->assertJsonPath('data.lastName', 'Habimana');
    });

    it('shows the owner every detail', function () {
        $athlete = AthleteProfile::factory()->aged(14)->create(['village' => 'Ruhango']);

        $this->withToken(bearerFor($athlete->owner))
            ->getJson("/api/v1/athletes/{$athlete->slug}")
            ->assertOk()
            ->assertJsonPath('data.lastName', $athlete->last_name)
            ->assertJsonPath('data.dateOfBirth', $athlete->date_of_birth->toDateString())
            ->assertJsonPath('data.village', 'Ruhango');
    });

    it('hides profiles from other parents and from accounts without a role', function () {
        $athlete = AthleteProfile::factory()->create();

        $this->withToken(bearerFor(User::factory()->guardian()->create()))
            ->getJson("/api/v1/athletes/{$athlete->slug}")
            ->assertForbidden();

        resetAuth();

        $this->withToken(bearerFor(User::factory()->create()))
            ->getJson("/api/v1/athletes/{$athlete->slug}")
            ->assertForbidden();
    });

    it('hides unpublished profiles from scouts but not from the owner', function () {
        $athlete = AthleteProfile::factory()->unpublished()->create();

        $this->withToken(bearerFor(User::factory()->approvedScout()->create()))
            ->getJson("/api/v1/athletes/{$athlete->slug}")
            ->assertForbidden();

        resetAuth();

        $this->withToken(bearerFor($athlete->owner))
            ->getJson("/api/v1/athletes/{$athlete->slug}")
            ->assertOk();
    });

    it('returns not found for an unknown slug', function () {
        $this->withToken(bearerFor(User::factory()->approvedScout()->create()))
            ->getJson('/api/v1/athletes/nobody-abc123')
            ->assertNotFound();
    });

    it('lists only the signed-in user’s own athletes', function () {
        $mine = AthleteProfile::factory()->create();
        AthleteProfile::factory()->create();

        $this->withToken(bearerFor($mine->owner))
            ->getJson('/api/v1/me/athletes')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.slug', $mine->slug);
    });
});

describe('editing', function () {
    it('lets the owner replace the profile details', function () {
        $athlete = AthleteProfile::factory()->playing('BASKETBALL', 'PG')->create();

        $this->withToken(bearerFor($athlete->owner))
            ->putJson("/api/v1/athletes/{$athlete->slug}", athletePayload(['firstName' => 'Grace']))
            ->assertOk()
            ->assertJsonPath('data.slug', $athlete->slug)
            ->assertJsonPath('data.firstName', 'Grace')
            ->assertJsonCount(2, 'data.sports')
            ->assertJsonPath('data.sports.0.sport', 'SOCCER');

        expect($athlete->sports()->where('sport', 'BASKETBALL')->exists())->toBeFalse();
    });

    it('stops anyone else editing or deleting a profile', function () {
        $athlete = AthleteProfile::factory()->create();
        $scoutToken = bearerFor(User::factory()->approvedScout()->create());

        $this->withToken($scoutToken)
            ->putJson("/api/v1/athletes/{$athlete->slug}", athletePayload())
            ->assertForbidden();

        $this->withToken($scoutToken)
            ->deleteJson("/api/v1/athletes/{$athlete->slug}")
            ->assertForbidden();

        expect($athlete->fresh())->not->toBeNull();
    });

    it('lets the owner delete a profile with its sports and milestones', function () {
        $athlete = AthleteProfile::factory()->playing('SOCCER', 'ST')->create();

        $this->withToken(bearerFor($athlete->owner))
            ->deleteJson("/api/v1/athletes/{$athlete->slug}")
            ->assertNoContent();

        expect(AthleteProfile::count())->toBe(0)
            ->and(DB::table('athlete_sports')->count())->toBe(0);
    });
});

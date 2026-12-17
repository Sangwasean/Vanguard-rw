<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Models\Organization;
use App\Models\User;
use App\Services\Rankings\RankingService;
use App\Services\Rankings\SportStatistics;

function registrarOf(Organization $organization): User
{
    $registrar = User::factory()->create();
    $registrar->forceFill(['account_type' => Role::Registrar, 'is_onboarded' => true])->save();
    $registrar->registrarOrganizations()->attach($organization);

    return $registrar;
}

function managedAthlete(Organization $organization, array $attributes = []): AthleteProfile
{
    return AthleteProfile::factory()->playing('SOCCER', 'ST')->create(['managed_by_organization_id' => $organization->id] + $attributes);
}

describe('ratings', function () {
    it('works out each sport’s rating from its formula', function (string $sport, array $metrics, float $expected) {
        expect(SportStatistics::rating($sport, $metrics))->toBe($expected);
    })->with([
        'soccer' => ['SOCCER', ['matches' => 10, 'goals' => 6, 'assists' => 4, 'clean_sheets' => 0], 0.9],
        'basketball' => ['BASKETBALL', ['games' => 4, 'points' => 40, 'rebounds' => 10, 'assists' => 8], 16.0],
        'volleyball' => ['VOLLEYBALL', ['matches' => 5, 'kills' => 20, 'blocks' => 10, 'aces' => 0], 7.0],
        'handball' => ['HANDBALL', ['matches' => 4, 'goals' => 8, 'assists' => 4, 'saves' => 0], 2.75],
        'netball' => ['NETBALL', ['matches' => 4, 'goals' => 40, 'goal_attempts' => 50, 'intercepts' => 4], 9.5],
        'tennis' => ['TENNIS', ['matches_played' => 8, 'matches_won' => 6], 75.0],
        'swimming' => ['SWIMMING', ['races' => 3, 'best_50m_seconds' => 31.42], 31.42],
    ]);

    it('does not rate an athlete below the minimum sample', function () {
        expect(SportStatistics::rating('SOCCER', ['matches' => 0, 'goals' => 9, 'assists' => 0]))->toBeNull()
            ->and(SportStatistics::rating('BASKETBALL', ['games' => 0, 'points' => 40]))->toBeNull()
            ->and(SportStatistics::rating('TENNIS', ['matches_played' => 4, 'matches_won' => 4]))->toBeNull();
    });
});

describe('recording statistics', function () {
    it('lets a registrar of the managing organisation record a season', function () {
        $club = Organization::factory()->create();
        $athlete = managedAthlete($club);

        $this->withToken(bearerFor(registrarOf($club)))
            ->putJson("/api/v1/athletes/{$athlete->slug}/stats", [
                'sport' => 'SOCCER',
                'season' => RankingService::currentSeason(),
                'metrics' => ['matches' => 10, 'goals' => 6, 'assists' => 4],
            ])
            ->assertCreated()
            ->assertJsonPath('data.rating', 0.9)
            ->assertJsonPath('data.qualified', true)
            ->assertJsonPath('data.organization.slug', $club->slug)
            ->assertJsonPath('data.rank', null);

        $line = $athlete->statLines()->sole();
        expect($line->organization_id)->toBe($club->id)
            ->and($line->metrics)->toBe(['matches' => 10, 'goals' => 6, 'assists' => 4]);
    });

    it('replaces the same season instead of adding a second line', function () {
        $club = Organization::factory()->create();
        $athlete = managedAthlete($club);
        $token = bearerFor(registrarOf($club));
        $payload = ['sport' => 'SOCCER', 'season' => RankingService::currentSeason()];

        $this->withToken($token)->putJson("/api/v1/athletes/{$athlete->slug}/stats", $payload + ['metrics' => ['matches' => 3, 'goals' => 1, 'assists' => 0]])->assertCreated();
        $this->withToken($token)->putJson("/api/v1/athletes/{$athlete->slug}/stats", $payload + ['metrics' => ['matches' => 5, 'goals' => 5, 'assists' => 0]])->assertOk();

        expect($athlete->statLines()->count())->toBe(1)
            ->and($athlete->statLines()->sole()->rating)->toBe(1.0);
    });

    it('lets a registrar of a club the athlete is confirmed on record stats', function () {
        $club = Organization::factory()->create();
        $athlete = AthleteProfile::factory()->playing('SOCCER', 'ST')->create();
        $club->rosterEntries()->forceCreate(['athlete_profile_id' => $athlete->id, 'status' => 'CONFIRMED']);

        $this->withToken(bearerFor(registrarOf($club)))
            ->putJson("/api/v1/athletes/{$athlete->slug}/stats", ['sport' => 'SOCCER', 'season' => RankingService::currentSeason(), 'metrics' => ['matches' => 3, 'goals' => 1, 'assists' => 1]])
            ->assertCreated();
    });

    it('refuses everyone who is not one of the athlete’s registrars', function (string $who) {
        $club = Organization::factory()->create();
        $athlete = managedAthlete($club);
        $user = match ($who) {
            'other club registrar' => registrarOf(Organization::factory()->create()),
            'owner' => $athlete->owner,
            'approved scout' => User::factory()->approvedScout()->create(),
            'club admin' => User::factory()->withRole(Role::OrgAdmin)->create(),
        };

        $this->withToken(bearerFor($user))
            ->putJson("/api/v1/athletes/{$athlete->slug}/stats", ['sport' => 'SOCCER', 'season' => RankingService::currentSeason(), 'metrics' => ['matches' => 3, 'goals' => 1, 'assists' => 1]])
            ->assertForbidden();

        expect(AthleteStatLine::count())->toBe(0);
    })->with(['other club registrar', 'owner', 'approved scout', 'club admin']);

    it('validates the metrics for the sport', function () {
        $club = Organization::factory()->create();
        $athlete = managedAthlete($club);
        $token = bearerFor(registrarOf($club));

        $this->withToken($token)
            ->putJson("/api/v1/athletes/{$athlete->slug}/stats", ['sport' => 'BASKETBALL', 'season' => '2099', 'metrics' => []])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['sport', 'season']);

        $this->withToken($token)
            ->putJson("/api/v1/athletes/{$athlete->slug}/stats", ['sport' => 'SOCCER', 'season' => RankingService::currentSeason(), 'metrics' => ['matches' => 2, 'goals' => -1, 'clean_sheets' => 5]])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['metrics.goals', 'metrics.assists']);

        $this->withToken($token)
            ->putJson("/api/v1/athletes/{$athlete->slug}/stats", ['sport' => 'SOCCER', 'season' => RankingService::currentSeason(), 'metrics' => ['matches' => 2, 'goals' => 1, 'assists' => 0, 'clean_sheets' => 5]])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['metrics.clean_sheets']);
    });

    it('lets a registrar delete a line', function () {
        $club = Organization::factory()->create();
        $athlete = managedAthlete($club);
        $line = AthleteStatLine::factory()->create(['athlete_profile_id' => $athlete->id]);

        $this->withToken(bearerFor(registrarOf($club)))
            ->deleteJson("/api/v1/athletes/{$athlete->slug}/stats/{$line->id}")
            ->assertNoContent();

        expect(AthleteStatLine::count())->toBe(0);
    });
});

describe('reading statistics', function () {
    it('shows stats to the owner and to approved scouts, not to other families', function () {
        $athlete = AthleteProfile::factory()->playing('SOCCER', 'ST')->create();
        AthleteStatLine::factory()->create(['athlete_profile_id' => $athlete->id]);

        $this->withToken(bearerFor($athlete->owner))->getJson("/api/v1/athletes/{$athlete->slug}/stats")->assertOk()->assertJsonCount(1, 'data');
        resetAuth();
        $this->withToken(bearerFor(User::factory()->approvedScout()->create()))->getJson("/api/v1/athletes/{$athlete->slug}/stats")->assertOk();
        resetAuth();
        $this->withToken(bearerFor(User::factory()->guardian()->create()))->getJson("/api/v1/athletes/{$athlete->slug}/stats")->assertForbidden();
        resetAuth();
        $this->withToken(bearerFor(User::factory()->scout()->create()))->getJson("/api/v1/athletes/{$athlete->slug}/stats")->assertForbidden();
    });

    it('publishes the metric definitions and explanations', function () {
        $this->getJson('/api/v1/stat-metrics')
            ->assertOk()
            ->assertJsonPath('data.sports.SWIMMING.higherIsBetter', false)
            ->assertJsonPath('data.ageGroups.0', 'U12')
            ->assertJsonStructure(['data' => ['sports' => ['SOCCER' => ['metrics', 'explanation', 'ratingLabel', 'minSample']]]]);
    });
});

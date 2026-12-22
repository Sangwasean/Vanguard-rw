<?php

use App\Enums\Role;
use App\Enums\SpotlightStatus;
use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\Organization;
use App\Models\Spotlight;
use App\Models\User;
use App\Notifications\PlatformNotification;
use Illuminate\Support\Facades\Notification;

/**
 * A finalized match some days ago, with each athlete's statistics.
 *
 * @param  array<int, array<string, int>>  $stats
 */
function spotlightMatch(string $sport, array $stats, int $daysAgo = 2): Event
{
    $home = Organization::factory()->create();
    $event = Event::factory()->for($home, 'organization')->create([
        'type' => 'MATCH', 'sport' => $sport, 'opponent_organization_id' => Organization::factory()->create()->id,
        'starts_at' => now()->subDays($daysAgo), 'ends_at' => now()->subDays($daysAgo)->addHours(2), 'started_at' => now()->subDays($daysAgo),
    ]);
    foreach (array_keys($stats) as $id) {
        $event->lineupEntries()->create(['organization_id' => $home->id, 'athlete_profile_id' => $id, 'jersey_number' => $id]);
    }
    EventGameBoard::openFor($event)->update([
        'status' => EventGameBoard::STATUS_FINAL, 'finalized_at' => now()->subDays($daysAgo), 'home_score' => 3, 'away_score' => 1,
        'player_stats' => collect($stats)->mapWithKeys(fn (array $line, int $id): array => [(string) $id => $line])->all(),
    ]);

    return $event;
}

function spotlightAdmin(): User
{
    return User::factory()->withRole(Role::SuperAdmin)->create();
}

describe('suggestions', function () {
    it('publishes Team of the Week from finalized team wins without exposing player details', function () {
        $match = spotlightMatch('SOCCER', []);
        $match->update(['visibility' => 'PUBLIC']);
        $match->forceFill(['published_at' => now()])->save();
        $team = $match->organization;
        $this->withToken(bearerFor(spotlightAdmin()))
            ->getJson('/api/v1/admin/spotlights/suggestions?category=TEAM_OF_THE_WEEK&sport=SOCCER')
            ->assertOk()->assertJsonPath('data.suggestions.0.team.id', (string) $team->id);
        $this->postJson('/api/v1/admin/spotlights', [
            'category' => 'TEAM_OF_THE_WEEK', 'sport' => 'SOCCER', 'organization_id' => $team->id,
        ])->assertCreated()->assertJsonPath('data.athlete', null)->assertJsonPath('data.status', 'PUBLISHED');
        resetAuth();
        $this->getJson('/api/v1/spotlights?category=TEAM_OF_THE_WEEK')
            ->assertOk()->assertJsonPath('data.0.team.slug', $team->slug)->assertJsonPath('data.0.stats.wins', 1);
    });

    it('ranks this week’s players by verified match rating, with the reason', function () {
        $star = AthleteProfile::factory()->aged(15)->playing('SOCCER', 'ST')->create(['first_name' => 'Aline']);
        $solid = AthleteProfile::factory()->aged(16)->playing('SOCCER', 'CM')->create();
        $hidden = AthleteProfile::factory()->unpublished()->create();
        $old = AthleteProfile::factory()->create();
        spotlightMatch('SOCCER', [$star->id => ['goals' => 2], $solid->id => ['goals' => 1], $hidden->id => ['goals' => 3]]);
        spotlightMatch('SOCCER', [$old->id => ['goals' => 3]], daysAgo: 12);

        $this->withToken(bearerFor(spotlightAdmin()))
            ->getJson('/api/v1/admin/spotlights/suggestions?category=PLAYER_OF_THE_WEEK&sport=SOCCER')
            ->assertOk()
            ->assertJsonCount(2, 'data.suggestions')
            ->assertJsonPath('data.suggestions.0.athlete.firstName', 'Aline')
            ->assertJsonPath('data.suggestions.0.athlete.lastName', mb_substr($star->last_name, 0, 1).'.')
            ->assertJsonPath('data.suggestions.0.reason', 'Averaged a 7.6 match rating across 1 match this week.')
            ->assertJsonPath('data.suggestions.0.stats', ['games' => 1, 'averageRating' => 7.6])
            ->assertJsonPath('data.suggestions.1.athlete.id', (string) $solid->id)
            ->assertJsonPath('data.periodEnd', today()->toDateString());
    });

    it('finds the most improved player against the month before', function () {
        $athlete = AthleteProfile::factory()->create();
        spotlightMatch('SOCCER', [$athlete->id => ['fouls' => 0]], daysAgo: 40);
        spotlightMatch('SOCCER', [$athlete->id => ['goals' => 2]], daysAgo: 3);

        $this->withToken(bearerFor(spotlightAdmin()))
            ->getJson('/api/v1/admin/spotlights/suggestions?category=MOST_IMPROVED&sport=SOCCER')
            ->assertOk()
            ->assertJsonPath('data.suggestions.0.reason', 'Match rating up 2.6, from 5 to 7.6.')
            ->assertJsonPath('data.suggestions.0.stats.improvement', 2.6);
    });

    it('counts goals for top scorers and points, rebounds and assists for basketball', function () {
        $scorer = AthleteProfile::factory()->create();
        $guard = AthleteProfile::factory()->playing('BASKETBALL', 'PG')->create();
        spotlightMatch('SOCCER', [$scorer->id => ['goals' => 3]]);
        spotlightMatch('BASKETBALL', [$guard->id => ['points' => 18, 'rebounds' => 4, 'assists' => 7]]);
        $admin = spotlightAdmin();

        $this->withToken(bearerFor($admin))->getJson('/api/v1/admin/spotlights/suggestions?category=TOP_GOAL_SCORER&sport=SOCCER')
            ->assertJsonPath('data.suggestions.0.reason', 'Scored 3 goals in 1 match.');
        $this->withToken(bearerFor($admin))->getJson('/api/v1/admin/spotlights/suggestions?category=TOP_BASKETBALL_PERFORMER&sport=BASKETBALL')
            ->assertJsonPath('data.suggestions.0.reason', '18 points, 4 rebounds and 7 assists per game over 1 match.');
        $this->withToken(bearerFor($admin))->getJson('/api/v1/admin/spotlights/suggestions?category=TOP_BASKETBALL_PERFORMER&sport=SOCCER')
            ->assertJsonCount(0, 'data.suggestions');
    });

    it('is only for platform admins', function () {
        $this->withToken(bearerFor(User::factory()->approvedScout()->create()))
            ->getJson('/api/v1/admin/spotlights/suggestions?category=PLAYER_OF_THE_WEEK&sport=SOCCER')
            ->assertForbidden();
    });
});

describe('featuring an athlete', function () {
    it('waits for the guardian of a minor, then shows them publicly with their last initial', function () {
        Notification::fake();
        $athlete = AthleteProfile::factory()->aged(14)->playing('SOCCER', 'ST')->create(['first_name' => 'Aline', 'last_name' => 'Uwase']);
        spotlightMatch('SOCCER', [$athlete->id => ['goals' => 2]]);

        $id = $this->withToken(bearerFor(spotlightAdmin()))
            ->postJson('/api/v1/admin/spotlights', ['category' => 'PLAYER_OF_THE_WEEK', 'sport' => 'SOCCER', 'athlete_profile_id' => $athlete->id])
            ->assertCreated()
            ->assertJsonPath('data.status', 'AWAITING_GUARDIAN')
            ->assertJsonPath('data.reason', 'Averaged a 7.6 match rating across 1 match this week.')
            ->json('data.id');
        Notification::assertSentTo($athlete->owner, PlatformNotification::class, fn (PlatformNotification $notification): bool => str_contains($notification->title, 'Player of the week'));

        resetAuth();
        $this->getJson('/api/v1/spotlights')->assertOk()->assertJsonCount(0, 'data');

        resetAuth();
        $this->withToken(bearerFor($athlete->owner))->postJson("/api/v1/spotlights/{$id}/approve")->assertOk()->assertJsonPath('data.status', 'PUBLISHED');

        resetAuth();
        $this->getJson('/api/v1/spotlights')
            ->assertOk()
            ->assertJsonPath('data.0.athlete.name', 'Aline U.')
            ->assertJsonPath('data.0.categoryLabel', 'Player of the week')
            ->assertJsonPath('data.0.athlete.position', 'ST')
            ->assertJsonMissingPath('data.0.athlete.age');

        resetAuth();
        $this->withToken(bearerFor($athlete->owner))->postJson("/api/v1/spotlights/{$id}/withdraw")->assertOk()->assertJsonPath('data.status', 'WITHDRAWN');
        resetAuth();
        $this->getJson('/api/v1/spotlights')->assertJsonCount(0, 'data');
    });

    it('publishes an adult straight away and tells them', function () {
        Notification::fake();
        $athlete = AthleteProfile::factory()->aged(19)->create();
        spotlightMatch('SOCCER', [$athlete->id => ['goals' => 1]]);

        $this->withToken(bearerFor(spotlightAdmin()))
            ->postJson('/api/v1/admin/spotlights', ['category' => 'PLAYER_OF_THE_WEEK', 'sport' => 'SOCCER', 'athlete_profile_id' => $athlete->id, 'headline' => 'Captain fantastic'])
            ->assertCreated()
            ->assertJsonPath('data.status', 'PUBLISHED')
            ->assertJsonPath('data.headline', 'Captain fantastic');
        Notification::assertSentTo($athlete->owner, PlatformNotification::class);
    });

    it('lets the guardian decline, and only the guardian decide', function () {
        $athlete = AthleteProfile::factory()->aged(13)->create();
        $spotlight = Spotlight::factory()->awaitingGuardian()->for($athlete, 'athleteProfile')->create();

        $this->withToken(bearerFor(User::factory()->guardian()->create()))->postJson("/api/v1/spotlights/{$spotlight->id}/approve")->assertForbidden();
        resetAuth();
        $this->withToken(bearerFor($athlete->owner))->postJson("/api/v1/spotlights/{$spotlight->id}/decline")->assertOk()->assertJsonPath('data.status', 'DECLINED');
        $this->withToken(bearerFor($athlete->owner))->postJson("/api/v1/spotlights/{$spotlight->id}/approve")->assertUnprocessable();
        $this->withToken(bearerFor($athlete->owner))->getJson('/api/v1/me/spotlights')->assertJsonPath('data.0.status', 'DECLINED');
    });

    it('refuses athletes who do not meet the rule, duplicates and unclaimed minors', function () {
        $admin = spotlightAdmin();
        $quiet = AthleteProfile::factory()->create();
        $star = AthleteProfile::factory()->aged(19)->create();
        $unclaimed = AthleteProfile::factory()->aged(14)->create(['owner_confirmed_at' => null]);
        spotlightMatch('SOCCER', [$star->id => ['goals' => 1], $unclaimed->id => ['goals' => 1]]);
        $feature = fn (AthleteProfile $athlete) => $this->withToken(bearerFor($admin))
            ->postJson('/api/v1/admin/spotlights', ['category' => 'TOP_GOAL_SCORER', 'sport' => 'SOCCER', 'athlete_profile_id' => $athlete->id]);

        $feature($quiet)->assertUnprocessable()->assertJsonValidationErrors(['athlete_profile_id' => 'do not meet the rule']);
        $feature($unclaimed)->assertUnprocessable()->assertJsonValidationErrors(['athlete_profile_id' => 'claimed the profile']);
        $feature($star)->assertCreated();
        $feature($star)->assertUnprocessable()->assertJsonValidationErrors(['athlete_profile_id' => 'already featured']);
        expect(Spotlight::where('status', SpotlightStatus::Published)->count())->toBe(1);
    });
});

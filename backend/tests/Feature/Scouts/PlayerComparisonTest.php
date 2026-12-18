<?php

use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\Organization;
use App\Models\User;

/**
 * A finalized match between two clubs. Each athlete plays for the home club with the given statistics and minutes.
 *
 * @param  array<int, array{stats: array<string, int>, minutes?: int}>  $players
 */
function finishedMatch(string $sport, array $players, string $daysAgo = '3', ?Organization $home = null, string $status = EventGameBoard::STATUS_FINAL): Event
{
    $home ??= Organization::factory()->create();
    $away = Organization::factory()->create(['name' => 'Rayon Youth']);
    $event = Event::factory()->for($home, 'organization')->create([
        'type' => 'MATCH', 'sport' => $sport, 'opponent_organization_id' => $away->id,
        'starts_at' => now()->subDays((int) $daysAgo), 'ends_at' => now()->subDays((int) $daysAgo)->addHours(2), 'started_at' => now()->subDays((int) $daysAgo),
    ]);
    $seconds = [];
    foreach ($players as $id => $player) {
        $event->lineupEntries()->create(['organization_id' => $home->id, 'athlete_profile_id' => $id, 'jersey_number' => $id]);
        $seconds[$id] = ($player['minutes'] ?? 90) * 60;
    }
    EventGameBoard::openFor($event)->forceFill([
        'status' => $status,
        'finalized_at' => $status === EventGameBoard::STATUS_FINAL ? now()->subDays((int) $daysAgo) : null,
        'home_score' => 2, 'away_score' => 1,
        'player_stats' => collect($players)->mapWithKeys(fn (array $player, int $id): array => [(string) $id => $player['stats']])->all(),
        'rotation' => ['starters' => [], 'active' => [], 'seconds' => $seconds, 'changes' => [], 'elapsed' => max($seconds), 'sets' => false, 'locked' => true],
    ])->save();

    return $event;
}

/** @return list<int|float|string|null> */
function comparisonRow(array $data, string $key): array
{
    foreach ($data['sections'] as $section) {
        foreach ($section['rows'] as $row) {
            if ($row['key'] === $key) {
                return $row;
            }
        }
    }
    throw new RuntimeException("No row {$key}");
}

describe('soccer from match game boards', function () {
    it('adds up verified matches, per 90 minutes and accuracy, and marks the best value', function () {
        $scout = User::factory()->approvedScout()->create();
        $eric = AthleteProfile::factory()->aged(17)->playing('SOCCER', 'CM')->create(['first_name' => 'Eric']);
        $jean = AthleteProfile::factory()->aged(17)->playing('SOCCER', 'ST')->create(['first_name' => 'Jean']);
        finishedMatch('SOCCER', [$eric->id => ['stats' => ['goals' => 2, 'passes' => 8, 'bad_passes' => 2]], $jean->id => ['stats' => ['goals' => 3]]], '10');
        finishedMatch('SOCCER', [$eric->id => ['stats' => ['passes' => 10]]], '3');

        $data = $this->withToken(bearerFor($scout))
            ->getJson("/api/v1/compare?sport=SOCCER&athletes={$eric->id},{$jean->id}")
            ->assertOk()
            ->assertJsonPath('data.source', 'GAME_BOARDS')
            ->assertJsonPath('data.players.0.firstName', 'Eric')
            ->assertJsonPath('data.players.0.positionInSport', 'CM')
            ->assertJsonPath('data.players.1.firstName', 'Jean')
            ->assertJsonCount(2, 'data.players.0.recentGames')
            ->json('data');

        expect(comparisonRow($data, 'games'))->toMatchArray(['values' => [2, 1], 'best' => [0]])
            ->and(comparisonRow($data, 'minutes')['values'])->toEqual([180, 90])
            ->and(comparisonRow($data, 'rating')['values'])->toEqual([6.4, 8.0])
            ->and(comparisonRow($data, 'goals_per_90'))->toMatchArray(['values' => [1, 3], 'best' => [1]])
            ->and(comparisonRow($data, 'goals_per_game')['values'])->toEqual([1, 3])
            ->and(comparisonRow($data, 'pass_pct')['values'])->toEqual([90, null])
            ->and(comparisonRow($data, 'goals'))->toMatchArray(['values' => [2, 3], 'better' => 'higher'])
            ->and(comparisonRow($data, 'yellow_cards')['better'])->toBe('lower')
            ->and(collect($data['radar'])->pluck('key')->all())->toBe(['goals', 'assists', 'pass_pct', 'tackles', 'interceptions', 'rating'])
            ->and($data['players'][0]['recentGames'][0])->toMatchArray(['result' => 'WIN', 'score' => '2–1', 'opponent' => 'Rayon Youth', 'rating' => 5.2]);
    });

    it('ignores matches that are not finished and shows no best value for a tie', function () {
        $scout = User::factory()->approvedScout()->create();
        [$a, $b] = AthleteProfile::factory()->count(2)->create();
        finishedMatch('SOCCER', [$a->id => ['stats' => ['goals' => 1]], $b->id => ['stats' => ['goals' => 1]]]);
        finishedMatch('SOCCER', [$a->id => ['stats' => ['goals' => 5]]], status: EventGameBoard::STATUS_RUNNING);

        $data = $this->withToken(bearerFor($scout))->getJson("/api/v1/compare?sport=SOCCER&athletes={$a->id},{$b->id}")->assertOk()->json('data');

        expect(comparisonRow($data, 'goals'))->toMatchArray(['values' => [1, 1], 'best' => []]);
    });

    it('returns empty numbers for an athlete without matches', function () {
        $scout = User::factory()->approvedScout()->create();
        [$a, $b] = AthleteProfile::factory()->count(2)->create();
        finishedMatch('SOCCER', [$a->id => ['stats' => ['goals' => 1]]]);

        $data = $this->withToken(bearerFor($scout))->getJson("/api/v1/compare?sport=SOCCER&athletes={$a->id},{$b->id}")->assertOk()->json('data');

        expect(comparisonRow($data, 'games')['values'])->toBe([1, 0])
            ->and(comparisonRow($data, 'rating')['values'])->toBe([6.3, null])
            ->and(comparisonRow($data, 'goals_per_90')['values'])->toBe([1, null]);
    });

    it('shortens minors\' last names', function () {
        $scout = User::factory()->approvedScout()->create();
        $minor = AthleteProfile::factory()->aged(15)->create(['last_name' => 'Mugisha']);
        $adult = AthleteProfile::factory()->aged(19)->create(['last_name' => 'Habimana']);

        $this->withToken(bearerFor($scout))->getJson("/api/v1/compare?sport=SOCCER&athletes={$minor->id},{$adult->id}")
            ->assertOk()
            ->assertJsonPath('data.players.0.lastName', 'M.')
            ->assertJsonPath('data.players.1.lastName', 'Habimana');
    });
});

it('uses the latest season line for sports without game boards', function () {
    $scout = User::factory()->approvedScout()->create();
    [$a, $b] = AthleteProfile::factory()->count(2)->create();
    AthleteStatLine::factory()->for($a, 'athleteProfile')->metrics('SWIMMING', ['races' => 4, 'best_50m_seconds' => 29.5])->create();
    AthleteStatLine::factory()->for($b, 'athleteProfile')->metrics('SWIMMING', ['races' => 6, 'best_50m_seconds' => 31.2])->create();

    $data = $this->withToken(bearerFor($scout))->getJson("/api/v1/compare?sport=SWIMMING&athletes={$a->id},{$b->id}")
        ->assertOk()
        ->assertJsonPath('data.source', 'SEASON_STATS')
        ->assertJsonPath('data.radar', [])
        ->json('data');

    expect(comparisonRow($data, 'best_50m_seconds'))->toMatchArray(['values' => [29.5, 31.2], 'best' => [0], 'better' => 'lower'])
        ->and(comparisonRow($data, 'ranking_rating')['best'])->toBe([0]);
});

describe('access and validation', function () {
    it('is only for people who can view talent', function (string $state) {
        [$a, $b] = AthleteProfile::factory()->count(2)->create();

        $this->withToken(bearerFor(User::factory()->{$state}()->create()))
            ->getJson("/api/v1/compare?sport=SOCCER&athletes={$a->id},{$b->id}")
            ->assertForbidden();
    })->with(['guardian', 'scout', 'coach']);

    it('rejects the wrong number of athletes', function (int $count) {
        $ids = AthleteProfile::factory()->count($count)->create()->pluck('id')->implode(',');

        $this->withToken(bearerFor(User::factory()->approvedScout()->create()))
            ->getJson("/api/v1/compare?sport=SOCCER&athletes={$ids}")
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['athletes' => 'between 2 and 4']);
    })->with([1, 5]);

    it('counts the same athlete once', function () {
        $athlete = AthleteProfile::factory()->create();

        $this->withToken(bearerFor(User::factory()->approvedScout()->create()))
            ->getJson("/api/v1/compare?sport=SOCCER&athletes={$athlete->id},{$athlete->id}")
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['athletes' => 'between 2 and 4']);
    });

    it('does not compare unpublished athletes', function () {
        $published = AthleteProfile::factory()->create();
        $hidden = AthleteProfile::factory()->unpublished()->create();

        $this->withToken(bearerFor(User::factory()->approvedScout()->create()))
            ->getJson("/api/v1/compare?sport=SOCCER&athletes={$published->id},{$hidden->id}")
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['athletes' => 'not available']);
    });

    it('rejects an unknown sport and a malformed list', function (string $query, string $field) {
        $this->withToken(bearerFor(User::factory()->approvedScout()->create()))
            ->getJson("/api/v1/compare?{$query}")
            ->assertUnprocessable()
            ->assertJsonValidationErrors([$field]);
    })->with([
        ['sport=CRICKET&athletes=1,2', 'sport'],
        ['sport=SOCCER&athletes=1;2', 'athletes'],
    ]);
});

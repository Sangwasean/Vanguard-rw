<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\Organization;
use App\Models\User;

/**
 * A public match between two clubs. With `$board` set, it has started and its game board is in that state.
 */
function publicMatch(array $attributes = [], ?string $board = null): Event
{
    [$home, $away] = Organization::factory()->count(2)->create();
    $event = Event::factory()->for($home, 'organization')->create(array_replace([
        'type' => 'MATCH',
        'sport' => 'SOCCER',
        'opponent_organization_id' => $away->id,
        'starts_at' => now()->addDay(),
        'ends_at' => now()->addDay()->addHours(2),
    ], $attributes));

    if ($board !== null) {
        $event->update(['started_at' => now()->subHour()]);
        EventGameBoard::openFor($event)->update([
            'status' => $board,
            'home_score' => 2,
            'away_score' => 1,
            'finalized_at' => $board === EventGameBoard::STATUS_FINAL ? now() : null,
        ]);
    }

    return $event;
}

it('runs volleyball in sets, with errors scoring for the other side', function () {
    [$home, $away] = Organization::factory()->count(2)->create();
    $registrar = User::factory()->withRole(Role::Registrar)->create();
    $registrar->registrarOrganizations()->attach([$home->id, $away->id]);
    $event = Event::factory()->for($registrar, 'organizer')->for($home, 'organization')
        ->create(['type' => 'MATCH', 'sport' => 'VOLLEYBALL', 'opponent_organization_id' => $away->id, 'starts_at' => now(), 'ends_at' => now()->addHours(2)]);
    $hitter = AthleteProfile::factory()->playing('VOLLEYBALL')->create();
    $setter = AthleteProfile::factory()->playing('VOLLEYBALL')->create();
    $event->lineupEntries()->create(['organization_id' => $home->id, 'athlete_profile_id' => $hitter->id, 'jersey_number' => 7]);
    $event->lineupEntries()->create(['organization_id' => $away->id, 'athlete_profile_id' => $setter->id, 'jersey_number' => 3]);
    $this->withToken(bearerFor($registrar));
    $this->postJson("/api/v1/events/{$event->id}/start")->assertOk();

    $play = fn (Organization $team, ?AthleteProfile $athlete, string $action) => $this->postJson("/api/v1/events/{$event->id}/game-board/actions", [
        'organizationSlug' => $team->slug, 'athleteId' => $athlete?->id, 'action' => $action,
    ]);
    // The client sends the period and status it last saw, so a stale device is refused.
    $clock = function (int $period, string $status, ?int $expectedPeriod = null) use ($event) {
        $board = $event->gameBoard()->sole();

        return $this->patchJson("/api/v1/events/{$event->id}/game-board/clock", [
            'period' => $period, 'status' => $status, 'expectedPeriod' => $expectedPeriod ?? $board->period, 'expectedStatus' => $board->status,
        ]);
    };
    // Long rallies are skipped by writing the set score straight onto the board.
    $setScore = function (int $home, int $away) use ($event): void {
        $board = $event->gameBoard()->sole();
        $scores = $board->periodScores();
        $scores[$board->period - 1] = ['home' => $home, 'away' => $away];
        $board->update(['period_scores' => $scores]);
    };

    $play($home, $hitter, 'KILL')->assertOk();
    $firstSetPlay = $play($away, $setter, 'ERROR')->assertOk()->assertJsonPath('data.periodScores.0', ['home' => 2, 'away' => 0])->json('data.actions.0.id');
    $play($away, null, 'KILL')->assertUnprocessable();
    $play($away, null, 'TEAM_POINT')->assertOk();
    $play($away, null, 'TEAM_POINT')->assertOk();
    $clock(2, 'PAUSED')->assertUnprocessable()->assertJsonPath('detail', 'Set 1 is not over yet: a team needs 25 points and a two-point lead.');

    // A set needs 25 points and a two-point lead.
    $setScore(24, 24);
    $play($home, $hitter, 'KILL')->assertOk()->assertJsonPath('data.periodScores.0', ['home' => 25, 'away' => 24]);
    $clock(2, 'PAUSED')->assertUnprocessable();
    $play($home, $hitter, 'KILL')->assertOk();
    $clock(2, 'PAUSED', expectedPeriod: 2)->assertConflict()
        ->assertJsonPath('detail', 'The board was updated on another device. Check the latest score and try again.');
    $clock(2, 'PAUSED')->assertOk()->assertJsonPath('data.homeScore', 1)->assertJsonPath('data.awayScore', 0);
    $clock(3, 'PAUSED')->assertUnprocessable();
    $this->deleteJson("/api/v1/events/{$event->id}/game-board/actions/{$firstSetPlay}")->assertConflict();

    $play($away, null, 'TEAM_POINT')->assertOk();
    // Ending the match closes the set in play, which is not over yet.
    $clock(2, 'FINAL')->assertUnprocessable();
    $setScore(24, 1);
    $play($home, $hitter, 'KILL')->assertOk();
    $clock(2, 'FINAL')->assertOk()
        ->assertJsonPath('data.status', 'FINAL')
        ->assertJsonPath('data.homeScore', 2)
        ->assertJsonPath('data.awayScore', 0);
    $play($home, $hitter, 'KILL')->assertConflict();

    $line = AthleteStatLine::query()->where('athlete_profile_id', $hitter->id)->where('source', AthleteStatLine::SOURCE_GAME)->sole();
    expect($line->sport)->toBe('VOLLEYBALL')
        ->and($line->metrics)->toBe(['matches' => 1, 'kills' => 4, 'blocks' => 0, 'aces' => 0]);
});

it('records volleyball assists and digs as stats only, and marks errors as points for the other side', function () {
    [$home, $away] = Organization::factory()->count(2)->create();
    $registrar = User::factory()->withRole(Role::Registrar)->create();
    $registrar->registrarOrganizations()->attach([$home->id, $away->id]);
    $event = Event::factory()->for($registrar, 'organizer')->for($home, 'organization')
        ->create(['type' => 'MATCH', 'sport' => 'VOLLEYBALL', 'opponent_organization_id' => $away->id, 'starts_at' => now(), 'ends_at' => now()->addHours(2)]);
    $setter = AthleteProfile::factory()->playing('VOLLEYBALL')->create();
    $libero = AthleteProfile::factory()->playing('VOLLEYBALL')->create();
    $event->lineupEntries()->create(['organization_id' => $home->id, 'athlete_profile_id' => $setter->id, 'jersey_number' => 2]);
    $event->lineupEntries()->create(['organization_id' => $away->id, 'athlete_profile_id' => $libero->id, 'jersey_number' => 9]);
    $this->withToken(bearerFor($registrar));
    $this->postJson("/api/v1/events/{$event->id}/start")->assertOk();

    // A legacy board has no keys for the expanded volleyball stats.
    $event->gameBoard()->sole()->update(['player_stats' => [(string) $setter->id => ['kills' => 1, 'aces' => 0, 'blocks' => 0, 'errors' => 0]]]);
    $play = fn (Organization $team, AthleteProfile $athlete, string $action) => $this->postJson("/api/v1/events/{$event->id}/game-board/actions", [
        'organizationSlug' => $team->slug, 'athleteId' => $athlete->id, 'action' => $action,
    ]);

    $board = $this->getJson("/api/v1/events/{$event->id}/game-board")->assertOk();
    expect(collect($board->json('data.rules.actions'))->mapWithKeys(fn (array $action): array => [$action['key'] => [$action['points'], $action['pointTo']]])->all())
        ->toMatchArray(['KILL' => [1, 'own'], 'ASSIST' => [0, 'own'], 'DIG' => [0, 'own'], 'ERROR' => [1, 'opponent']])
        ->and(collect($board->json('data.rules.stats'))->pluck('key')->all())->toBe([
            'kills', 'aces', 'blocks', 'assists', 'digs', 'errors', 'serves', 'attacks', 'receptions',
            'kill_pct', 'ace_pct', 'minutes', 'rating',
        ])
        ->and(collect($board->json('data.lineups'))->firstWhere('athleteId', (string) $setter->id)['stats'])
        ->toBe([
            'kills' => 1, 'aces' => 0, 'blocks' => 0, 'assists' => 0, 'digs' => 0, 'errors' => 0,
            'serves' => 0, 'attacks' => 0, 'receptions' => 0,
            'kill_pct' => null, 'ace_pct' => null, 'minutes' => null, 'rating' => null,
        ]);

    $play($home, $setter, 'ASSIST')->assertOk()
        ->assertJsonPath('data.actions.0.label', 'Assist (set)')
        ->assertJsonPath('data.actions.0.points', 0)
        ->assertJsonPath('data.periodScores.0', ['home' => 0, 'away' => 0]);
    $play($away, $libero, 'DIG')->assertOk();
    $response = $play($away, $libero, 'ERROR')->assertOk()
        ->assertJsonPath('data.actions.0.pointTo', 'opponent')
        ->assertJsonPath('data.actions.0.side', 'home')
        ->assertJsonPath('data.actions.1.pointTo', 'own')
        ->assertJsonPath('data.periodScores.0', ['home' => 1, 'away' => 0]);

    $lineups = collect($response->json('data.lineups'));
    expect($lineups->firstWhere('athleteId', (string) $setter->id)['stats'])->toMatchArray(['kills' => 1, 'assists' => 1, 'digs' => 0])
        ->and($lineups->firstWhere('athleteId', (string) $libero->id)['stats'])->toMatchArray(['digs' => 1, 'errors' => 1, 'kills' => 0]);
});

it('splits public matches into upcoming, live and results', function () {
    $upcoming = publicMatch(['title' => 'Upcoming derby']);
    $live = publicMatch(['title' => 'Live derby'], EventGameBoard::STATUS_RUNNING);
    $final = publicMatch(['title' => 'Final derby'], EventGameBoard::STATUS_FINAL);
    publicMatch(['visibility' => 'INVITE_ONLY']);
    publicMatch(['published_at' => null]);
    publicMatch(['cancelled_at' => now()]);
    Event::factory()->create(['type' => 'TRYOUT']);
    $this->withToken(bearerFor(User::factory()->guardian()->create()));

    $this->getJson('/api/v1/matches')->assertOk()
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', (string) $upcoming->id)
        ->assertJsonPath('data.0.status', 'UPCOMING')->assertJsonPath('counts.live', 1);
    $this->getJson('/api/v1/matches?status=live')->assertOk()
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', (string) $live->id)->assertJsonPath('data.0.status', 'LIVE');
    $this->getJson('/api/v1/matches?status=results')->assertOk()
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', (string) $final->id)
        ->assertJsonPath('data.0.homeScore', 2)->assertJsonPath('data.0.awayScore', 1);
    $this->getJson('/api/v1/matches?status=results&q='.urlencode($final->opponentOrganization->name))->assertOk()->assertJsonCount(1, 'data');
    $this->getJson('/api/v1/matches?status=results&sport=BASKETBALL')->assertOk()->assertJsonCount(0, 'data');
});

it('shows a match box score with public names only', function () {
    $event = publicMatch(board: EventGameBoard::STATUS_FINAL);
    $minor = AthleteProfile::factory()->aged(15)->create(['first_name' => 'Aline', 'last_name' => 'Uwase']);
    $hidden = AthleteProfile::factory()->unpublished()->create(['first_name' => 'Hidden']);
    $event->lineupEntries()->create(['organization_id' => $event->organization_id, 'athlete_profile_id' => $minor->id, 'jersey_number' => 9]);
    $event->lineupEntries()->create(['organization_id' => $event->opponent_organization_id, 'athlete_profile_id' => $hidden->id, 'jersey_number' => 4]);
    $event->gameBoard->update(['player_stats' => [(string) $minor->id => ['goals' => 2]]]);

    $response = $this->withToken(bearerFor(User::factory()->scout()->create()))
        ->getJson("/api/v1/matches/{$event->id}")
        ->assertOk()
        ->assertJsonPath('data.status', 'FINAL')
        ->assertJsonPath('data.highlights.0', ['name' => 'Aline U.', 'side' => 'home', 'value' => 2, 'label' => 'Goals'])
        ->assertJsonPath('data.board.lineups.0.name', 'Aline U.')
        ->assertJsonPath('data.board.lineups.1.name', 'Player #4')
        ->assertJsonPath('data.board.lineups.1.profileSlug', null);

    expect($response->content())->not->toContain('Uwase')->not->toContain('Hidden');

    $private = publicMatch(['visibility' => 'INVITE_ONLY'], EventGameBoard::STATUS_FINAL);
    $this->getJson("/api/v1/matches/{$private->id}")->assertNotFound();
});

it('posts finished public matches to everyone\'s feed', function () {
    $final = publicMatch(['title' => 'Cup final'], EventGameBoard::STATUS_FINAL);
    publicMatch(['visibility' => 'INVITE_ONLY'], EventGameBoard::STATUS_FINAL);
    publicMatch([], EventGameBoard::STATUS_RUNNING);

    $response = $this->withToken(bearerFor(User::factory()->guardian()->create()))
        ->getJson('/api/v1/feed')
        ->assertOk();

    $results = collect($response->json('data'))->where('kind', 'MATCH_RESULT')->values();
    expect($results)->toHaveCount(1)
        ->and($results[0]['id'])->toBe("match-{$final->id}")
        ->and($results[0]['match'])->toMatchArray(['title' => 'Cup final', 'status' => 'FINAL', 'homeScore' => 2, 'awayScore' => 1]);
});

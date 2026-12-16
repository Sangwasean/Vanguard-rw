<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\Organization;
use App\Models\User;

/**
 * Plays one match on the game board through the API and ends it. Each play is [team, athlete, action].
 *
 * @param  list<array{0: Organization, 1: AthleteProfile, 2: string}>  $plays
 * @param  list<array{0: Organization, 1: AthleteProfile}>  $lineup
 */
function playBoardMatch(string $sport, User $registrar, Organization $home, Organization $away, array $lineup, array $plays): void
{
    $event = Event::factory()->for($registrar, 'organizer')->for($home, 'organization')
        ->create(['type' => 'MATCH', 'sport' => $sport, 'opponent_organization_id' => $away->id, 'starts_at' => now(), 'ends_at' => now()->addHours(2)]);
    foreach ($lineup as $index => [$team, $athlete]) {
        $event->lineupEntries()->create(['organization_id' => $team->id, 'athlete_profile_id' => $athlete->id, 'jersey_number' => $index + 1]);
    }

    test()->withToken(bearerFor($registrar));
    test()->postJson("/api/v1/events/{$event->id}/start")->assertOk();
    foreach ($plays as [$team, $athlete, $action]) {
        test()->postJson("/api/v1/events/{$event->id}/game-board/actions", ['organizationSlug' => $team->slug, 'athleteId' => $athlete->id, 'action' => $action])->assertOk();
    }
    test()->patchJson("/api/v1/events/{$event->id}/game-board/clock", ['period' => 1, 'secondsRemaining' => 0, 'status' => 'FINAL', 'expectedPeriod' => 1, 'expectedStatus' => 'PAUSED'])
        ->assertOk();
}

/** @return array{0: Organization, 1: Organization, 2: User} */
function boardRankingClubs(): array
{
    [$home, $away] = Organization::factory()->count(2)->create();
    $registrar = User::factory()->withRole(Role::Registrar)->create();
    $registrar->registrarOrganizations()->attach([$home->id, $away->id]);

    return [$home, $away, $registrar];
}

it('ranks handball players from their finished matches', function () {
    [$home, $away, $registrar] = boardRankingClubs();
    $back = AthleteProfile::factory()->playing('HANDBALL', 'BACK')->aged(15)->create(['gender' => 'FEMALE']);
    $keeper = AthleteProfile::factory()->playing('HANDBALL', 'GK')->aged(15)->create(['gender' => 'FEMALE']);
    $wing = AthleteProfile::factory()->playing('HANDBALL', 'WING')->aged(15)->create(['gender' => 'FEMALE']);
    $lineup = [[$home, $back], [$away, $keeper], [$away, $wing]];

    // Only goals, assists and saves count: misses, steals and cards are kept as stats but do not move the rating.
    $match = [
        [$home, $back, 'GOAL'], [$home, $back, 'GOAL'], [$home, $back, 'MISS'], [$home, $back, 'ASSIST'], [$home, $back, 'YELLOW_CARD'],
        [$away, $keeper, 'SAVE'], [$away, $keeper, 'SAVE'], [$away, $keeper, 'SAVE'], [$away, $keeper, 'SAVE'],
        [$away, $wing, 'GOAL'], [$away, $wing, 'STEAL'], [$away, $wing, 'SUSPENSION'], [$away, $wing, 'RED_CARD'],
    ];
    foreach (range(1, 3) as $ignored) {
        playBoardMatch('HANDBALL', $registrar, $home, $away, $lineup, $match);
    }

    $rows = $this->withToken(bearerFor(User::factory()->approvedScout()->create()))
        ->getJson('/api/v1/rankings?sport=HANDBALL&age_group=U16&gender=FEMALE')
        ->assertOk()
        ->json('data');

    // Per match: back 2 + 0.75 × 1 = 2.75; keeper 0.5 × 4 = 2; wing 1.
    expect(collect($rows)->mapWithKeys(fn (array $row): array => [$row['athlete']['slug'] => [$row['rank'], $row['rating']]])->all())->toEqual([
        $back->slug => [1, 2.75],
        $keeper->slug => [2, 2.0],
        $wing->slug => [3, 1.0],
    ])->and((array) $rows[0]['metrics'])->toBe(['matches' => 3, 'goals' => 6, 'assists' => 3, 'saves' => 0]);
});

it('ranks netball players on scoring, accuracy and intercepts from their finished matches', function () {
    [$home, $away, $registrar] = boardRankingClubs();
    $shooter = AthleteProfile::factory()->playing('NETBALL', 'GS')->aged(15)->create(['gender' => 'FEMALE']);
    $wasteful = AthleteProfile::factory()->playing('NETBALL', 'GA')->aged(15)->create(['gender' => 'FEMALE']);
    $defender = AthleteProfile::factory()->playing('NETBALL', 'GD')->aged(15)->create(['gender' => 'FEMALE']);
    $lineup = [[$home, $shooter], [$away, $wasteful], [$away, $defender]];

    $match = [
        [$home, $shooter, 'GOAL'], [$home, $shooter, 'GOAL'], [$home, $shooter, 'GOAL'], [$home, $shooter, 'MISS'],
        [$away, $wasteful, 'GOAL'], [$away, $wasteful, 'GOAL'], [$away, $wasteful, 'GOAL'], [$away, $wasteful, 'MISS'], [$away, $wasteful, 'MISS'], [$away, $wasteful, 'MISS'],
        [$away, $defender, 'INTERCEPT'], [$away, $defender, 'DEFLECTION'], [$away, $defender, 'REBOUND'], [$away, $defender, 'PENALTY'],
    ];
    foreach (range(1, 3) as $ignored) {
        playBoardMatch('NETBALL', $registrar, $home, $away, $lineup, $match);
    }

    $rows = $this->withToken(bearerFor(User::factory()->approvedScout()->create()))
        ->getJson('/api/v1/rankings?sport=NETBALL&age_group=U16&gender=FEMALE')
        ->assertOk()
        ->json('data');

    // Same 3 goals a match, but 75% accuracy beats 50%: 3 × 0.75 = 2.25 and 3 × 0.5 = 1.5; the defender gets 1.5 × 1 intercept.
    expect(collect($rows)->mapWithKeys(fn (array $row): array => [$row['athlete']['slug'] => [$row['rank'], $row['rating']]])->all())->toEqual([
        $shooter->slug => [1, 2.25],
        $wasteful->slug => [2, 1.5],
        $defender->slug => [2, 1.5],
    ])->and((array) $rows[0]['metrics'])->toBe(['matches' => 3, 'goals' => 9, 'goal_attempts' => 12, 'intercepts' => 0]);
});

it('counts a soccer own goal for the other team without crediting the player', function () {
    [$home, $away, $registrar] = boardRankingClubs();
    $defender = AthleteProfile::factory()->playing('SOCCER', 'CB')->create();
    $keeper = AthleteProfile::factory()->playing('SOCCER', 'GK')->create();
    $event = Event::factory()->for($registrar, 'organizer')->for($home, 'organization')
        ->create(['type' => 'MATCH', 'sport' => 'SOCCER', 'opponent_organization_id' => $away->id, 'starts_at' => now(), 'ends_at' => now()->addHours(2)]);
    $event->lineupEntries()->create(['organization_id' => $home->id, 'athlete_profile_id' => $defender->id, 'jersey_number' => 4]);
    $event->lineupEntries()->create(['organization_id' => $home->id, 'athlete_profile_id' => $keeper->id, 'jersey_number' => 1]);
    $this->withToken(bearerFor($registrar));
    $this->postJson("/api/v1/events/{$event->id}/start")->assertOk();

    $this->postJson("/api/v1/events/{$event->id}/game-board/actions", ['organizationSlug' => $home->slug, 'athleteId' => $defender->id, 'action' => 'OWN_GOAL'])
        ->assertOk()
        ->assertJsonPath('data.homeScore', 0)
        ->assertJsonPath('data.awayScore', 1)
        ->assertJsonPath('data.actions.0.pointTo', 'opponent');
    $final = $this->patchJson("/api/v1/events/{$event->id}/game-board/clock", ['period' => 1, 'secondsRemaining' => 0, 'status' => 'FINAL', 'expectedPeriod' => 1, 'expectedStatus' => 'PAUSED'])
        ->assertOk();

    $stats = fn (AthleteProfile $athlete): array => collect($final->json('data.lineups'))->firstWhere('athleteId', (string) $athlete->id)['stats'];
    // The own goal was conceded, so the keeper keeps no clean sheet.
    expect($stats($defender))->toMatchArray(['goals' => 0, 'own_goals' => 1, 'clean_sheets' => 0])
        ->and($stats($keeper)['clean_sheets'])->toBe(0);
});

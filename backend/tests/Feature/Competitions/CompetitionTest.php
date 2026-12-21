<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\Competition;
use App\Models\CompetitionSeason;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\Organization;
use App\Models\User;

/**
 * A finalized match between two clubs.
 *
 * @param  array<int, array<string, int>>  $stats
 */
function leagueMatch(Organization $home, Organization $away, int $homeScore, int $awayScore, array $stats = [], int $daysAgo = 7, ?CompetitionSeason $season = null): Event
{
    $event = Event::factory()->for($home, 'organization')->create([
        'type' => 'MATCH', 'sport' => 'SOCCER', 'opponent_organization_id' => $away->id,
        'starts_at' => now()->subDays($daysAgo), 'ends_at' => now()->subDays($daysAgo)->addHours(2), 'started_at' => now()->subDays($daysAgo),
    ]);
    foreach (array_keys($stats) as $id) {
        $event->lineupEntries()->create(['organization_id' => $home->id, 'athlete_profile_id' => $id, 'jersey_number' => $id]);
    }
    EventGameBoard::openFor($event)->update([
        'status' => EventGameBoard::STATUS_FINAL, 'finalized_at' => now()->subDays($daysAgo), 'home_score' => $homeScore, 'away_score' => $awayScore,
        'player_stats' => collect($stats)->mapWithKeys(fn (array $line, int $id): array => [(string) $id => $line])->all(),
    ]);
    if ($season) {
        $event->forceFill(['competition_season_id' => $season->id])->save();
    }

    return $event;
}

/** @return array{0: Competition, 1: CompetitionSeason, 2: User, 3: list<Organization>} */
function leagueWithTeams(): array
{
    $admin = User::factory()->withRole(Role::OrgAdmin)->create();
    $federation = Organization::factory()->federation()->verified()->administeredBy($admin)->create();
    $competition = Competition::factory()->create(['organization_id' => $federation->id, 'name' => 'Kigali U17 League', 'slug' => 'kigali-u17-league']);
    $season = CompetitionSeason::factory()->for($competition)->create();
    $teams = [
        Organization::factory()->create(['name' => 'APR Academy']),
        Organization::factory()->create(['name' => 'Rayon Youth']),
        Organization::factory()->create(['name' => 'Kiyovu Juniors']),
    ];
    $season->teams()->attach(collect($teams)->pluck('id'));

    return [$competition, $season, $admin, $teams];
}

it('works out the table, results and top scorers from finalized matches', function () {
    [, $season, , [$apr, $rayon, $kiyovu]] = leagueWithTeams();
    $striker = AthleteProfile::factory()->aged(16)->create(['first_name' => 'Eric', 'last_name' => 'Mugisha']);
    leagueMatch($apr, $rayon, 2, 1, [$striker->id => ['goals' => 2]], season: $season);
    leagueMatch($rayon, $kiyovu, 1, 1, season: $season);
    leagueMatch($kiyovu, $apr, 0, 3, [$striker->id => ['goals' => 1]], daysAgo: 3, season: $season);
    leagueMatch($apr, $rayon, 9, 0);

    $response = $this->getJson('/api/v1/competitions/kigali-u17-league')
        ->assertOk()
        ->assertJsonPath('data.name', 'Kigali U17 League')
        ->assertJsonPath('data.season.standings.0.organization.name', 'APR Academy')
        ->assertJsonPath('data.season.standings.0.points', 6)
        ->assertJsonPath('data.season.standings.0.difference', 4)
        ->assertJsonPath('data.season.standings.0.form', ['W', 'W'])
        ->assertJsonPath('data.season.standings.1.organization.name', 'Rayon Youth')
        ->assertJsonPath('data.season.standings.1.points', 1)
        ->assertJsonPath('data.season.standings.2.organization.name', 'Kiyovu Juniors')
        ->assertJsonPath('data.season.standings.2.lost', 1)
        ->assertJsonCount(3, 'data.season.matches')
        ->assertJsonPath('data.season.topScorers.stat', 'goals')
        ->assertJsonPath('data.season.topScorers.players.0', ['slug' => $striker->slug, 'name' => 'Eric M.', 'total' => 3, 'games' => 2])
        ->assertJsonPath('meta.canManage', false);

    expect($response->json('data.season.matches.0'))->toMatchArray(['home' => 'APR Academy', 'away' => 'Rayon Youth', 'homeScore' => 2, 'awayScore' => 1, 'status' => 'FINAL']);
});

it('lists competitions by sport', function () {
    leagueWithTeams();
    Competition::factory()->create(['sport' => 'BASKETBALL', 'name' => 'Schools Basketball Cup']);

    $this->getJson('/api/v1/competitions?sport=SOCCER')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.currentSeason.teams', 3);
});

it('lets the organiser create a competition, a season, add teams and count matches', function () {
    $admin = User::factory()->withRole(Role::OrgAdmin)->create();
    $federation = Organization::factory()->verified()->administeredBy($admin)->create();
    [$home, $away] = Organization::factory()->count(2)->create();

    $slug = $this->withToken(bearerFor($admin))
        ->postJson('/api/v1/competitions', ['name' => 'Huye Schools League', 'sport' => 'SOCCER', 'format' => 'LEAGUE', 'organization' => $federation->slug])
        ->assertCreated()
        ->assertJsonPath('data.slug', 'huye-schools-league')
        ->json('data.slug');
    $seasonId = $this->withToken(bearerFor($admin))
        ->postJson("/api/v1/competitions/{$slug}/seasons", ['name' => '2027', 'starts_on' => now()->subMonth()->toDateString()])
        ->assertCreated()
        ->json('data.id');
    foreach ([$home, $away] as $team) {
        $this->withToken(bearerFor($admin))->postJson("/api/v1/competition-seasons/{$seasonId}/teams", ['organization' => $team->slug])->assertNoContent();
    }

    $match = leagueMatch($home, $away, 1, 0);
    $outsider = leagueMatch($home, Organization::factory()->create(), 4, 0);
    $this->withToken(bearerFor($admin))->getJson("/api/v1/competition-seasons/{$seasonId}/candidate-matches")
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', (string) $match->id);

    $this->withToken(bearerFor($admin))->putJson("/api/v1/competition-seasons/{$seasonId}/matches/{$match->id}")->assertNoContent();
    $this->withToken(bearerFor($admin))->putJson("/api/v1/competition-seasons/{$seasonId}/matches/{$outsider->id}")
        ->assertUnprocessable()->assertJsonValidationErrors(['event' => 'two teams in the season']);

    $this->withToken(bearerFor($admin))->getJson("/api/v1/competitions/{$slug}")
        ->assertJsonPath('data.season.standings.0.organization.name', $home->name)
        ->assertJsonPath('data.season.standings.0.points', 3)
        ->assertJsonPath('meta.canManage', true);
});

it('keeps management to the organiser and platform admins', function () {
    [$competition, $season, , [$apr]] = leagueWithTeams();
    $stranger = User::factory()->withRole(Role::OrgAdmin)->create();
    $unverified = Organization::factory()->administeredBy($stranger)->create();

    $this->withToken(bearerFor($stranger))->postJson("/api/v1/competitions/{$competition->slug}/seasons", ['name' => '2028', 'starts_on' => today()->toDateString()])->assertForbidden();
    $this->withToken(bearerFor($stranger))->deleteJson("/api/v1/competition-seasons/{$season->id}/teams/{$apr->slug}")->assertForbidden();
    $this->withToken(bearerFor($stranger))->postJson('/api/v1/competitions', ['name' => 'My league', 'sport' => 'SOCCER', 'format' => 'LEAGUE', 'organization' => $competition->organization->slug])->assertForbidden();
    $this->withToken(bearerFor($stranger))->postJson('/api/v1/competitions', ['name' => 'My league', 'sport' => 'SOCCER', 'format' => 'LEAGUE', 'organization' => $unverified->slug])
        ->assertForbidden();

    resetAuth();
    $this->withToken(bearerFor(User::factory()->withRole(Role::SuperAdmin)->create()))
        ->deleteJson("/api/v1/competition-seasons/{$season->id}/teams/{$apr->slug}")->assertNoContent();
    expect($season->teams()->count())->toBe(2);
});

<?php

use App\Enums\RosterStatus;
use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\Organization;
use App\Models\OrganizationAnnouncement;
use App\Models\OrganizationRosterEntry;
use App\Models\User;
use App\Services\Rankings\RankingService;

it('shows a family their athlete\'s clubs, what is coming up, club news, games and ranking progress', function () {
    $guardian = User::factory()->guardian()->create();
    $kevin = AthleteProfile::factory()->playing('BASKETBALL')->create(['owner_id' => $guardian->id, 'first_name' => 'Kevin']);
    $club = Organization::factory()->create(['name' => 'Kigali United', 'schedule' => 'Tuesday and Thursday afternoons', 'contact_email' => 'club@example.rw']);
    $pending = Organization::factory()->create(['name' => 'Bugesera Falcons', 'schedule' => 'Weekends']);
    $rival = Organization::factory()->create(['name' => 'Huye Stars']);
    $stranger = Organization::factory()->create();
    OrganizationRosterEntry::factory()->for($club)->for($kevin, 'athleteProfile')->confirmed()->create();
    OrganizationRosterEntry::factory()->for($pending)->for($kevin, 'athleteProfile')->withStatus(RosterStatus::Pending)->create(['initiated_by' => 'GUARDIAN']);

    $clubTryout = Event::factory()->for($club, 'organization')->create(['title' => 'Club open session', 'sport' => 'BASKETBALL', 'starts_at' => now()->addDays(2), 'ends_at' => now()->addDays(2)->addHours(2)]);
    Event::factory()->for($stranger, 'organization')->create(['title' => 'Someone else\'s tryout']);
    Event::factory()->for($club, 'organization')->create(['title' => 'Private club camp', 'visibility' => 'INVITE_ONLY']);
    Event::factory()->for($club, 'organization')->create(['title' => 'Club netball tryout', 'sport' => 'NETBALL']);
    $match = Event::factory()->for($club, 'organization')->create([
        'type' => 'MATCH', 'sport' => 'BASKETBALL', 'title' => 'Derby', 'visibility' => 'INVITE_ONLY', 'opponent_organization_id' => $rival->id,
        'starts_at' => now()->addDay(), 'ends_at' => now()->addDay()->addHours(2),
    ]);
    $match->lineupEntries()->create(['organization_id' => $club->id, 'athlete_profile_id' => $kevin->id, 'jersey_number' => 7]);

    $played = Event::factory()->for($club, 'organization')->create([
        'type' => 'MATCH', 'sport' => 'BASKETBALL', 'title' => 'Last week', 'opponent_organization_id' => $rival->id,
        'starts_at' => now()->subWeek(), 'ends_at' => now()->subWeek()->addHours(2), 'started_at' => now()->subWeek(),
    ]);
    $played->lineupEntries()->create(['organization_id' => $club->id, 'athlete_profile_id' => $kevin->id, 'jersey_number' => 7]);
    EventGameBoard::openFor($played)->update([
        'status' => EventGameBoard::STATUS_FINAL, 'finalized_at' => now()->subWeek(), 'home_score' => 60, 'away_score' => 52,
        'player_stats' => [(string) $kevin->id => ['points' => 14, 'rebounds' => 5]],
    ]);
    AthleteStatLine::factory()->for($kevin, 'athleteProfile')->create([
        'sport' => 'BASKETBALL', 'season' => RankingService::currentSeason(), 'source' => AthleteStatLine::SOURCE_GAME,
        'metrics' => ['games' => 1, 'points' => 14, 'rebounds' => 5, 'assists' => 0],
    ]);

    OrganizationAnnouncement::factory()->for($club)->create(['body' => 'Training moves to 4pm on Thursday.']);
    OrganizationAnnouncement::factory()->for($pending)->create(['body' => 'Members only news']);

    $response = $this->withToken(bearerFor($guardian))->getJson("/api/v1/athletes/{$kevin->slug}/hub")->assertOk();

    $clubs = collect($response->json('data.clubs'))->keyBy('name');
    expect($clubs['Kigali United'])->toMatchArray(['status' => 'CONFIRMED', 'awaiting' => null, 'schedule' => 'Tuesday and Thursday afternoons', 'contactEmail' => 'club@example.rw'])
        ->and($clubs['Bugesera Falcons'])->toMatchArray(['status' => 'PENDING', 'awaiting' => 'CLUB', 'schedule' => null]);

    expect(collect($response->json('data.upcoming'))->pluck('title')->all())->toBe(['Derby', 'Club open session'])
        ->and($response->json('data.upcoming.0'))->toMatchArray(['inLineup' => true, 'opponent' => 'Huye Stars'])
        ->and($response->json('data.upcoming.1.id'))->toBe((string) $clubTryout->id);

    expect($response->json('data.news'))->toHaveCount(1)
        ->and($response->json('data.news.0.body'))->toBe('Training moves to 4pm on Thursday.');

    expect($response->json('data.games.0'))->toMatchArray(['title' => 'Last week', 'teamScore' => 60, 'opponentScore' => 52, 'result' => 'WIN'])
        ->and($response->json('data.games.0.stats.0'))->toMatchArray(['value' => 14]);

    expect($response->json('data.rankings.0'))->toMatchArray(['sport' => 'BASKETBALL', 'played' => 1, 'needed' => 1, 'fromGameBoards' => true])
        ->and($response->json('data.rankings.0.rank.rank'))->toBe(1);
});

it('keeps an athlete\'s hub to their own family', function () {
    $athlete = AthleteProfile::factory()->create();

    $this->withToken(bearerFor(User::factory()->guardian()->create()))
        ->getJson("/api/v1/athletes/{$athlete->slug}/hub")
        ->assertForbidden();
});

<?php

use App\Enums\Role;
use App\Enums\RosterInitiator;
use App\Enums\RosterStatus;
use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use App\Models\User;

beforeEach(function () {
    $this->admin = User::factory()->withRole(Role::OrgAdmin)->create();
    $this->organization = Organization::factory()->administeredBy($this->admin)->create();
});

it('summarises the club for its admins: counts, best-ranked athletes, requests, fixtures and activity', function () {
    $strong = AthleteProfile::factory()->create(['first_name' => 'Strong']);
    $weak = AthleteProfile::factory()->create(['first_name' => 'Steady', 'gender' => $strong->gender, 'date_of_birth' => $strong->date_of_birth]);
    $unranked = AthleteProfile::factory()->create(['first_name' => 'Newcomer']);
    foreach ([$strong, $weak, $unranked] as $athlete) {
        OrganizationRosterEntry::factory()->for($this->organization)->for($athlete, 'athleteProfile')->confirmed()->create();
    }
    AthleteStatLine::factory()->for($strong, 'athleteProfile')->create(['source' => AthleteStatLine::SOURCE_GAME, 'metrics' => ['matches' => 5, 'goals' => 9, 'assists' => 3]]);
    AthleteStatLine::factory()->for($weak, 'athleteProfile')->create(['source' => AthleteStatLine::SOURCE_GAME, 'metrics' => ['matches' => 5, 'goals' => 1, 'assists' => 0]]);

    $request = OrganizationRosterEntry::factory()->for($this->organization)->withStatus(RosterStatus::Pending)
        ->create(['initiated_by' => RosterInitiator::Guardian]);
    OrganizationRosterEntry::factory()->for($this->organization)->withStatus(RosterStatus::Pending)->create();

    $opponent = Organization::factory()->create(['name' => 'Huye Stars']);
    $upcoming = Event::factory()->create([
        'type' => 'MATCH', 'organization_id' => $opponent->id, 'opponent_organization_id' => $this->organization->id,
        'starts_at' => now()->addDays(2), 'ends_at' => now()->addDays(2)->addHours(2),
    ]);
    $played = Event::factory()->create([
        'type' => 'MATCH', 'organization_id' => $this->organization->id, 'opponent_organization_id' => $opponent->id,
        'starts_at' => now()->subDay(), 'ends_at' => now()->subDay()->addHours(2), 'started_at' => now()->subDay(),
    ]);
    EventGameBoard::query()->create(['event_id' => $played->id, 'status' => EventGameBoard::STATUS_FINAL, 'home_score' => 3, 'away_score' => 1, 'finalized_at' => now()->subHours(20), 'period_scores' => [], 'player_stats' => [], 'action_log' => []]);

    $this->withToken(bearerFor($this->admin))
        ->getJson("/api/v1/organizations/{$this->organization->slug}/overview")
        ->assertOk()
        ->assertJsonPath('data.counts.athletes', 3)
        ->assertJsonPath('data.counts.requests', 1)
        ->assertJsonPath('data.counts.invitations', 1)
        ->assertJsonPath('data.counts.upcoming', 1)
        ->assertJsonCount(2, 'data.topAthletes')
        ->assertJsonPath('data.topAthletes.0.athlete.firstName', 'Strong')
        ->assertJsonPath('data.topAthletes.0.rank.rank', 1)
        ->assertJsonPath('data.topAthletes.1.athlete.firstName', 'Steady')
        ->assertJsonPath('data.requests.0.id', (string) $request->id)
        ->assertJsonPath('data.upcoming.0.id', (string) $upcoming->id)
        ->assertJsonPath('data.upcoming.0.opponent', 'Huye Stars')
        ->assertJsonPath('data.upcoming.0.home', false)
        ->assertJsonPath('data.results.0.outcome', 'WIN')
        ->assertJsonPath('data.results.0.score', ['ours' => 3, 'theirs' => 1])
        ->assertJsonFragment(['kind' => 'RESULT', 'text' => 'Beat Huye Stars 3–1']);
});

it('lists live matches first and drops matches that are already final', function () {
    $opponent = Organization::factory()->create();
    $later = Event::factory()->create([
        'type' => 'MATCH', 'organization_id' => $this->organization->id, 'opponent_organization_id' => $opponent->id,
        'starts_at' => now()->addDay(), 'ends_at' => now()->addDay()->addHours(2),
    ]);
    $live = Event::factory()->create([
        'type' => 'MATCH', 'organization_id' => $this->organization->id, 'opponent_organization_id' => $opponent->id,
        'starts_at' => now()->subHour(), 'ends_at' => now()->addHour(), 'started_at' => now()->subHour(),
    ]);
    $finishedEarly = Event::factory()->create([
        'type' => 'MATCH', 'organization_id' => $this->organization->id, 'opponent_organization_id' => $opponent->id,
        'starts_at' => now()->subHours(2), 'ends_at' => now()->addHour(), 'started_at' => now()->subHours(2),
    ]);
    EventGameBoard::query()->create(['event_id' => $finishedEarly->id, 'status' => EventGameBoard::STATUS_FINAL, 'home_score' => 0, 'away_score' => 0, 'finalized_at' => now(), 'period_scores' => [], 'player_stats' => [], 'action_log' => []]);

    $this->withToken(bearerFor($this->admin))
        ->getJson("/api/v1/organizations/{$this->organization->slug}/overview")
        ->assertOk()
        ->assertJsonPath('data.counts.upcoming', 2)
        ->assertJsonPath('data.upcoming.0.id', (string) $live->id)
        ->assertJsonPath('data.upcoming.0.live', true)
        ->assertJsonPath('data.upcoming.1.id', (string) $later->id)
        ->assertJsonPath('data.upcoming.1.live', false);
});

it('is only open to the club admins', function () {
    $this->withToken(bearerFor(User::factory()->withRole(Role::OrgAdmin)->create()))
        ->getJson("/api/v1/organizations/{$this->organization->slug}/overview")
        ->assertForbidden();
});

it('adds best ranks to confirmed athletes on the roster list', function () {
    $athlete = AthleteProfile::factory()->create();
    OrganizationRosterEntry::factory()->for($this->organization)->for($athlete, 'athleteProfile')->confirmed()->create();
    AthleteStatLine::factory()->for($athlete, 'athleteProfile')->create(['source' => AthleteStatLine::SOURCE_GAME, 'metrics' => ['matches' => 5, 'goals' => 4, 'assists' => 1]]);

    $this->withToken(bearerFor($this->admin))
        ->getJson("/api/v1/organizations/{$this->organization->slug}/roster")
        ->assertOk()
        ->assertJsonPath('data.0.athlete.bestRank.rank', 1)
        ->assertJsonPath('data.0.athlete.bestRank.sport', 'SOCCER');
});

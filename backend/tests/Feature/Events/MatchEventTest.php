<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Models\Event;
use App\Models\Organization;
use App\Models\User;
use App\Services\Rankings\RankingService;

function matchPayload(Organization $first, Organization $second, User $registrar, array $overrides = []): array
{
    $start = now()->addDays(10)->setTime(15, 0);

    return array_replace([
        'type' => 'MATCH',
        'visibility' => 'PUBLIC',
        'sport' => 'SOCCER',
        'title' => 'Remera derby',
        'description' => 'A friendly league match between two youth sides.',
        'startsAt' => $start->toIso8601String(),
        'endsAt' => $start->copy()->addHours(2)->toIso8601String(),
        'feeRwf' => 0,
        'capacity' => 30,
        'minAge' => 12,
        'maxAge' => 15,
        'hostName' => $first->name,
        'location' => ['province' => 'City of Kigali', 'district' => 'Gasabo'],
        'venueName' => 'Remera pitch',
        'organizationSlug' => $first->slug,
        'opponentOrganizationSlug' => $second->slug,
        'registrarIds' => [$registrar->id],
    ], $overrides);
}

function matchRegistrarFor(Organization ...$organizations): User
{
    $registrar = User::factory()->withRole(Role::Registrar)->create();
    $registrar->registrarOrganizations()->attach(collect($organizations)->pluck('id'));

    return $registrar;
}

it('only lets registrars set up matches for an organisation they are a registrar for', function () {
    [$own, $rival, $other] = Organization::factory()->count(3)->create();
    $registrar = matchRegistrarFor($own);
    $this->withToken(bearerFor($registrar));

    $this->postJson('/api/v1/events', matchPayload($rival, $other, $registrar))
        ->assertUnprocessable()->assertJsonValidationErrors('organizationSlug');
    $this->getJson("/api/v1/registrar/match-setup?organizations[0]={$rival->slug}&organizations[1]={$other->slug}&sport=SOCCER")
        ->assertForbidden();

    $this->getJson("/api/v1/registrar/match-setup?organizations[0]={$rival->slug}&organizations[1]={$own->slug}&sport=SOCCER")
        ->assertOk();
    $this->postJson('/api/v1/events', matchPayload($rival, $own, $registrar))->assertCreated();
});

it('lets an assigned registrar edit a match but not move it to other organisations', function () {
    [$home, $away, $other] = Organization::factory()->count(3)->create();
    $creator = matchRegistrarFor($home);
    $assigned = matchRegistrarFor();
    $event = Event::factory()->for($creator, 'organizer')->for($home, 'organization')
        ->create(['type' => 'MATCH', 'opponent_organization_id' => $away->id]);
    $event->assignedRegistrars()->attach($assigned);
    $this->withToken(bearerFor($assigned));

    $this->putJson("/api/v1/events/{$event->id}", matchPayload($home, $other, $assigned))
        ->assertUnprocessable()->assertJsonValidationErrors('organizationSlug');
    $this->putJson("/api/v1/events/{$event->id}", matchPayload($home, $away, $assigned, ['title' => 'Remera derby, rescheduled']))
        ->assertOk()->assertJsonPath('data.title', 'Remera derby, rescheduled');
});

it('records, undoes and finalizes soccer plays without touching registrar-entered statistics', function () {
    [$home, $away] = Organization::factory()->count(2)->create();
    $registrar = matchRegistrarFor($home);
    $event = Event::factory()->for($registrar, 'organizer')->for($home, 'organization')
        ->create(['type' => 'MATCH', 'sport' => 'SOCCER', 'opponent_organization_id' => $away->id, 'starts_at' => now(), 'ends_at' => now()->addHours(2)]);
    $keeper = AthleteProfile::factory()->playing('SOCCER', 'GK')->create();
    $striker = AthleteProfile::factory()->playing('SOCCER', 'ST')->create();
    $defender = AthleteProfile::factory()->playing('SOCCER', 'CB')->create();
    foreach ([[$keeper, $home, 1], [$striker, $home, 9], [$defender, $away, 4]] as [$athlete, $team, $number]) {
        $event->lineupEntries()->create(['organization_id' => $team->id, 'athlete_profile_id' => $athlete->id, 'jersey_number' => $number]);
    }
    $manual = AthleteStatLine::factory()->for($striker, 'athleteProfile')
        ->create(['metrics' => ['matches' => 10, 'goals' => 7, 'assists' => 1], 'source' => AthleteStatLine::SOURCE_MANUAL]);
    $this->withToken(bearerFor($registrar));

    $this->getJson("/api/v1/events/{$event->id}/game-board")->assertConflict();
    $this->postJson("/api/v1/events/{$event->id}/start")->assertOk();

    $play = fn (string $action) => $this->postJson("/api/v1/events/{$event->id}/game-board/actions", [
        'organizationSlug' => $home->slug, 'athleteId' => $striker->id, 'action' => $action,
    ])->assertOk();
    $play('GOAL');
    $mistake = $play('GOAL')->assertJsonPath('data.homeScore', 2)->json('data.actions.0.id');

    $statsOf = fn ($response, AthleteProfile $athlete): array => collect($response->json('data.lineups'))->firstWhere('athleteId', (string) $athlete->id)['stats'];

    $undone = $this->deleteJson("/api/v1/events/{$event->id}/game-board/actions/{$mistake}")
        ->assertOk()
        ->assertJsonPath('data.homeScore', 1)
        ->assertJsonPath('data.periodScores.0', ['home' => 1, 'away' => 0])
        ->assertJsonCount(1, 'data.actions');
    expect($statsOf($undone, $striker)['goals'])->toBe(1);

    $final = $this->patchJson("/api/v1/events/{$event->id}/game-board/clock", ['period' => 2, 'secondsRemaining' => 0, 'status' => 'FINAL', 'expectedPeriod' => 1, 'expectedStatus' => 'PAUSED'])
        ->assertOk();
    // Only goalkeepers and defenders get a clean sheet, and only when their team concedes nothing.
    expect($statsOf($final, $keeper)['clean_sheets'])->toBe(1)
        ->and($statsOf($final, $striker)['clean_sheets'])->toBe(0)
        ->and($statsOf($final, $defender)['clean_sheets'])->toBe(0);
    $this->deleteJson("/api/v1/events/{$event->id}/game-board/actions/{$mistake}")->assertConflict();

    $season = RankingService::currentSeason();
    expect($manual->fresh()->metrics)->toBe(['matches' => 10, 'goals' => 7, 'assists' => 1])
        ->and($manual->fresh()->source)->toBe(AthleteStatLine::SOURCE_MANUAL);
    $game = AthleteStatLine::query()->where('athlete_profile_id', $striker->id)->where('season', $season)->where('source', AthleteStatLine::SOURCE_GAME)->sole();
    // One finalized match is below the three-match minimum, so the game line is kept but not ranked yet.
    expect($game->metrics)->toMatchArray(['matches' => 1, 'goals' => 1])
        ->and($game->qualified)->toBeFalse();
});

it('lets a registrar set the quarter length before the first quarter starts', function () {
    [$home, $away] = Organization::factory()->count(2)->create();
    $registrar = matchRegistrarFor($home);
    $event = Event::factory()->for($registrar, 'organizer')->for($home, 'organization')
        ->create(['type' => 'MATCH', 'sport' => 'BASKETBALL', 'opponent_organization_id' => $away->id, 'starts_at' => now(), 'ends_at' => now()->addHours(2)]);
    $this->withToken(bearerFor($registrar));
    $this->postJson("/api/v1/events/{$event->id}/start")->assertOk();
    $length = fn (int $minutes) => $this->patchJson("/api/v1/events/{$event->id}/game-board/period-length", ['minutes' => $minutes]);
    $clock = fn (array $change) => $this->patchJson("/api/v1/events/{$event->id}/game-board/clock", $change + ['period' => 1, 'expectedPeriod' => 1]);

    $this->getJson("/api/v1/events/{$event->id}/game-board")->assertOk()
        ->assertJsonPath('data.rules.periodSeconds', 600)
        ->assertJsonPath('data.periodLengthEditable', true);
    $length(0)->assertUnprocessable();
    $length(8)->assertOk()
        ->assertJsonPath('data.rules.periodSeconds', 480)
        ->assertJsonPath('data.rules.standardPeriodSeconds', 600)
        ->assertJsonPath('data.secondsRemaining', 480);

    // The clock can no longer be set beyond the match's own quarter length.
    $clock(['secondsRemaining' => 600, 'status' => 'RUNNING', 'expectedStatus' => 'PAUSED'])->assertUnprocessable();
    $clock(['secondsRemaining' => 480, 'status' => 'RUNNING', 'expectedStatus' => 'PAUSED'])->assertOk()
        ->assertJsonPath('data.periodLengthEditable', false);
    $length(12)->assertConflict()
        ->assertJsonPath('detail', 'The quarter length can only be changed before the first quarter starts.');

    // Later quarters keep the chosen length.
    $clock(['secondsRemaining' => 100, 'status' => 'PAUSED', 'expectedStatus' => 'RUNNING'])->assertOk();
    $this->patchJson("/api/v1/events/{$event->id}/game-board/clock", ['period' => 2, 'secondsRemaining' => 480, 'status' => 'PAUSED', 'expectedPeriod' => 1, 'expectedStatus' => 'PAUSED'])
        ->assertOk()->assertJsonPath('data.secondsRemaining', 480)->assertJsonPath('data.rules.periodSeconds', 480);
});

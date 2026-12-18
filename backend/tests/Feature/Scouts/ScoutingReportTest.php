<?php

use App\Models\AthleteProfile;
use App\Models\ScoutingReport;
use App\Models\User;

/** @return array<string, mixed> */
function scoutingReportPayload(AthleteProfile $athlete, array $overrides = []): array
{
    return array_merge([
        'athlete_profile_id' => $athlete->id,
        'sport' => 'SOCCER',
        'position' => 'CM',
        'observed_on' => now()->subDay()->toDateString(),
        'ratings' => ['passing' => 9, 'tactical_awareness' => 8, 'shooting' => 6],
        'strengths' => 'Excellent vision.',
        'weaknesses' => 'Shooting from distance.',
        'summary' => 'Controlled the midfield for the whole match.',
        'recommendation' => 'TRIAL',
    ], $overrides);
}

it('lets an approved scout write a report', function () {
    $scout = User::factory()->approvedScout()->create();
    $athlete = AthleteProfile::factory()->create(['first_name' => 'Eric']);

    $this->withToken(bearerFor($scout))
        ->postJson('/api/v1/me/scouting-reports', scoutingReportPayload($athlete))
        ->assertCreated()
        ->assertJsonPath('data.recommendation', 'TRIAL')
        ->assertJsonPath('data.ratings.passing', 9)
        ->assertJsonPath('data.averageRating', 7.7)
        ->assertJsonPath('data.athlete.firstName', 'Eric');
});

it('is not for people who cannot view talent', function () {
    $scout = User::factory()->scout()->create();
    $athlete = AthleteProfile::factory()->create();

    $this->withToken(bearerFor($scout))
        ->postJson('/api/v1/me/scouting-reports', scoutingReportPayload($athlete))
        ->assertForbidden();
});

it('validates ratings, dates and positions', function (array $overrides, string $field, string $message) {
    $scout = User::factory()->approvedScout()->create();
    $athlete = AthleteProfile::factory()->create();

    $this->withToken(bearerFor($scout))
        ->postJson('/api/v1/me/scouting-reports', scoutingReportPayload($athlete, $overrides))
        ->assertUnprocessable()
        ->assertJsonValidationErrors([$field => $message]);
})->with([
    'unknown attribute' => [['ratings' => ['charisma' => 7]], 'ratings', 'Unknown rating: charisma'],
    'rating too high' => [['ratings' => ['passing' => 11]], 'ratings.passing', 'from 1 to 10'],
    'no ratings' => [['ratings' => []], 'ratings', 'required'],
    'future date' => [['observed_on' => now()->addDay()->toDateString()], 'observed_on', 'cannot be in the future'],
    'wrong position' => [['position' => 'PG'], 'position', 'position for this sport'],
    'no summary' => [['summary' => 'ok'], 'summary', 'short summary'],
]);

it('lists only the scout\'s own reports, filtered by athlete', function () {
    $scout = User::factory()->approvedScout()->create();
    $athlete = AthleteProfile::factory()->create();
    ScoutingReport::factory()->for($scout, 'scout')->for($athlete)->create();
    ScoutingReport::factory()->for($scout, 'scout')->create();
    ScoutingReport::factory()->create(['athlete_profile_id' => $athlete->id]);

    $this->withToken(bearerFor($scout))->getJson('/api/v1/me/scouting-reports')->assertOk()->assertJsonCount(2, 'data');
    $this->withToken(bearerFor($scout))->getJson("/api/v1/me/scouting-reports?athlete={$athlete->id}")->assertOk()->assertJsonCount(1, 'data');
});

it('updates and deletes the scout\'s own report', function () {
    $report = ScoutingReport::factory()->create();
    $token = bearerFor($report->scout);

    $this->withToken($token)
        ->patchJson("/api/v1/me/scouting-reports/{$report->id}", ['recommendation' => 'SIGN', 'ratings' => ['passing' => 10]])
        ->assertOk()
        ->assertJsonPath('data.recommendation', 'SIGN')
        ->assertJsonPath('data.averageRating', 10);

    $this->withToken($token)->deleteJson("/api/v1/me/scouting-reports/{$report->id}")->assertNoContent();
    $this->assertDatabaseMissing('scouting_reports', ['id' => $report->id]);
});

it('hides another scout\'s report', function (string $method) {
    $report = ScoutingReport::factory()->create();
    $other = User::factory()->approvedScout()->create();

    $this->withToken(bearerFor($other))->json($method, "/api/v1/me/scouting-reports/{$report->id}", ['recommendation' => 'SIGN'])
        ->assertNotFound();
})->with(['GET', 'PATCH', 'DELETE']);

it('does not let an update move the report to another athlete', function () {
    $report = ScoutingReport::factory()->create();

    $this->withToken(bearerFor($report->scout))
        ->patchJson("/api/v1/me/scouting-reports/{$report->id}", ['athlete_profile_id' => AthleteProfile::factory()->create()->id])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['athlete_profile_id']);
});

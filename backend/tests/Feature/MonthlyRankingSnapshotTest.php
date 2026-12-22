<?php

use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Services\Rankings\RankingService;
use Illuminate\Support\Carbon;

it('updates a monthly snapshot without replacing earlier national or district ranks', function () {
    $this->travelTo(Carbon::parse('2026-06-30 20:00:00', 'Africa/Kigali'));
    $athlete = AthleteProfile::factory()->aged(16)->create(['district' => 'Gasabo']);
    $line = AthleteStatLine::factory()->for($athlete)->create([
        'season' => RankingService::currentSeason(), 'source' => AthleteStatLine::SOURCE_GAME,
    ]);
    $line->forceFill(['rating' => 7, 'qualified' => true])->save();
    $this->artisan('rankings:snapshot-month')->assertSuccessful();

    $this->travelTo(Carbon::parse('2026-07-01 20:00:00', 'Africa/Kigali'));
    $line->forceFill(['rating' => 8])->save();
    $this->artisan('rankings:snapshot-month')->assertSuccessful();
    $this->artisan('rankings:snapshot-month')->assertSuccessful();

    $this->assertDatabaseCount('monthly_athlete_rankings', 2);
    $this->assertDatabaseHas('monthly_athlete_rankings', [
        'athlete_profile_id' => $athlete->id, 'month' => '2026-06-01',
        'national_rank' => 1, 'district_rank' => 1, 'rating' => 7,
    ]);
    $this->assertDatabaseHas('monthly_athlete_rankings', [
        'athlete_profile_id' => $athlete->id, 'month' => '2026-07-01', 'rating' => 8,
    ]);
});

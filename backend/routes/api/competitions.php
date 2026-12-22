<?php

use App\Http\Controllers\Competitions\CompetitionController;
use Illuminate\Support\Facades\Route;

/*
 * Competition routes. Loaded inside the /api/v1 prefix group in routes/api.php.
 * Tables and results are public; managing a competition needs an organiser account.
 */

Route::get('/competitions', [CompetitionController::class, 'index']);
Route::get('/competitions/{competition}', [CompetitionController::class, 'show']);
Route::get('/competitions/{competition}/team-history/{organization}', [CompetitionController::class, 'teamHistory']);

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/competitions', [CompetitionController::class, 'store'])->middleware('throttle:roster-invites');
    Route::post('/competitions/{competition}/seasons', [CompetitionController::class, 'storeSeason']);
    Route::post('/competition-seasons/{season}/teams', [CompetitionController::class, 'addTeam'])->whereNumber('season');
    Route::post('/competition-seasons/{season}/schedule', [CompetitionController::class, 'generateSchedule'])->whereNumber('season');
    Route::patch('/competition-seasons/{season}/schedule/{slot}', [CompetitionController::class, 'recordTieBreaker'])->whereNumber(['season', 'slot']);
    Route::post('/competition-seasons/{season}/awards', [CompetitionController::class, 'storeAward'])->whereNumber('season');
    Route::delete('/competition-seasons/{season}/teams/{organization}', [CompetitionController::class, 'removeTeam'])->whereNumber('season');
    Route::get('/competition-seasons/{season}/candidate-matches', [CompetitionController::class, 'candidateMatches'])->whereNumber('season');
    Route::put('/competition-seasons/{season}/matches/{event}', [CompetitionController::class, 'attachMatch'])->whereNumber(['season', 'event']);
    Route::delete('/competition-seasons/{season}/matches/{event}', [CompetitionController::class, 'detachMatch'])->whereNumber(['season', 'event']);
});

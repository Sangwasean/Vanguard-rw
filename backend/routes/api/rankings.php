<?php

use App\Http\Controllers\AthleteStatsController;
use App\Http\Controllers\RankingsController;
use Illuminate\Support\Facades\Route;

/*
 * Statistics and rankings routes. Loaded inside the /api/v1 prefix group in routes/api.php.
 */

Route::get('/stat-metrics', [RankingsController::class, 'metrics']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/rankings', [RankingsController::class, 'index'])
        ->middleware(['role:SCOUT,ORG_ADMIN,SUPER_ADMIN', 'throttle:discover']);

    Route::get('/athletes/{athlete}/stats', [AthleteStatsController::class, 'index']);
    Route::put('/athletes/{athlete}/stats', [AthleteStatsController::class, 'upsert'])
        ->middleware('throttle:stats-entry');
    Route::delete('/athletes/{athlete}/stats/{statLine}', [AthleteStatsController::class, 'destroy'])
        ->scopeBindings();
});

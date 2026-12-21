<?php

use App\Http\Controllers\Admin\ScoutApplicationReviewController;
use App\Http\Controllers\Scout\ComparePlayersController;
use App\Http\Controllers\Scout\RecommendationController;
use App\Http\Controllers\Scout\RecruitmentCaseController;
use App\Http\Controllers\Scout\SavedSearchController;
use App\Http\Controllers\Scout\ScoutingReportController;
use App\Http\Controllers\ScoutApplicationController;
use App\Http\Controllers\ShortlistController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'throttle:discover'])->group(function (): void {
    Route::get('/me/shortlist', [ShortlistController::class, 'index']);
    Route::match(['put', 'patch', 'delete'], '/me/shortlist/{id}', [ShortlistController::class, 'update'])->whereNumber('id');
    Route::get('/compare', ComparePlayersController::class);
    Route::get('/me/recommendations', RecommendationController::class);
    Route::apiResource('/me/saved-searches', SavedSearchController::class)->except('show')->parameters(['saved-searches' => 'savedSearch']);
});

// The recruitment workspace: a private pipeline and scouting reports. Each controller checks talent access.
Route::middleware(['auth:sanctum', 'throttle:discover'])->prefix('me')->group(function (): void {
    Route::apiResource('recruitment', RecruitmentCaseController::class)
        ->parameters(['recruitment' => 'recruitmentCase'])
        ->whereNumber('recruitmentCase');
    Route::apiResource('scouting-reports', ScoutingReportController::class)
        ->parameters(['scouting-reports' => 'scoutingReport'])
        ->whereNumber('scoutingReport');
});

/*
 * scouts routes. Loaded inside the /api/v1 prefix group in routes/api.php.
 * Each route declares its own auth and role middleware.
 */

Route::middleware(['auth:sanctum', 'role:SCOUT'])->group(function () {
    Route::get('/scout-application', [ScoutApplicationController::class, 'show']);
    Route::put('/scout-application', [ScoutApplicationController::class, 'update'])
        ->middleware('throttle:scout-application');
});

Route::middleware(['auth:sanctum', 'role:SUPER_ADMIN'])->prefix('admin')->group(function () {
    Route::get('/scout-applications', [ScoutApplicationReviewController::class, 'index']);
    Route::post('/scout-applications/{application}/approve', [ScoutApplicationReviewController::class, 'approve']);
    Route::post('/scout-applications/{application}/reject', [ScoutApplicationReviewController::class, 'reject']);
});

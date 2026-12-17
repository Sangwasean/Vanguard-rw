<?php

use App\Http\Controllers\Admin\ScoutApplicationReviewController;
use App\Http\Controllers\ScoutApplicationController;
use App\Http\Controllers\ShortlistController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'throttle:discover'])->group(function (): void {
    Route::get('/me/shortlist', [ShortlistController::class, 'index']);
    Route::match(['put', 'patch', 'delete'], '/me/shortlist/{id}', [ShortlistController::class, 'update'])->whereNumber('id');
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

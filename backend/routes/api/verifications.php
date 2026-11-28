<?php

use App\Http\Controllers\Admin\VerificationQueueController;
use App\Http\Controllers\AthleteVerificationController;
use Illuminate\Support\Facades\Route;

/*
 * verifications routes. Loaded inside the /api/v1 prefix group in routes/api.php.
 * Each route declares its own auth and role middleware.
 */

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/athletes/{athlete}/verifications', [AthleteVerificationController::class, 'index']);
    Route::post('/athletes/{athlete}/verifications', [AthleteVerificationController::class, 'store'])
        ->middleware('throttle:10,60');

    Route::middleware('role:SUPER_ADMIN')->prefix('admin/verifications')->group(function () {
        Route::get('/', [VerificationQueueController::class, 'index']);
        Route::get('/{verification}/document', [VerificationQueueController::class, 'document']);
        Route::post('/{verification}/decision', [VerificationQueueController::class, 'decide']);
    });
});

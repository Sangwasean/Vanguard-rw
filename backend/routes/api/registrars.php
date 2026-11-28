<?php

use App\Http\Controllers\Registrar\AthleteClaimController;
use App\Http\Controllers\Registrar\AthleteHistoryController;
use App\Http\Controllers\Registrar\OrganizationRegistrarController;
use App\Http\Controllers\Registrar\RegistrarAthleteController;
use Illuminate\Support\Facades\Route;

/*
 * registrars routes. Loaded inside the /api/v1 prefix group in routes/api.php.
 * Each route declares its own auth and role middleware.
 */

Route::middleware('auth:sanctum')->group(function () {
    Route::middleware('role:REGISTRAR')->prefix('registrar')->group(function () {
        Route::get('/organizations', [RegistrarAthleteController::class, 'organizations']);
        Route::get('/athletes', [RegistrarAthleteController::class, 'index']);
        Route::post('/athletes', [RegistrarAthleteController::class, 'store'])->middleware('throttle:registrar-entries');
        Route::get('/athletes/{athlete}', [RegistrarAthleteController::class, 'show']);
        Route::put('/athletes/{athlete}', [RegistrarAthleteController::class, 'update'])->middleware('throttle:registrar-entries');
    });

    Route::get('/me/athlete-claims', [AthleteClaimController::class, 'index']);
    Route::post('/me/athlete-claims/{athlete}/confirm', [AthleteClaimController::class, 'confirm']);
    Route::post('/me/athlete-claims/{athlete}/decline', [AthleteClaimController::class, 'decline']);

    Route::get('/athletes/{athlete}/history', AthleteHistoryController::class);

    Route::get('/organizations/{organization}/registrars', [OrganizationRegistrarController::class, 'index']);
    Route::post('/organizations/{organization}/registrars', [OrganizationRegistrarController::class, 'store'])
        ->middleware('throttle:roster-invites');
    Route::delete('/organizations/{organization}/registrars/{registrar}', [OrganizationRegistrarController::class, 'destroy']);
});

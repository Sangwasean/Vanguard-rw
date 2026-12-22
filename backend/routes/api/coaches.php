<?php

use App\Http\Controllers\Coach\AthleteCoachNoteController;
use App\Http\Controllers\Coach\CoachJoinRequestController;
use App\Http\Controllers\Coach\CoachProfileController;
use App\Http\Controllers\Coach\CoachSquadController;
use App\Http\Controllers\Coach\DevelopmentController;
use App\Http\Controllers\Coach\OrganizationCoachController;
use App\Http\Controllers\Coach\OrganizationCoachRequestController;
use App\Http\Controllers\Coach\PlayerEvaluationController;
use App\Http\Controllers\Scout\ScoutProfileController;
use Illuminate\Support\Facades\Route;

/*
 * coaches and scout profile routes. Loaded inside the /api/v1 prefix group in routes/api.php.
 * Each route declares its own auth and role middleware.
 */

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/coach/squad', CoachSquadController::class)->middleware('role:COACH');

    Route::get('/organizations/{organization}/coaches', [OrganizationCoachController::class, 'index']);
    Route::post('/organizations/{organization}/coaches', [OrganizationCoachController::class, 'store'])
        ->middleware('throttle:roster-invites');
    Route::delete('/organizations/{organization}/coaches/{coach}', [OrganizationCoachController::class, 'destroy']);

    Route::get('/me/coach-requests', [CoachJoinRequestController::class, 'index'])->middleware('role:COACH');
    Route::post('/organizations/{organization}/coach-requests', [CoachJoinRequestController::class, 'store'])
        ->middleware(['role:COACH', 'throttle:roster-invites']);
    Route::delete('/coach-requests/{coachJoinRequest}', [CoachJoinRequestController::class, 'destroy']);

    Route::scopeBindings()->group(function () {
        Route::get('/organizations/{organization}/coach-requests', [OrganizationCoachRequestController::class, 'index']);
        Route::post('/organizations/{organization}/coach-requests/{coachJoinRequest}/accept', [OrganizationCoachRequestController::class, 'accept']);
        Route::post('/organizations/{organization}/coach-requests/{coachJoinRequest}/decline', [OrganizationCoachRequestController::class, 'decline']);
    });

    Route::get('/athletes/{athlete}/coach-notes', [AthleteCoachNoteController::class, 'index']);
    Route::post('/athletes/{athlete}/coach-notes', [AthleteCoachNoteController::class, 'store'])
        ->middleware('throttle:roster-invites');
    Route::delete('/coach-notes/{note}', [AthleteCoachNoteController::class, 'destroy']);

    Route::get('/athletes/{athlete}/evaluations', [PlayerEvaluationController::class, 'index']);
    Route::get('/athletes/{athlete}/evaluation-profile', [PlayerEvaluationController::class, 'profile']);
    Route::post('/athletes/{athlete}/evaluations', [PlayerEvaluationController::class, 'store'])
        ->middleware('throttle:roster-invites');
    Route::patch('/evaluations/{evaluation}', [PlayerEvaluationController::class, 'update'])->whereNumber('evaluation');
    Route::delete('/evaluations/{evaluation}', [PlayerEvaluationController::class, 'destroy'])->whereNumber('evaluation');

    Route::get('/athletes/{athlete}/development', [DevelopmentController::class, 'show']);
    Route::post('/athletes/{athlete}/development-plans', [DevelopmentController::class, 'storePlan'])->middleware('throttle:roster-invites');
    Route::patch('/development-plans/{plan}', [DevelopmentController::class, 'updatePlan'])->whereNumber('plan');
    Route::post('/development-plans/{plan}/goals', [DevelopmentController::class, 'storeGoal'])->whereNumber('plan')->middleware('throttle:roster-invites');
    Route::patch('/development-goals/{goal}', [DevelopmentController::class, 'updateGoal'])->whereNumber('goal');
    Route::delete('/development-goals/{goal}', [DevelopmentController::class, 'destroyGoal'])->whereNumber('goal');

    Route::get('/coaches/{coach}', [CoachProfileController::class, 'show'])->whereNumber('coach');
    Route::put('/me/coach-profile', [CoachProfileController::class, 'update'])->middleware('throttle:scout-application');

    Route::get('/scouts/{scout}', [ScoutProfileController::class, 'show'])->whereNumber('scout');
    Route::put('/me/scout-profile', [ScoutProfileController::class, 'update'])->middleware('throttle:scout-application');
});

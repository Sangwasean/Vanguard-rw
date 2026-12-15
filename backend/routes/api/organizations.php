<?php

use App\Http\Controllers\OrganizationAnnouncementController;
use App\Http\Controllers\OrganizationController;
use App\Http\Controllers\OrganizationFollowController;
use App\Http\Controllers\OrganizationJoinRequestController;
use App\Http\Controllers\OrganizationOverviewController;
use App\Http\Controllers\OrganizationRosterController;
use App\Http\Controllers\RosterInviteController;
use Illuminate\Support\Facades\Route;

/*
 * organizations routes. Loaded inside the /api/v1 prefix group in routes/api.php.
 * Each route declares its own auth and role middleware.
 */

Route::get('/organizations', [OrganizationController::class, 'index']);
Route::get('/organizations/{organization}', [OrganizationController::class, 'show']);

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/organizations', [OrganizationController::class, 'store'])->middleware('throttle:scout-application');
    Route::put('/organizations/{organization}', [OrganizationController::class, 'update']);
    Route::get('/me/organizations', [OrganizationController::class, 'mine']);
    Route::get('/me/followed-organizations', [OrganizationFollowController::class, 'index']);
    Route::post('/organizations/{organization}/follow', [OrganizationFollowController::class, 'store'])
        ->middleware('throttle:roster-invites');
    Route::delete('/organizations/{organization}/follow', [OrganizationFollowController::class, 'destroy']);
    Route::post('/organizations/{organization}/join-requests', [OrganizationJoinRequestController::class, 'store'])
        ->middleware('throttle:roster-invites');

    Route::scopeBindings()->group(function () {
        Route::get('/organizations/{organization}/overview', OrganizationOverviewController::class);
        Route::get('/organizations/{organization}/roster', [OrganizationRosterController::class, 'index']);
        Route::post('/organizations/{organization}/roster', [OrganizationRosterController::class, 'store'])
            ->middleware('throttle:roster-invites');
        Route::delete('/organizations/{organization}/roster/{rosterEntry}', [OrganizationRosterController::class, 'destroy']);
        Route::post('/organizations/{organization}/roster/{rosterEntry}/accept', [OrganizationRosterController::class, 'accept']);
        Route::post('/organizations/{organization}/roster/{rosterEntry}/decline', [OrganizationRosterController::class, 'decline']);

        Route::post('/organizations/{organization}/announcements', [OrganizationAnnouncementController::class, 'store']);
        Route::delete('/organizations/{organization}/announcements/{announcement}', [OrganizationAnnouncementController::class, 'destroy']);
    });

    Route::get('/me/roster-invites', [RosterInviteController::class, 'index']);
    Route::post('/roster-invites/{entry}/confirm', [RosterInviteController::class, 'confirm']);
    Route::post('/roster-invites/{entry}/decline', [RosterInviteController::class, 'decline']);
    Route::post('/roster-invites/{entry}/leave', [RosterInviteController::class, 'leave']);
});

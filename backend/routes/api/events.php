<?php

use App\Http\Controllers\AthleteGamesController;
use App\Http\Controllers\EventCheckInController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\EventInvitationController;
use App\Http\Controllers\EventRegistrationController;
use App\Http\Controllers\MatchController;
use App\Http\Controllers\Registrar\EventGameBoardController;
use App\Http\Controllers\Registrar\RegistrarGamesController;
use Illuminate\Support\Facades\Route;

/*
 * events routes. Loaded inside the /api/v1 prefix group in routes/api.php.
 * Each route declares its own auth and role middleware.
 */

// Public: events are not sensitive.
Route::get('/events', [EventController::class, 'index']);
Route::get('/events/{event}', [EventController::class, 'show'])->whereNumber('event');
Route::middleware('auth:sanctum')->get('/events/{event}/athletes', [EventCheckInController::class, 'registeredAthletes'])->whereNumber('event');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/matches', [MatchController::class, 'index']);
    Route::get('/matches/{event}', [MatchController::class, 'show'])->whereNumber('event');

    Route::get('/me/games', [AthleteGamesController::class, 'index'])->middleware('role:ATHLETE');
    Route::get('/registrar/games', [RegistrarGamesController::class, 'index'])->middleware('role:REGISTRAR');

    // Organisers
    Route::get('/me/events', [EventController::class, 'mine'])
        ->middleware('role:EVENT_ORGANIZER,ORG_ADMIN,REGISTRAR,SUPER_ADMIN');
    Route::post('/events', [EventController::class, 'store']);
    Route::put('/events/{event}', [EventController::class, 'update'])->whereNumber('event');
    Route::post('/events/{event}/cancel', [EventController::class, 'cancel'])->whereNumber('event');
    Route::post('/events/{event}/start', [EventController::class, 'start'])->whereNumber('event');
    Route::get('/events/{event}/game-board', [EventGameBoardController::class, 'show'])->whereNumber('event');
    Route::post('/events/{event}/game-board/actions', [EventGameBoardController::class, 'action'])->whereNumber('event');
    Route::delete('/events/{event}/game-board/actions/{actionId}', [EventGameBoardController::class, 'undo'])->whereNumber('event')->whereUuid('actionId');
    Route::patch('/events/{event}/game-board/lineup', [EventGameBoardController::class, 'lineup'])->whereNumber('event');
    Route::patch('/events/{event}/game-board/clock', [EventGameBoardController::class, 'clock'])->whereNumber('event');
    Route::patch('/events/{event}/game-board/period-length', [EventGameBoardController::class, 'periodLength'])->whereNumber('event');

    // Guardians: registrations and passes
    Route::post('/events/{event}/registrations', [EventRegistrationController::class, 'store'])
        ->whereNumber('event')
        ->middleware('throttle:event-registration');
    Route::get('/me/passes', [EventRegistrationController::class, 'mine']);
    Route::delete('/me/passes/{registration}', [EventRegistrationController::class, 'destroy'])->whereNumber('registration');

    Route::get('/events/{event}/invitations', [EventInvitationController::class, 'index'])->whereNumber('event');
    Route::post('/events/{event}/invitations', [EventInvitationController::class, 'store'])
        ->whereNumber('event')->middleware('throttle:contact-requests');
    Route::post('/events/{event}/invitations/{invitation}/response', [EventInvitationController::class, 'respond'])
        ->whereNumber(['event', 'invitation'])->middleware('throttle:event-registration');

    // Gate check-in
    Route::middleware('throttle:event-checkin')->whereNumber('event')->group(function () {
        Route::get('/events/{event}/attendees', [EventCheckInController::class, 'attendees']);
        Route::post('/events/{event}/check-ins', [EventCheckInController::class, 'store']);
        Route::post('/events/{event}/check-ins/sync', [EventCheckInController::class, 'sync']);
        Route::delete('/events/{event}/check-ins/{registration}', [EventCheckInController::class, 'destroy'])->whereNumber('registration');
    });
});

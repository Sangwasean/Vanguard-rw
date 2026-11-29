<?php

use App\Http\Controllers\ContactRequestController;
use App\Http\Controllers\ConversationController;
use Illuminate\Support\Facades\Route;

/*
 * messaging routes. Loaded inside the /api/v1 prefix group in routes/api.php.
 * Each route declares its own auth and role middleware.
 */

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/athletes/{athlete}/contact-requests', [ContactRequestController::class, 'store'])
        ->middleware('throttle:contact-requests');
    Route::get('/contact-requests', [ContactRequestController::class, 'index']);
    Route::post('/contact-requests/{contactRequest}/decision', [ContactRequestController::class, 'decide']);

    Route::get('/conversations', [ConversationController::class, 'index']);
    Route::get('/conversations/{conversation}', [ConversationController::class, 'show']);
    Route::get('/conversations/{conversation}/messages', [ConversationController::class, 'messages']);
    Route::post('/conversations/{conversation}/messages', [ConversationController::class, 'send'])
        ->middleware('throttle:messages');
    Route::post('/conversations/{conversation}/messages/{message}/trial-response', [ConversationController::class, 'respondToTrial'])
        ->scopeBindings();
    Route::post('/conversations/{conversation}/read', [ConversationController::class, 'markRead']);
    Route::post('/conversations/{conversation}/close', [ConversationController::class, 'close']);
});

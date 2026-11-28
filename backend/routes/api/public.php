<?php

use App\Http\Controllers\ContactMessageController;
use App\Http\Controllers\FeedController;
use App\Http\Controllers\PublicStatsController;
use Illuminate\Support\Facades\Route;

/*
 * public routes. Loaded inside the /api/v1 prefix group in routes/api.php.
 * Each route declares its own auth and role middleware.
 */

Route::get('/stats', PublicStatsController::class);

Route::post('/contact', [ContactMessageController::class, 'store'])
    ->middleware('throttle:contact-form');

Route::get('/feed', FeedController::class)
    ->middleware('auth:sanctum');

Route::middleware(['auth:sanctum', 'role:SUPER_ADMIN'])->group(function () {
    Route::get('/admin/contact-messages', [ContactMessageController::class, 'index']);
    Route::post('/admin/contact-messages/{contactMessage}/handled', [ContactMessageController::class, 'markHandled']);
});

<?php

use App\Http\Controllers\Admin\SpotlightAdminController;
use App\Http\Controllers\Spotlights\SpotlightController;
use Illuminate\Support\Facades\Route;

/*
 * Talent spotlight routes. Loaded inside the /api/v1 prefix group in routes/api.php.
 * The spotlight list is public: it only shows athletes whose family approved (or adults), with minors' last initial.
 */

Route::get('/spotlights', [SpotlightController::class, 'index']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me/spotlights', [SpotlightController::class, 'mine']);
    Route::post('/spotlights/{spotlight}/approve', [SpotlightController::class, 'approve'])->whereNumber('spotlight');
    Route::post('/spotlights/{spotlight}/decline', [SpotlightController::class, 'decline'])->whereNumber('spotlight');
    Route::post('/spotlights/{spotlight}/withdraw', [SpotlightController::class, 'withdraw'])->whereNumber('spotlight');
});

Route::middleware(['auth:sanctum', 'role:SUPER_ADMIN'])->prefix('admin')->group(function () {
    Route::get('/spotlights', [SpotlightAdminController::class, 'index']);
    Route::get('/spotlights/suggestions', [SpotlightAdminController::class, 'suggestions']);
    Route::post('/spotlights', [SpotlightAdminController::class, 'store']);
    Route::post('/spotlights/{spotlight}/withdraw', [SpotlightAdminController::class, 'withdraw'])->whereNumber('spotlight');
});

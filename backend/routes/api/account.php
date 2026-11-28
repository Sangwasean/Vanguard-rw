<?php

use App\Http\Controllers\Account\AccountController;
use App\Http\Controllers\Account\NotificationController;
use App\Http\Controllers\Account\NotificationPreferenceController;
use Illuminate\Support\Facades\Route;

/*
 * Account routes: notifications, notification preferences, data export and account deletion.
 * Loaded inside the /api/v1 prefix group in routes/api.php.
 */
Route::middleware('auth:sanctum')->prefix('me')->group(function () {
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);
    Route::post('/notifications/{notification}/read', [NotificationController::class, 'markRead'])->whereUuid('notification');
    Route::delete('/notifications/{notification}', [NotificationController::class, 'destroy'])->whereUuid('notification');

    Route::get('/notification-preferences', [NotificationPreferenceController::class, 'show']);
    Route::put('/notification-preferences', [NotificationPreferenceController::class, 'update']);

    Route::get('/export', [AccountController::class, 'export'])->middleware('throttle:5,60');
    Route::delete('/', [AccountController::class, 'destroy'])->middleware('throttle:5,10');
});

<?php

use App\Http\Controllers\Organizer\OrganizerProfileController;
use Illuminate\Support\Facades\Route;

/*
 * event organiser profile routes. Loaded inside the /api/v1 prefix group in routes/api.php.
 * Each route declares its own auth and role middleware.
 */

Route::get('/organizers/{organizer}', [OrganizerProfileController::class, 'show'])->whereNumber('organizer');

Route::middleware('auth:sanctum')->group(function () {
    Route::put('/me/organizer-profile', [OrganizerProfileController::class, 'update'])->middleware('throttle:scout-application');
});

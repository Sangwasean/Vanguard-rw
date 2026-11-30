<?php

use App\Http\Controllers\Search\PeopleSearchController;
use Illuminate\Support\Facades\Route;

/*
 * search routes. Loaded inside the /api/v1 prefix group in routes/api.php.
 * Each route declares its own auth and role middleware.
 */

Route::get('/search/people', PeopleSearchController::class)
    ->middleware(['auth:sanctum', 'throttle:people-search']);

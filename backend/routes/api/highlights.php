<?php

use App\Http\Controllers\Highlights\PlayerHighlightController;
use Illuminate\Support\Facades\Route;

/*
 * Video highlight routes. Loaded inside the /api/v1 prefix group in routes/api.php.
 */

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/scout/videos', [PlayerHighlightController::class, 'library']);
    Route::get('/athletes/{athlete}/highlight-matches', [PlayerHighlightController::class, 'matches']);
    Route::get('/athletes/{athlete}/highlights', [PlayerHighlightController::class, 'index']);
    Route::post('/athletes/{athlete}/highlights', [PlayerHighlightController::class, 'store'])->middleware('throttle:roster-invites');
    Route::post('/highlights/{highlight}/approve', [PlayerHighlightController::class, 'approve'])->whereNumber('highlight');
    Route::post('/highlights/{highlight}/reject', [PlayerHighlightController::class, 'reject'])->whereNumber('highlight');
    Route::delete('/highlights/{highlight}', [PlayerHighlightController::class, 'destroy'])->whereNumber('highlight');
});

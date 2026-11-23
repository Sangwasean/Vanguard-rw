<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {

    // Health Endpoint
    Route::get('/health', function () {
        return response()->json([
            'message' => 'Vanguard API-v1 up and running...'
        ]);
    });


});

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

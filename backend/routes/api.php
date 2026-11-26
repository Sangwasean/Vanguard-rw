<?php

use App\Http\Controllers\AthleteDraftController;
use App\Http\Controllers\Auth\AuthController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {

    // Health Endpoint
    Route::get('/health', function () {
        return response()->json([
            'message' => 'Vanguard API-v1 up and running...',
        ]);
    });

    Route::put('/onboarding', [AuthController::class, 'completeOnboarding'])
        ->middleware('auth:sanctum');

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/athlete-draft', [AthleteDraftController::class, 'show']);
        Route::put('/athlete-draft', [AthleteDraftController::class, 'update']);
    });

    // Auth endpoints
    Route::prefix('auth')->group(function () {
        Route::post('/register', [AuthController::class, 'register'])
            ->middleware('throttle:signup');

        Route::post('/verify-email', [AuthController::class, 'verifyEmail'])
            ->middleware('throttle:email-verification');

        Route::post('/resend-verification-link', [AuthController::class, 'resendVerificationLink'])
            ->middleware('throttle:email-verification-resend');

        Route::post('/login', [AuthController::class, 'login'])
            ->middleware('throttle:login');

        Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])
            ->middleware('throttle:password-forgot');

        Route::post('/reset-password', [AuthController::class, 'resetPassword'])
            ->middleware('throttle:password-reset');

        Route::middleware('auth:sanctum')->group(function () {
            Route::post('/logout', [AuthController::class, 'logout']);
            Route::post('/logout-all', [AuthController::class, 'logoutAll']);

            Route::put('/change-password', [AuthController::class, 'changePassword'])
                ->middleware('throttle:password-change');
        });
    });

});

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

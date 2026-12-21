<?php

use App\Http\Controllers\AthleteDraftController;
use App\Http\Controllers\AthleteHubController;
use App\Http\Controllers\AthleteProfileController;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\DiscoverAthletesController;
use App\Http\Controllers\MilestoneController;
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
    Route::post('/onboarding/athlete-profile', [AuthController::class, 'completeAthleteOnboarding'])
        ->middleware('auth:sanctum');

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);

        Route::get('/athlete-draft', [AthleteDraftController::class, 'show']);
        Route::put('/athlete-draft', [AthleteDraftController::class, 'update']);

        Route::get('/me/athletes', [AthleteProfileController::class, 'mine']);
        Route::post('/athletes', [AthleteProfileController::class, 'store']);
        Route::get('/athletes/{athlete}', [AthleteProfileController::class, 'show']);
        Route::put('/athletes/{athlete}', [AthleteProfileController::class, 'update']);
        Route::delete('/athletes/{athlete}', [AthleteProfileController::class, 'destroy']);
        Route::get('/athletes/{athlete}/hub', AthleteHubController::class);
        Route::post('/athletes/{athlete}/milestones', [MilestoneController::class, 'store'])->middleware('throttle:contact-requests');
        Route::get('/milestone-mentions', [MilestoneController::class, 'mentions'])->middleware('throttle:people-search');
        Route::get('/feed/milestones/{milestone}', [MilestoneController::class, 'show'])->whereNumber('milestone');
        Route::put('/feed/milestones/{milestone}/like', [MilestoneController::class, 'like'])->whereNumber('milestone')->middleware('throttle:messages');
        Route::get('/feed/milestones/{milestone}/comments', [MilestoneController::class, 'comments'])->whereNumber('milestone');
        Route::post('/feed/milestones/{milestone}/comments', [MilestoneController::class, 'commentOn'])->whereNumber('milestone')->middleware('throttle:messages');

        Route::get('/discover/athletes', DiscoverAthletesController::class)
            ->middleware(['role:SCOUT,COACH,ORG_ADMIN,REGISTRAR,SUPER_ADMIN', 'throttle:discover']);
    });
    Route::get('/feed/milestones/{milestone}/media/{media}', [MilestoneController::class, 'media'])
        ->whereNumber('milestone')->whereIn('media', ['cover', 'video'])->middleware('signed')->name('milestone.media');

    // Feature route files
    foreach (['scouts', 'events', 'messaging', 'organizations', 'verifications', 'admin', 'public', 'account', 'registrars', 'rankings', 'coaches', 'organizers', 'search', 'spotlights', 'competitions', 'highlights'] as $featureRoutes) {
        require __DIR__."/api/{$featureRoutes}.php";
    }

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

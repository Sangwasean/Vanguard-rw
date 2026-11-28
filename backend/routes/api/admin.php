<?php

use App\Http\Controllers\Admin\AdminOverviewController;
use App\Http\Controllers\Admin\OrganizationAdminController;
use Illuminate\Support\Facades\Route;

/*
 * admin routes. Loaded inside the /api/v1 prefix group in routes/api.php.
 * Each route declares its own auth and role middleware.
 */

Route::middleware(['auth:sanctum', 'role:SUPER_ADMIN'])->prefix('admin')->group(function () {
    Route::get('/overview', AdminOverviewController::class);
    Route::get('/organizations', [OrganizationAdminController::class, 'index']);
    Route::put('/organizations/{organization}/verification', [OrganizationAdminController::class, 'verify']);
});

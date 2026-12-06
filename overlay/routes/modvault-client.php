<?php

use Illuminate\Support\Facades\Route;
use Pterodactyl\Http\Controllers\Api\Client\Servers\ModVaultController;

Route::prefix('/modvault')->group(function () {
    Route::get('/environment', [ModVaultController::class, 'environment']);
    Route::get('/search', [ModVaultController::class, 'search']);
    Route::get('/projects/{provider}/{projectId}/versions', [ModVaultController::class, 'versions'])
        ->whereIn('provider', ['modrinth', 'hangar', 'spiget'])
        ->where('projectId', '.*');
    Route::get('/projects/{provider}/{projectId}', [ModVaultController::class, 'project'])
        ->whereIn('provider', ['modrinth', 'hangar', 'spiget'])
        ->where('projectId', '.*');
    Route::post('/resolve-dependencies', [ModVaultController::class, 'resolveDependencies']);
    Route::post('/install', [ModVaultController::class, 'install']);

    Route::get('/installed', [ModVaultController::class, 'installed']);
    Route::post('/installed/scan', [ModVaultController::class, 'scan']);
    Route::post('/installed/check-updates', [ModVaultController::class, 'checkUpdates']);
    Route::post('/installed/{addon}/update', [ModVaultController::class, 'updateAddon']);
    Route::post('/installed/{addon}/toggle', [ModVaultController::class, 'toggle']);
    Route::delete('/installed/{addon}', [ModVaultController::class, 'destroy']);

    Route::post('/modpacks/install', [ModVaultController::class, 'installModpack']);
    Route::get('/modpacks/jobs/{jobId}', [ModVaultController::class, 'modpackJobStatus']);
});

<?php

use Illuminate\Support\Facades\Route;
use Pterodactyl\Http\Controllers\Admin\ModVaultController;

Route::prefix('/modvault')->group(function () {
    Route::get('/', [ModVaultController::class, 'index'])->name('admin.modvault');
    Route::post('/', [ModVaultController::class, 'update'])->name('admin.modvault.update');
    Route::post('/cache', [ModVaultController::class, 'clearCache'])->name('admin.modvault.cache');
});

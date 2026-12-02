<?php

namespace Pterodactyl\Http\Controllers\Admin;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\View\View;
use Pterodactyl\Http\Controllers\Controller;
use Pterodactyl\Models\Egg;
use Pterodactyl\Models\ModVault\Setting;

class ModVaultController extends Controller
{
    public function index(): View
    {
        return view('admin.modvault.index', [
            'providers' => Setting::getValue('providers', [
                'modrinth' => ['enabled' => true],
                'hangar' => ['enabled' => true],
                'spiget' => ['enabled' => true],
            ]),
            'eggOverrides' => Setting::getValue('egg_loader_overrides', []),
            'eggs' => Egg::query()->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'providers' => 'array',
            'egg_overrides' => 'array',
        ]);

        $providers = [];
        foreach (['modrinth', 'hangar', 'spiget'] as $key) {
            $providers[$key] = [
                'enabled' => ($validated['providers'][$key] ?? '0') === '1',
            ];
        }

        Setting::setValue('providers', $providers);
        Setting::setValue('egg_loader_overrides', array_filter($validated['egg_overrides'] ?? []));

        return redirect()->route('admin.modvault')->with('success', 'ModVault settings updated.');
    }

    public function clearCache(): RedirectResponse
    {
        Cache::flush();

        return redirect()->route('admin.modvault')->with('success', 'ModVault API cache cleared.');
    }
}

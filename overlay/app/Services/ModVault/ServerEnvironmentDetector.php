<?php

namespace Pterodactyl\Services\ModVault;

use Pterodactyl\Models\ModVault\Setting;
use Pterodactyl\Models\Server;

/**
 * Infers the Minecraft loader, game version, and target directory from a Pterodactyl Server.
 */
class ServerEnvironmentDetector
{
    public function detect(Server $server): array
    {
        $server->loadMissing(['egg', 'variables']);

        $egg = $server->egg;
        $eggId = (string) ($egg?->id ?? '');
        $eggName = strtolower((string) ($egg?->name ?? ''));
        $startup = strtolower((string) ($server->startup ?? ''));
        $image = strtolower((string) ($server->image ?? ''));

        $variables = [];
        foreach ($server->variables as $var) {
            $variables[strtoupper($var->env_variable)] = $var->server_value ?? $var->default_value;
        }

        $eggOverrides = Setting::getValue('egg_loader_overrides', []);
        $loader = $eggOverrides[$eggId] ?? $this->inferLoader($eggName, $startup, $image, $variables);
        $mcVersion = $this->inferMcVersion($variables);
        $targetDir = $this->targetDirectoryForLoader($loader);

        return [
            'loader' => $loader,
            'mc_version' => $mcVersion,
            'target_directory' => $targetDir,
            'addon_type' => $targetDir === '/mods' ? 'mod' : 'plugin',
            'egg_name' => $egg?->name ?? 'Unknown',
            'auto_detected' => true,
        ];
    }

    public function targetDirectoryForLoader(?string $loader): string
    {
        $modLoaders = config('modvault.loaders.mods', ['fabric', 'forge', 'neoforge', 'quilt']);

        if ($loader && in_array(strtolower($loader), $modLoaders, true)) {
            return '/mods';
        }

        return '/plugins';
    }

    private function inferLoader(string $eggName, string $startup, string $image, array $variables): string
    {
        $haystack = implode(' ', [
            $eggName,
            $startup,
            $image,
            strtolower((string) ($variables['SERVER_JARFILE'] ?? '')),
            strtolower((string) ($variables['MODLOADER'] ?? '')),
        ]);

        $patterns = [
            'neoforge' => ['neoforge'],
            'fabric' => ['fabric'],
            'quilt' => ['quilt'],
            'forge' => ['forge'],
            'purpur' => ['purpur'],
            'folia' => ['folia'],
            'velocity' => ['velocity'],
            'waterfall' => ['waterfall'],
            'bungeecord' => ['bungee', 'bungeecord'],
            'paper' => ['paper', 'papermc'],
            'spigot' => ['spigot', 'bukkit', 'craftbukkit'],
        ];

        foreach ($patterns as $loader => $needles) {
            foreach ($needles as $needle) {
                if (str_contains($haystack, $needle)) {
                    return $loader;
                }
            }
        }

        return 'paper';
    }

    private function inferMcVersion(array $variables): ?string
    {
        $candidates = [
            $variables['MINECRAFT_VERSION'] ?? null,
            $variables['MC_VERSION'] ?? null,
            $variables['VANILLA_VERSION'] ?? null,
            $variables['PAPER_VERSION'] ?? null,
            $variables['VERSION'] ?? null,
        ];

        foreach ($candidates as $candidate) {
            if (!is_string($candidate) || trim($candidate) === '' || strtolower($candidate) === 'latest') {
                continue;
            }
            if (preg_match('/\b(1\.\d+(?:\.\d+)?)\b/', $candidate, $m)) {
                return $m[1];
            }
        }

        return null;
    }
}

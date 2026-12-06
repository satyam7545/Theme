<?php

return [
    'user_agent' => env('MODVAULT_USER_AGENT', 'ModVault-Pterodactyl/1.0.0 (admin@example.com)'),

    'cache_ttl_seconds' => (int) env('MODVAULT_CACHE_TTL', 300),

    'max_modpack_size_mb' => (int) env('MODVAULT_MAX_MODPACK_MB', 250),

    'max_addon_size_mb' => (int) env('MODVAULT_MAX_ADDON_MB', 150),

    'allowed_download_hosts' => [
        'cdn.modrinth.com',
        'hangar.papermc.io',
        'hangarcdn.papermc.io',
        'api.spiget.org',
        'www.spigotmc.org',
        'spigotmc.org',
        'github.com',
        'objects.githubusercontent.com',
        'release-assets.githubusercontent.com',
        'mediafilez.forgecdn.net',
        'edge.forgecdn.net',
    ],

    'providers' => [
        'modrinth' => [
            'enabled' => true,
            'base_url' => 'https://api.modrinth.com/v2',
        ],
        'hangar' => [
            'enabled' => true,
            'base_url' => 'https://hangar.papermc.io/api/v1',
        ],
        'spiget' => [
            'enabled' => true,
            'base_url' => 'https://api.spiget.org/v2',
        ],
    ],

    'loaders' => [
        'plugins' => ['paper', 'purpur', 'spigot', 'bukkit', 'folia', 'velocity', 'bungeecord', 'waterfall'],
        'mods' => ['fabric', 'forge', 'neoforge', 'quilt'],
    ],
];

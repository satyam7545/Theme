<?php

namespace Pterodactyl\Services\ModVault;

use Pterodactyl\Models\ModVault\InstalledAddon;
use Pterodactyl\Models\Server;
use Pterodactyl\Services\ModVault\Providers\ModrinthProvider;

/**
 * Scans /plugins or /mods on Wings and matches untracked JARs against Modrinth hashes.
 */
class InstalledScannerService
{
    public function __construct(
        private WingsFileBridge $wings,
        private ModrinthProvider $modrinth
    ) {
    }

    /**
     * @return array{adopted: int, pruned: int}
     */
    public function scan(Server $server, string $directory, ?int $userId = null): array
    {
        $cleanDir = '/' . trim($directory, '/');
        $entries = $this->wings->listDirectory($server, $cleanDir);

        $diskFiles = [];
        foreach ($entries as $entry) {
            $name = $entry['name'] ?? '';
            $isFile = ($entry['file'] ?? true) === true;
            if (!$isFile) {
                continue;
            }
            if (!preg_match('/\.(jar|jar\.disabled)$/i', $name)) {
                continue;
            }
            $diskFiles["{$cleanDir}/{$name}"] = $entry;
        }

        $tracked = InstalledAddon::query()
            ->where('server_id', $server->id)
            ->where('file_path', 'like', "{$cleanDir}/%")
            ->get();

        $trackedByPath = $tracked->keyBy('file_path');
        $pruned = 0;

        foreach ($tracked as $record) {
            if (!isset($diskFiles[$record->file_path])) {
                $record->delete();
                $pruned++;
            }
        }

        $untrackedPaths = array_values(array_diff(array_keys($diskFiles), $trackedByPath->keys()->all()));
        if (empty($untrackedPaths)) {
            return ['adopted' => 0, 'pruned' => $pruned];
        }

        $hashesByPath = [];
        foreach ($untrackedPaths as $path) {
            try {
                $bytes = $this->wings->getBytes($server, $path);
                $hashesByPath[$path] = [
                    'sha1' => sha1($bytes),
                    'sha512' => hash('sha512', $bytes),
                ];
            } catch (\Throwable) {
                continue;
            }
        }

        $sha1List = array_values(array_map(fn ($h) => $h['sha1'], $hashesByPath));
        $matched = $this->modrinth->resolveManyByHash($sha1List, 'sha1');
        $adopted = 0;

        foreach ($hashesByPath as $path => $hashes) {
            $enabled = !str_ends_with(strtolower($path), '.disabled');
            $version = $matched[$hashes['sha1']] ?? null;

            if ($version) {
                $project = $this->modrinth->getProject($version['project_id']);
                InstalledAddon::query()->create([
                    'server_id' => $server->id,
                    'provider' => 'modrinth',
                    'external_id' => $project['external_id'],
                    'external_version_id' => $version['version_id'],
                    'addon_type' => $cleanDir === '/mods' ? 'mod' : 'plugin',
                    'name' => $project['name'],
                    'slug' => $project['slug'],
                    'author' => $project['author'],
                    'icon_url' => $project['icon_url'],
                    'version_number' => $version['version_number'],
                    'file_path' => $path,
                    'file_hash_sha1' => $hashes['sha1'],
                    'file_hash_sha512' => $hashes['sha512'],
                    'enabled' => $enabled,
                    'source_url' => $project['source_url'],
                    'installed_by' => $userId,
                ]);
            } else {
                $baseName = preg_replace('/\.(jar\.disabled|jar)$/i', '', basename($path));
                InstalledAddon::query()->create([
                    'server_id' => $server->id,
                    'provider' => 'manual',
                    'external_id' => null,
                    'external_version_id' => null,
                    'addon_type' => $cleanDir === '/mods' ? 'mod' : 'plugin',
                    'name' => $baseName,
                    'slug' => null,
                    'author' => 'Manual upload',
                    'icon_url' => null,
                    'version_number' => 'unknown',
                    'file_path' => $path,
                    'file_hash_sha1' => $hashes['sha1'],
                    'file_hash_sha512' => $hashes['sha512'],
                    'enabled' => $enabled,
                    'source_url' => null,
                    'installed_by' => $userId,
                ]);
            }

            $adopted++;
        }

        return ['adopted' => $adopted, 'pruned' => $pruned];
    }
}

<?php

namespace Pterodactyl\Services\ModVault;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Pterodactyl\Models\ModVault\InstalledAddon;
use Pterodactyl\Models\Server;
use Pterodactyl\Services\ModVault\Providers\ModrinthProvider;
use RuntimeException;
use ZipArchive;

/**
 * Installs Modrinth (.mrpack) and CurseForge (.zip) modpacks with optional Clean Install backup.
 */
class ModpackInstallerService
{
    public function __construct(
        private WingsFileBridge $wings,
        private ModrinthProvider $modrinth
    ) {
    }

    public function installFromArchive(
        Server $server,
        string $archivePath,
        bool $cleanInstall,
        string $jobId,
        ?int $userId = null
    ): void {
        $zip = new ZipArchive();
        if ($zip->open($archivePath) !== true) {
            $this->updateProgress($jobId, 'failed', 0, 'Unable to open modpack archive.');
            throw new RuntimeException('Unable to open modpack archive.');
        }

        try {
            $mrIndex = $zip->getFromName('modrinth.index.json');
            $cfManifest = $zip->getFromName('manifest.json');

            if ($mrIndex !== false) {
                $this->installMrpack($server, $zip, json_decode($mrIndex, true, 512, JSON_THROW_ON_ERROR), $cleanInstall, $jobId, $userId);
            } elseif ($cfManifest !== false) {
                $this->installCurseForge($server, $zip, json_decode($cfManifest, true, 512, JSON_THROW_ON_ERROR), $cleanInstall, $jobId, $userId);
            } else {
                throw new RuntimeException('Archive does not contain modrinth.index.json or manifest.json.');
            }
        } finally {
            $zip->close();
        }
    }

    public function updateProgress(string $jobId, string $status, int $percent, string $message, array $warnings = []): void
    {
        Cache::put("modvault:modpack_job:{$jobId}", [
            'job_id' => $jobId,
            'status' => $status, // queued | running | completed | failed
            'percent' => min(max($percent, 0), 100),
            'message' => $message,
            'warnings' => $warnings,
            'updated_at' => now()->toIso8601String(),
        ], 3600);
    }

    private function installMrpack(
        Server $server,
        ZipArchive $zip,
        array $index,
        bool $cleanInstall,
        string $jobId,
        ?int $userId
    ): void {
        $packName = $index['name'] ?? 'Modpack';
        $packId = $index['versionId'] ?? $packName;
        $files = $index['files'] ?? [];
        $warnings = [];

        if ($cleanInstall) {
            $this->updateProgress($jobId, 'running', 5, 'Backing up existing /mods directory before clean install...');
            $this->backupDirectory($server, '/mods');
        }

        $total = max(count($files), 1);
        foreach ($files as $idx => $entry) {
            $env = $entry['env']['server'] ?? 'required';
            if ($env === 'unsupported') {
                continue;
            }

            $relPath = '/' . ltrim((string) ($entry['path'] ?? ''), '/');
            $downloads = $entry['downloads'] ?? [];
            $url = $downloads[0] ?? null;

            if (!$url || str_contains($relPath, '..')) {
                $warnings[] = "Skipped invalid modpack entry: {$relPath}";
                continue;
            }

            $pct = 10 + (int) round((($idx + 1) / $total) * 70);
            $this->updateProgress($jobId, 'running', $pct, 'Downloading ' . basename($relPath), $warnings);

            $result = $this->wings->downloadAndPut(
                $server,
                $url,
                dirname($relPath),
                basename($relPath),
                $entry['hashes']['sha1'] ?? null,
                $entry['hashes']['sha512'] ?? null
            );

            if (str_starts_with($relPath, '/mods/') || str_starts_with($relPath, '/plugins/')) {
                InstalledAddon::query()->updateOrCreate(
                    ['server_id' => $server->id, 'file_path' => $result['file_path']],
                    [
                        'provider' => 'modrinth',
                        'addon_type' => str_starts_with($relPath, '/mods/') ? 'mod' : 'plugin',
                        'name' => pathinfo($relPath, PATHINFO_FILENAME),
                        'version_number' => $index['versionId'] ?? 'modpack',
                        'file_hash_sha1' => $result['sha1'],
                        'file_hash_sha512' => $result['sha512'],
                        'enabled' => true,
                        'modpack_id' => (string) $packId,
                        'installed_by' => $userId,
                    ]
                );
            }
        }

        $this->extractOverrides($server, $zip, ['overrides/', 'server-overrides/'], $jobId, $warnings);
        $this->updateProgress($jobId, 'completed', 100, "{$packName} installed.", $warnings);
    }

    private function installCurseForge(
        Server $server,
        ZipArchive $zip,
        array $manifest,
        bool $cleanInstall,
        string $jobId,
        ?int $userId
    ): void {
        $packName = $manifest['name'] ?? 'CurseForge Modpack';
        $warnings = [];

        if ($cleanInstall) {
            $this->updateProgress($jobId, 'running', 5, 'Backing up existing /mods directory before clean install...');
            $this->backupDirectory($server, '/mods');
        }

        $overridesFolder = trim((string) ($manifest['overrides'] ?? 'overrides'), '/') . '/';
        $this->extractOverrides($server, $zip, [$overridesFolder], $jobId, $warnings);

        $cfFiles = $manifest['files'] ?? [];
        if (!empty($cfFiles)) {
            $warnings[] = count($cfFiles) . ' CurseForge mod references require a CurseForge API key in Admin settings or manual upload into /mods.';
        }

        $this->updateProgress($jobId, 'completed', 100, "{$packName} overrides extracted.", $warnings);
    }

    private function extractOverrides(Server $server, ZipArchive $zip, array $prefixes, string $jobId, array &$warnings): void
    {
        $this->updateProgress($jobId, 'running', 85, 'Extracting configuration overrides...', $warnings);

        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = $zip->getNameIndex($i);
            if (!$name || str_ends_with($name, '/')) {
                continue;
            }

            foreach ($prefixes as $prefix) {
                if (str_starts_with($name, $prefix)) {
                    $rel = '/' . ltrim(substr($name, strlen($prefix)), '/');
                    if (str_contains($rel, '..')) {
                        continue;
                    }
                    $bytes = $zip->getFromIndex($i);
                    if ($bytes !== false) {
                        $this->wings->putBytes($server, $rel, $bytes);
                    }
                    break;
                }
            }
        }
    }

    private function backupDirectory(Server $server, string $directory): void
    {
        $entries = $this->wings->listDirectory($server, $directory);
        if (empty($entries)) {
            return;
        }

        $backupDir = '/modvault-backup-' . date('Ymd-His');
        $this->wings->ensureDirectory($server, $backupDir);

        foreach ($entries as $entry) {
            $name = $entry['name'] ?? null;
            if (!$name) {
                continue;
            }
            try {
                $bytes = $this->wings->getBytes($server, "{$directory}/{$name}");
                $this->wings->putBytes($server, "{$backupDir}/{$name}", $bytes);
                $this->wings->deleteFile($server, "{$directory}/{$name}");
            } catch (\Throwable) {
                // Skip unreadable entries.
            }
        }
    }

    public function downloadArchiveToTemp(string $url): string
    {
        $maxBytes = ((int) config('modvault.max_modpack_size_mb', 250)) * 1024 * 1024;
        $response = Http::timeout(180)
            ->withHeaders(['User-Agent' => config('modvault.user_agent', 'ModVault-Pterodactyl/1.0.0')])
            ->get($url);

        if ($response->failed()) {
            throw new RuntimeException("Failed to download modpack archive (HTTP {$response->status()}).");
        }

        $body = $response->body();
        if (strlen($body) > $maxBytes) {
            throw new RuntimeException('Modpack archive exceeds the configured size limit.');
        }

        $tmp = tempnam(sys_get_temp_dir(), 'modvault_pack_');
        file_put_contents($tmp, $body);

        return $tmp;
    }
}

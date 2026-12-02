<?php

namespace Pterodactyl\Services\ModVault;

use Illuminate\Support\Facades\Http;
use Pterodactyl\Models\Server;
use Pterodactyl\Repositories\Wings\DaemonFileRepository;
use RuntimeException;

/**
 * Safe bridge between ModVault and Pterodactyl's Wings DaemonFileRepository.
 */
class WingsFileBridge
{
    public function __construct(private DaemonFileRepository $fileRepository)
    {
    }

    /**
     * Download a remote file, verify its hash if provided, and write it to the target server directory.
     *
     * @return array{file_path: string, sha1: string, sha512: string, size: int}
     */
    public function downloadAndPut(
        Server $server,
        string $url,
        string $directory,
        string $filename,
        ?string $expectedSha1 = null,
        ?string $expectedSha512 = null
    ): array {
        $this->assertSafeUrl($url);
        $safeFilename = $this->sanitizeFilename($filename);
        $cleanDir = '/' . trim($directory, '/');
        $targetPath = "{$cleanDir}/{$safeFilename}";

        $response = Http::timeout(120)
            ->withHeaders(['User-Agent' => config('modvault.user_agent', 'ModVault-Pterodactyl/1.0.0')])
            ->get($url);

        if ($response->failed()) {
            throw new RuntimeException("Failed to download {$safeFilename} (HTTP {$response->status()}).");
        }

        $bytes = $response->body();
        $sha1 = sha1($bytes);
        $sha512 = hash('sha512', $bytes);

        if ($expectedSha1 && !hash_equals(strtolower($expectedSha1), $sha1)) {
            throw new RuntimeException("SHA-1 checksum mismatch for {$safeFilename}. Aborting write.");
        }
        if ($expectedSha512 && !hash_equals(strtolower($expectedSha512), $sha512)) {
            throw new RuntimeException("SHA-512 checksum mismatch for {$safeFilename}. Aborting write.");
        }

        $this->putBytes($server, $targetPath, $bytes);

        return [
            'file_path' => $targetPath,
            'sha1' => $sha1,
            'sha512' => $sha512,
            'size' => strlen($bytes),
        ];
    }

    public function putBytes(Server $server, string $targetPath, string $bytes): void
    {
        $this->ensureDirectory($server, dirname($targetPath));
        $this->fileRepository->setServer($server)->putContent($targetPath, $bytes);
    }

    public function getBytes(Server $server, string $filePath): string
    {
        return $this->fileRepository->setServer($server)->getContent($filePath);
    }

    public function listDirectory(Server $server, string $directory): array
    {
        try {
            return $this->fileRepository->setServer($server)->getDirectory($directory);
        } catch (\Throwable) {
            return [];
        }
    }

    public function renameFile(Server $server, string $fromPath, string $toPath): void
    {
        $dir = dirname($fromPath);
        $this->fileRepository->setServer($server)->renameFiles($dir === '.' ? '/' : $dir, [
            [
                'from' => basename($fromPath),
                'to' => basename($toPath),
            ],
        ]);
    }

    public function deleteFile(Server $server, string $filePath): void
    {
        $dir = dirname($filePath);
        $this->fileRepository->setServer($server)->deleteFiles($dir === '.' ? '/' : $dir, [
            basename($filePath),
        ]);
    }

    public function ensureDirectory(Server $server, string $directory): void
    {
        $clean = '/' . trim($directory, '/');
        if ($clean === '/') {
            return;
        }

        $parent = dirname($clean);
        $name = basename($clean);

        try {
            $this->fileRepository->setServer($server)->createDirectory($name, $parent === '.' ? '/' : $parent);
        } catch (\Throwable) {
            // Directory already exists on Wings.
        }
    }

    public function sanitizeFilename(string $filename): string
    {
        $base = basename(str_replace('\\', '/', $filename));
        $clean = preg_replace('/[^A-Za-z0-9._-]+/', '-', $base) ?: 'addon.jar';

        if (!preg_match('/\.(jar|zip|jar\.disabled)$/i', $clean)) {
            $clean .= '.jar';
        }

        return $clean;
    }

    private function assertSafeUrl(string $url): void
    {
        $parsed = parse_url($url);
        if (!$parsed || ($parsed['scheme'] ?? '') !== 'https') {
            throw new RuntimeException('Refused non-HTTPS download URL.');
        }
    }
}

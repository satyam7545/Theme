<?php

namespace Pterodactyl\Services\ModVault;

use Illuminate\Http\Client\Response;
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
        $safeFilename = $this->sanitizeFilename($filename);
        $cleanDir = '/' . trim($directory, '/');
        $targetPath = "{$cleanDir}/{$safeFilename}";
        $maxBytes = ((int) config('modvault.max_addon_size_mb', 150)) * 1024 * 1024;

        $response = $this->safeGet($url, 120);
        if ($response->failed()) {
            throw new RuntimeException("Failed to download {$safeFilename} (HTTP {$response->status()}).");
        }

        $bytes = $response->body();
        if (strlen($bytes) > $maxBytes) {
            throw new RuntimeException("Downloaded file {$safeFilename} exceeds the configured size limit.");
        }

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

    public function safeGet(string $url, int $timeoutSeconds = 120): Response
    {
        $current = $url;
        for ($hop = 0; $hop < 4; $hop++) {
            $this->assertSafeUrl($current);
            $response = Http::timeout($timeoutSeconds)
                ->withOptions(['allow_redirects' => false])
                ->withHeaders(['User-Agent' => config('modvault.user_agent', 'ModVault-Pterodactyl/1.0.0')])
                ->get($current);

            if ($response->status() >= 300 && $response->status() < 400) {
                $location = $response->header('Location');
                if (!$location) {
                    throw new RuntimeException('Redirect response missing Location header.');
                }
                $current = $location;
                continue;
            }

            return $response;
        }

        throw new RuntimeException('Exceeded maximum safe redirect hops.');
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
        $clean = trim(str_replace('\\', '/', $directory), '/');
        if ($clean === '' || $clean === '.') {
            return;
        }

        $segments = array_values(array_filter(explode('/', $clean), fn (string $s) => $s !== '' && $s !== '.' && $s !== '..'));
        $current = '';

        foreach ($segments as $segment) {
            $parent = $current === '' ? '/' : $current;
            try {
                $this->fileRepository->setServer($server)->createDirectory($segment, $parent);
            } catch (\Throwable) {
                // Directory already exists on Wings.
            }
            $current = $parent === '/' ? "/{$segment}" : "{$parent}/{$segment}";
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

    public function assertSafeUrl(string $url): void
    {
        $parsed = parse_url($url);
        if (!$parsed || strtolower((string) ($parsed['scheme'] ?? '')) !== 'https') {
            throw new RuntimeException('Refused non-HTTPS download URL.');
        }

        if (isset($parsed['user']) || isset($parsed['pass'])) {
            throw new RuntimeException('Refused download URL containing embedded credentials.');
        }

        $host = strtolower((string) ($parsed['host'] ?? ''));
        if ($host === '' || $host === 'localhost') {
            throw new RuntimeException('Refused invalid or local download host.');
        }

        $allowedHosts = config('modvault.allowed_download_hosts', []);
        if (!empty($allowedHosts) && !in_array($host, $allowedHosts, true)) {
            throw new RuntimeException("Refused untrusted download host: {$host}.");
        }

        if (filter_var($host, FILTER_VALIDATE_IP)) {
            if (!filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                throw new RuntimeException('Refused private or reserved IP download target.');
            }
            return;
        }

        $ips = @gethostbynamel($host);
        if ($ips === false || empty($ips)) {
            throw new RuntimeException("Unable to resolve download host: {$host}.");
        }

        foreach ($ips as $ip) {
            if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                throw new RuntimeException('Refused download host resolving to private or reserved IP.');
            }
        }
    }
}

<?php

namespace Pterodactyl\Services\ModVault\Providers;

/**
 * PaperMC Hangar v1 API provider for Paper, Velocity, and Waterfall plugins.
 */
class HangarProvider extends AbstractHttpProvider
{
    public function key(): string
    {
        return 'hangar';
    }

    private function baseUrl(): string
    {
        return rtrim(config('modvault.providers.hangar.base_url', 'https://hangar.papermc.io/api/v1'), '/');
    }

    public function search(
        string $query,
        ?string $loader = null,
        ?string $mcVersion = null,
        ?string $category = null,
        string $sort = 'downloads',
        int $page = 1,
        int $pageSize = 20,
        ?string $projectType = null
    ): array {
        $sortMap = [
            'downloads' => '-downloads',
            'updated' => '-updated',
            'newest' => '-newest',
            'relevance' => '-stars',
        ];

        $platformMap = [
            'paper' => 'PAPER',
            'purpur' => 'PAPER',
            'spigot' => 'PAPER',
            'folia' => 'PAPER',
            'velocity' => 'VELOCITY',
            'waterfall' => 'WATERFALL',
            'bungeecord' => 'WATERFALL',
        ];

        $params = [
            'limit' => min(max($pageSize, 1), 25),
            'offset' => max($page - 1, 0) * $pageSize,
            'sort' => $sortMap[$sort] ?? '-downloads',
        ];

        if ($query !== '') {
            $params['q'] = $query;
        }
        if ($loader && isset($platformMap[strtolower($loader)])) {
            $params['platform'] = $platformMap[strtolower($loader)];
        }
        if ($mcVersion) {
            $params['version'] = $mcVersion;
        }
        if ($category) {
            $params['category'] = $category;
        }

        $cacheKey = 'search:' . md5(json_encode($params));
        $data = $this->cached($cacheKey, function () use ($params) {
            $response = $this->client()->get("{$this->baseUrl()}/projects", $params);

            return $this->assertOk($response, 'searching Hangar');
        }, 120);

        $items = array_map(function (array $proj) {
            $slug = $proj['namespace']['slug'] ?? $proj['name'];
            $owner = $proj['namespace']['owner'] ?? 'Unknown';

            return [
                'provider' => 'hangar',
                'external_id' => "{$owner}/{$slug}",
                'slug' => $slug,
                'name' => $proj['name'],
                'summary' => $proj['description'] ?? '',
                'author' => $owner,
                'icon_url' => $proj['avatarUrl'] ?? null,
                'downloads' => (int) ($proj['stats']['downloads'] ?? 0),
                'addon_type' => 'plugin',
                'categories' => [$proj['category'] ?? 'misc'],
                'source_url' => "https://hangar.papermc.io/{$owner}/{$slug}",
                'updated_at' => $proj['lastUpdated'] ?? null,
            ];
        }, $data['result'] ?? []);

        return [
            'items' => $items,
            'total' => (int) ($data['pagination']['count'] ?? count($items)),
            'page' => $page,
            'page_size' => $pageSize,
        ];
    }

    public function getProject(string $projectId): array
    {
        $data = $this->cached("project:{$projectId}", function () use ($projectId) {
            $response = $this->client()->get("{$this->baseUrl()}/projects/{$projectId}");

            return $this->assertOk($response, "loading Hangar project {$projectId}");
        });

        $owner = $data['namespace']['owner'] ?? 'Unknown';
        $slug = $data['namespace']['slug'] ?? $data['name'];

        return [
            'provider' => 'hangar',
            'external_id' => "{$owner}/{$slug}",
            'slug' => $slug,
            'name' => $data['name'],
            'summary' => $data['description'] ?? '',
            'body' => $data['mainPageContent'] ?? '',
            'author' => $owner,
            'icon_url' => $data['avatarUrl'] ?? null,
            'downloads' => (int) ($data['stats']['downloads'] ?? 0),
            'addon_type' => 'plugin',
            'categories' => [$data['category'] ?? 'misc'],
            'loaders' => ['paper', 'velocity', 'waterfall'],
            'game_versions' => [],
            'source_url' => "https://hangar.papermc.io/{$owner}/{$slug}",
        ];
    }

    public function getVersions(string $projectId, ?string $loader = null, ?string $mcVersion = null): array
    {
        $params = ['limit' => 25, 'offset' => 0];
        if ($loader && in_array(strtolower($loader), ['paper', 'purpur', 'folia'], true)) {
            $params['platform'] = 'PAPER';
        } elseif ($loader && strtolower($loader) === 'velocity') {
            $params['platform'] = 'VELOCITY';
        }

        $cacheKey = "versions:{$projectId}:" . md5(json_encode($params));
        $data = $this->cached($cacheKey, function () use ($projectId, $params) {
            $response = $this->client()->get("{$this->baseUrl()}/projects/{$projectId}/versions", $params);

            return $this->assertOk($response, "loading Hangar versions for {$projectId}");
        }, 120);

        $versions = [];
        foreach (($data['result'] ?? []) as $version) {
            $normalized = $this->normalizeVersion($version, $projectId);
            if ($mcVersion && !empty($normalized['game_versions']) && !in_array($mcVersion, $normalized['game_versions'], true)) {
                continue;
            }
            $versions[] = $normalized;
        }

        return $versions;
    }

    public function getVersion(string $versionId, ?string $projectId = null): array
    {
        if (!$projectId) {
            throw new \InvalidArgumentException('Hangar getVersion requires a projectId.');
        }

        $data = $this->cached("version:{$projectId}:{$versionId}", function () use ($projectId, $versionId) {
            $response = $this->client()->get("{$this->baseUrl()}/projects/{$projectId}/versions/{$versionId}");

            return $this->assertOk($response, "loading Hangar version {$versionId}");
        });

        return $this->normalizeVersion($data, $projectId);
    }

    public function resolveByHash(string $sha1, string $sha512): ?array
    {
        return null;
    }

    private function normalizeVersion(array $version, string $projectId): array
    {
        $downloads = $version['downloads'] ?? [];
        $platformKey = array_key_first($downloads) ?? 'PAPER';
        $platformDownload = $downloads[$platformKey] ?? null;

        $gameVersions = [];
        foreach (($version['platformDependencies'] ?? []) as $vals) {
            $gameVersions = array_merge($gameVersions, $vals);
        }

        $deps = [];
        foreach (($version['pluginDependencies'][$platformKey] ?? []) as $dep) {
            if (!empty($dep['name'])) {
                $deps[] = [
                    'provider' => 'hangar',
                    'project_id' => $dep['name'],
                    'version_id' => null,
                    'dependency_type' => ($dep['required'] ?? true) ? 'required' : 'optional',
                ];
            }
        }

        $fileInfo = $platformDownload['fileInfo'] ?? null;
        $downloadUrl = $platformDownload['downloadUrl'] ?? $platformDownload['externalUrl'] ?? null;

        return [
            'provider' => 'hangar',
            'version_id' => $version['name'],
            'project_id' => $projectId,
            'name' => $version['name'],
            'version_number' => $version['name'],
            'version_type' => strtolower($version['channel']['name'] ?? 'release'),
            'changelog' => $version['description'] ?? '',
            'loaders' => array_map('strtolower', array_keys($downloads)),
            'game_versions' => array_values(array_unique($gameVersions)),
            'published_at' => $version['createdAt'] ?? null,
            'downloads' => (int) ($version['stats']['totalDownloads'] ?? 0),
            'file' => $fileInfo && $downloadUrl ? [
                'filename' => $fileInfo['name'],
                'url' => $downloadUrl,
                'size' => (int) ($fileInfo['sizeBytes'] ?? 0),
                'sha1' => null,
                'sha512' => null,
                'sha256' => $fileInfo['sha256Hash'] ?? null,
            ] : null,
            'dependencies' => $deps,
            'manual_download_required' => $downloadUrl === null,
        ];
    }
}

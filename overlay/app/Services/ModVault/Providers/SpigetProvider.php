<?php

namespace Pterodactyl\Services\ModVault\Providers;

/**
 * Spiget v2 API provider for SpigotMC plugins.
 */
class SpigetProvider extends AbstractHttpProvider
{
    public function key(): string
    {
        return 'spiget';
    }

    private function baseUrl(): string
    {
        return rtrim(config('modvault.providers.spiget.base_url', 'https://api.spiget.org/v2'), '/');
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
            'updated' => '-updateDate',
            'newest' => '-releaseDate',
            'relevance' => '-rating.average',
        ];

        $size = min(max($pageSize, 1), 30);
        $params = [
            'size' => $size,
            'page' => max($page, 1),
            'sort' => $sortMap[$sort] ?? '-downloads',
            'fields' => 'id,name,tag,downloads,author,icon,testedVersions,external,premium,updateDate,file',
        ];

        $endpoint = $query !== ''
            ? "{$this->baseUrl()}/search/resources/" . rawurlencode($query)
            : "{$this->baseUrl()}/resources";

        $cacheKey = 'search:' . md5($endpoint . json_encode($params));
        $data = $this->cached($cacheKey, function () use ($endpoint, $params) {
            $response = $this->client()->get($endpoint, $params);
            if ($response->status() === 404) {
                return [];
            }

            return $this->assertOk($response, 'searching Spiget');
        }, 120);

        $items = array_map(fn (array $res) => [
            'provider' => 'spiget',
            'external_id' => (string) $res['id'],
            'slug' => (string) $res['id'],
            'name' => $res['name'],
            'summary' => $res['tag'] ?? '',
            'author' => 'Spigot #' . ($res['author']['id'] ?? '0'),
            'icon_url' => !empty($res['icon']['url'])
                ? 'https://www.spigotmc.org/' . ltrim($res['icon']['url'], '/')
                : null,
            'downloads' => (int) ($res['downloads'] ?? 0),
            'addon_type' => 'plugin',
            'categories' => [],
            'source_url' => "https://www.spigotmc.org/resources/{$res['id']}/",
            'external_only' => (bool) ($res['external'] ?? false) || (bool) ($res['premium'] ?? false),
            'updated_at' => isset($res['updateDate']) ? date('c', (int) $res['updateDate']) : null,
        ], is_array($data) ? $data : []);

        return [
            'items' => $items,
            'total' => count($items) === $size ? $page * $size + $size : ($page - 1) * $size + count($items),
            'page' => $page,
            'page_size' => $size,
        ];
    }

    public function getProject(string $projectId): array
    {
        $data = $this->cached("project:{$projectId}", function () use ($projectId) {
            $response = $this->client()->get("{$this->baseUrl()}/resources/{$projectId}");

            return $this->assertOk($response, "loading Spiget resource {$projectId}");
        });

        return [
            'provider' => 'spiget',
            'external_id' => (string) $data['id'],
            'slug' => (string) $data['id'],
            'name' => $data['name'],
            'summary' => $data['tag'] ?? '',
            'body' => '',
            'author' => 'Spigot #' . ($data['author']['id'] ?? '0'),
            'icon_url' => !empty($data['icon']['url'])
                ? 'https://www.spigotmc.org/' . ltrim($data['icon']['url'], '/')
                : null,
            'downloads' => (int) ($data['downloads'] ?? 0),
            'addon_type' => 'plugin',
            'categories' => [],
            'loaders' => ['spigot', 'paper', 'purpur'],
            'game_versions' => $data['testedVersions'] ?? [],
            'source_url' => "https://www.spigotmc.org/resources/{$data['id']}/",
            'external_only' => (bool) ($data['external'] ?? false) || (bool) ($data['premium'] ?? false),
        ];
    }

    public function getVersions(string $projectId, ?string $loader = null, ?string $mcVersion = null): array
    {
        $project = $this->getProject($projectId);
        $externalOnly = (bool) ($project['external_only'] ?? false);

        $data = $this->cached("versions:{$projectId}", function () use ($projectId) {
            $response = $this->client()->get("{$this->baseUrl()}/resources/{$projectId}/versions", [
                'size' => 20,
                'sort' => '-releaseDate',
            ]);

            return $this->assertOk($response, "loading Spiget versions for {$projectId}");
        }, 120);

        $safeSlug = preg_replace('/[^A-Za-z0-9._-]+/', '-', $project['name']) ?: "spigot-{$projectId}";

        return array_map(function (array $v) use ($projectId, $safeSlug, $externalOnly, $project) {
            $versionId = (string) $v['id'];
            $versionName = $v['name'] ?? $versionId;

            return [
                'provider' => 'spiget',
                'version_id' => $versionId,
                'project_id' => $projectId,
                'name' => $versionName,
                'version_number' => $versionName,
                'version_type' => 'release',
                'changelog' => '',
                'loaders' => ['spigot', 'paper', 'purpur'],
                'game_versions' => $project['game_versions'] ?? [],
                'published_at' => isset($v['releaseDate']) ? date('c', (int) $v['releaseDate']) : null,
                'downloads' => (int) ($v['downloads'] ?? 0),
                'file' => $externalOnly ? null : [
                    'filename' => "{$safeSlug}-{$versionName}.jar",
                    'url' => "{$this->baseUrl()}/resources/{$projectId}/versions/{$versionId}/download",
                    'size' => 0,
                    'sha1' => null,
                    'sha512' => null,
                ],
                'dependencies' => [],
                'manual_download_required' => $externalOnly,
                'external_url' => $project['source_url'],
            ];
        }, is_array($data) ? $data : []);
    }

    public function getVersion(string $versionId, ?string $projectId = null): array
    {
        if (!$projectId) {
            throw new \InvalidArgumentException('Spiget getVersion requires a projectId.');
        }

        $versions = $this->getVersions($projectId);
        foreach ($versions as $v) {
            if ($v['version_id'] === $versionId) {
                return $v;
            }
        }

        throw new \RuntimeException("Spiget version {$versionId} not found for resource {$projectId}.");
    }

    public function resolveByHash(string $sha1, string $sha512): ?array
    {
        return null;
    }
}

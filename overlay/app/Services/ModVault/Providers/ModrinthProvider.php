<?php

namespace Pterodactyl\Services\ModVault\Providers;

use Illuminate\Support\Arr;

/**
 * Modrinth v2 API provider supporting mods, plugins, datapacks, and modpacks.
 */
class ModrinthProvider extends AbstractHttpProvider
{
    public function key(): string
    {
        return 'modrinth';
    }

    private function baseUrl(): string
    {
        return rtrim(config('modvault.providers.modrinth.base_url', 'https://api.modrinth.com/v2'), '/');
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
        $facets = [];
        if ($projectType) {
            $facets[] = ["project_type:{$projectType}"];
        }
        if ($loader) {
            $facets[] = ["categories:{$loader}"];
        }
        if ($mcVersion) {
            $facets[] = ["versions:{$mcVersion}"];
        }
        if ($category) {
            $facets[] = ["categories:{$category}"];
        }

        $indexMap = [
            'downloads' => 'downloads',
            'relevance' => 'relevance',
            'updated' => 'updated',
            'newest' => 'newest',
        ];

        $params = [
            'query' => $query,
            'limit' => min(max($pageSize, 1), 50),
            'offset' => max($page - 1, 0) * $pageSize,
            'index' => $indexMap[$sort] ?? 'downloads',
        ];

        if (!empty($facets)) {
            $params['facets'] = json_encode($facets, JSON_THROW_ON_ERROR);
        }

        $cacheKey = 'search:' . md5(json_encode($params));
        $data = $this->cached($cacheKey, function () use ($params) {
            $response = $this->client()->get("{$this->baseUrl()}/search", $params);

            return $this->assertOk($response, 'searching Modrinth');
        }, 120);

        $items = array_map(fn (array $hit) => [
            'provider' => 'modrinth',
            'external_id' => $hit['project_id'],
            'slug' => $hit['slug'],
            'name' => $hit['title'],
            'summary' => $hit['description'] ?? '',
            'author' => $hit['author'] ?? 'Unknown',
            'icon_url' => $hit['icon_url'] ?? null,
            'downloads' => (int) ($hit['downloads'] ?? 0),
            'addon_type' => $hit['project_type'] ?? 'mod',
            'categories' => $hit['categories'] ?? [],
            'source_url' => "https://modrinth.com/{$hit['project_type']}/{$hit['slug']}",
            'updated_at' => $hit['date_modified'] ?? null,
        ], $data['hits'] ?? []);

        return [
            'items' => $items,
            'total' => (int) ($data['total_hits'] ?? count($items)),
            'page' => $page,
            'page_size' => $pageSize,
        ];
    }

    public function getProject(string $projectId): array
    {
        $data = $this->cached("project:{$projectId}", function () use ($projectId) {
            $response = $this->client()->get("{$this->baseUrl()}/project/{$projectId}");

            return $this->assertOk($response, "loading Modrinth project {$projectId}");
        });

        return [
            'provider' => 'modrinth',
            'external_id' => $data['id'],
            'slug' => $data['slug'],
            'name' => $data['title'],
            'summary' => $data['description'] ?? '',
            'body' => $data['body'] ?? '',
            'author' => $data['team'] ?? 'Modrinth Author',
            'icon_url' => $data['icon_url'] ?? null,
            'downloads' => (int) ($data['downloads'] ?? 0),
            'addon_type' => $data['project_type'] ?? 'mod',
            'categories' => $data['categories'] ?? [],
            'loaders' => $data['loaders'] ?? [],
            'game_versions' => $data['game_versions'] ?? [],
            'source_url' => "https://modrinth.com/{$data['project_type']}/{$data['slug']}",
        ];
    }

    public function getVersions(string $projectId, ?string $loader = null, ?string $mcVersion = null): array
    {
        $params = [];
        if ($loader) {
            $params['loaders'] = json_encode([$loader]);
        }
        if ($mcVersion) {
            $params['game_versions'] = json_encode([$mcVersion]);
        }

        $cacheKey = "versions:{$projectId}:" . md5(json_encode($params));
        $data = $this->cached($cacheKey, function () use ($projectId, $params) {
            $response = $this->client()->get("{$this->baseUrl()}/project/{$projectId}/version", $params);

            return $this->assertOk($response, "loading versions for {$projectId}");
        }, 120);

        return array_map(fn (array $v) => $this->normalizeVersion($v), $data);
    }

    public function getVersion(string $versionId, ?string $projectId = null): array
    {
        $data = $this->cached("version:{$versionId}", function () use ($versionId) {
            $response = $this->client()->get("{$this->baseUrl()}/version/{$versionId}");

            return $this->assertOk($response, "loading Modrinth version {$versionId}");
        });

        return $this->normalizeVersion($data);
    }

    public function resolveByHash(string $sha1, string $sha512): ?array
    {
        $hash = $sha512 ?: $sha1;
        if ($hash === '') {
            return null;
        }
        $algo = $sha512 ? 'sha512' : 'sha1';

        $response = $this->client()->get("{$this->baseUrl()}/version_file/{$hash}", [
            'algorithm' => $algo,
        ]);

        if ($response->status() === 404) {
            return null;
        }

        $data = $this->assertOk($response, 'resolving file hash on Modrinth');

        return $this->normalizeVersion($data);
    }

    /**
     * Batch-resolve multiple SHA-1 or SHA-512 hashes in one request.
     *
     * @param array<int, string> $hashes
     * @return array<string, array<string, mixed>>
     */
    public function resolveManyByHash(array $hashes, string $algorithm = 'sha1'): array
    {
        if (empty($hashes)) {
            return [];
        }

        $response = $this->client()->post("{$this->baseUrl()}/version_files", [
            'hashes' => array_values($hashes),
            'algorithm' => $algorithm,
        ]);

        if ($response->failed()) {
            return [];
        }

        $results = [];
        foreach (($response->json() ?? []) as $hash => $version) {
            $results[$hash] = $this->normalizeVersion($version);
        }

        return $results;
    }

    private function normalizeVersion(array $version): array
    {
        $files = $version['files'] ?? [];
        $primary = Arr::first($files, fn (array $f) => !empty($f['primary'])) ?? ($files[0] ?? null);

        $dependencies = array_map(fn (array $dep) => [
            'provider' => 'modrinth',
            'project_id' => $dep['project_id'] ?? null,
            'version_id' => $dep['version_id'] ?? null,
            'dependency_type' => $dep['dependency_type'] ?? 'required',
        ], $version['dependencies'] ?? []);

        return [
            'provider' => 'modrinth',
            'version_id' => $version['id'],
            'project_id' => $version['project_id'],
            'name' => $version['name'] ?? $version['version_number'],
            'version_number' => $version['version_number'],
            'version_type' => $version['version_type'] ?? 'release',
            'changelog' => $version['changelog'] ?? '',
            'loaders' => $version['loaders'] ?? [],
            'game_versions' => $version['game_versions'] ?? [],
            'published_at' => $version['date_published'] ?? null,
            'downloads' => (int) ($version['downloads'] ?? 0),
            'file' => $primary ? [
                'filename' => $primary['filename'],
                'url' => $primary['url'],
                'size' => (int) ($primary['size'] ?? 0),
                'sha1' => $primary['hashes']['sha1'] ?? null,
                'sha512' => $primary['hashes']['sha512'] ?? null,
            ] : null,
            'dependencies' => $dependencies,
            'manual_download_required' => false,
        ];
    }
}

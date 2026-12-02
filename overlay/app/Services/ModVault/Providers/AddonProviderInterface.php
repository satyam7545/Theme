<?php

namespace Pterodactyl\Services\ModVault\Providers;

/**
 * Contract for external plugin and mod catalog providers.
 */
interface AddonProviderInterface
{
    public function key(): string;

    /**
     * Search projects matching query, loader, Minecraft version, and category.
     *
     * @return array{items: array<int, array<string, mixed>>, total: int, page: int, page_size: int}
     */
    public function search(
        string $query,
        ?string $loader = null,
        ?string $mcVersion = null,
        ?string $category = null,
        string $sort = 'downloads',
        int $page = 1,
        int $pageSize = 20,
        ?string $projectType = null
    ): array;

    /**
     * Fetch detailed project metadata.
     *
     * @return array<string, mixed>
     */
    public function getProject(string $projectId): array;

    /**
     * List compatible versions for a project.
     *
     * @return array<int, array<string, mixed>>
     */
    public function getVersions(string $projectId, ?string $loader = null, ?string $mcVersion = null): array;

    /**
     * Fetch a single version record including files and dependencies.
     *
     * @return array<string, mixed>
     */
    public function getVersion(string $versionId, ?string $projectId = null): array;

    /**
     * Resolve an unknown file by SHA-1 or SHA-512 hash, if supported by the provider.
     *
     * @return array<string, mixed>|null
     */
    public function resolveByHash(string $sha1, string $sha512): ?array;
}

<?php

namespace Pterodactyl\Services\ModVault;

use Pterodactyl\Models\ModVault\InstalledAddon;
use Pterodactyl\Models\Server;
use Pterodactyl\Services\ModVault\Providers\ProviderRegistry;

/**
 * Resolves transitive dependencies and checks conflicts against installed server addons.
 */
class DependencyResolverService
{
    public function __construct(private ProviderRegistry $providers)
    {
    }

    /**
     * Build an ordered install plan for a target project version.
     *
     * @return array{
     *   root: array<string, mixed>,
     *   dependencies: array<int, array<string, mixed>>,
     *   conflicts: array<int, array<string, mixed>>
     * }
     */
    public function resolve(
        Server $server,
        string $providerKey,
        string $projectId,
        string $versionId,
        ?string $loader = null,
        ?string $mcVersion = null
    ): array {
        $provider = $this->providers->get($providerKey);
        $rootVersion = $provider->getVersion($versionId, $projectId);
        $rootProject = $provider->getProject($projectId);

        $installed = InstalledAddon::query()
            ->where('server_id', $server->id)
            ->get()
            ->keyBy(fn (InstalledAddon $a) => "{$a->provider}:{$a->external_id}");

        $visited = ["{$providerKey}:{$projectId}" => true];
        $dependencies = [];
        $conflicts = [];

        $this->walkDependencies(
            $providerKey,
            $rootVersion['dependencies'] ?? [],
            $loader,
            $mcVersion,
            $installed,
            $visited,
            $dependencies,
            $conflicts,
            0
        );

        return [
            'root' => [
                'provider' => $providerKey,
                'project' => $rootProject,
                'version' => $rootVersion,
                'already_installed' => $installed->has("{$providerKey}:{$projectId}"),
            ],
            'dependencies' => $dependencies,
            'conflicts' => $conflicts,
        ];
    }

    private function walkDependencies(
        string $providerKey,
        array $rawDeps,
        ?string $loader,
        ?string $mcVersion,
        $installed,
        array &$visited,
        array &$dependencies,
        array &$conflicts,
        int $depth
    ): void {
        if ($depth > 4) {
            return;
        }

        $provider = $this->providers->get($providerKey);

        foreach ($rawDeps as $dep) {
            $depProjectId = $dep['project_id'] ?? null;
            $depType = $dep['dependency_type'] ?? 'required';

            if (!$depProjectId || $depType === 'embedded') {
                continue;
            }

            $key = "{$providerKey}:{$depProjectId}";

            if ($depType === 'incompatible') {
                if ($installed->has($key)) {
                    $conflicts[] = [
                        'project_id' => $depProjectId,
                        'name' => $installed->get($key)->name,
                        'reason' => 'Marked incompatible by the selected version.',
                    ];
                }
                continue;
            }

            if (!in_array($depType, ['required', 'optional'], true)) {
                continue;
            }

            if (isset($visited[$key])) {
                continue;
            }
            $visited[$key] = true;

            $existing = $installed->get($key);
            if ($existing) {
                $dependencies[] = [
                    'provider' => $providerKey,
                    'project_id' => $depProjectId,
                    'name' => $existing->name,
                    'dependency_type' => $depType,
                    'status' => 'already_installed',
                    'installed_version' => $existing->version_number,
                    'version' => null,
                ];
                continue;
            }

            try {
                $depProject = $provider->getProject($depProjectId);
                $chosenVersion = null;

                if (!empty($dep['version_id'])) {
                    $chosenVersion = $provider->getVersion($dep['version_id'], $depProjectId);
                } else {
                    $candidates = $provider->getVersions($depProjectId, $loader, $mcVersion);
                    $chosenVersion = $candidates[0] ?? null;
                }

                if (!$chosenVersion || empty($chosenVersion['file'])) {
                    $dependencies[] = [
                        'provider' => $providerKey,
                        'project_id' => $depProjectId,
                        'name' => $depProject['name'] ?? $depProjectId,
                        'dependency_type' => $depType,
                        'status' => 'unresolved',
                        'reason' => 'No compatible file found for this loader and Minecraft version.',
                        'version' => null,
                    ];
                    continue;
                }

                $dependencies[] = [
                    'provider' => $providerKey,
                    'project_id' => $depProjectId,
                    'name' => $depProject['name'] ?? $depProjectId,
                    'icon_url' => $depProject['icon_url'] ?? null,
                    'dependency_type' => $depType,
                    'status' => 'to_install',
                    'version' => $chosenVersion,
                    'project' => $depProject,
                ];

                if ($depType === 'required' && !empty($chosenVersion['dependencies'])) {
                    $this->walkDependencies(
                        $providerKey,
                        $chosenVersion['dependencies'],
                        $loader,
                        $mcVersion,
                        $installed,
                        $visited,
                        $dependencies,
                        $conflicts,
                        $depth + 1
                    );
                }
            } catch (\Throwable $e) {
                $dependencies[] = [
                    'provider' => $providerKey,
                    'project_id' => $depProjectId,
                    'name' => $depProjectId,
                    'dependency_type' => $depType,
                    'status' => 'unresolved',
                    'reason' => $e->getMessage(),
                    'version' => null,
                ];
            }
        }
    }
}

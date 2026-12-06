<?php

namespace Pterodactyl\Http\Controllers\Api\Client\Servers;

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Pterodactyl\Http\Controllers\Api\Client\ClientApiController;
use Pterodactyl\Jobs\ModVault\InstallModpackJob;
use Pterodactyl\Models\ModVault\InstalledAddon;
use Pterodactyl\Models\Permission;
use Pterodactyl\Models\Server;
use Pterodactyl\Services\ModVault\DependencyResolverService;
use Pterodactyl\Services\ModVault\InstalledScannerService;
use Pterodactyl\Services\ModVault\ModpackInstallerService;
use Pterodactyl\Services\ModVault\Providers\ProviderRegistry;
use Pterodactyl\Services\ModVault\ServerEnvironmentDetector;
use Pterodactyl\Services\ModVault\WingsFileBridge;

class ModVaultController extends ClientApiController
{
    public function __construct(
        private ProviderRegistry $providers,
        private ServerEnvironmentDetector $detector,
        private DependencyResolverService $resolver,
        private WingsFileBridge $wings,
        private InstalledScannerService $scanner,
        private ModpackInstallerService $modpacks
    ) {
        parent::__construct();
    }

    public function environment(Request $request, Server $server): JsonResponse
    {
        $this->requirePermission($request, $server, Permission::ACTION_FILE_READ);

        return response()->json([
            'environment' => $this->detector->detect($server),
            'enabled_providers' => $this->providers->enabledKeys(),
        ]);
    }

    public function search(Request $request, Server $server): JsonResponse
    {
        $this->requirePermission($request, $server, Permission::ACTION_FILE_READ);
        $validated = $request->validate([
            'q' => 'nullable|string|max:120',
            'provider' => 'nullable|string|in:modrinth,hangar,spiget',
            'loader' => 'nullable|string|max:32',
            'mc_version' => 'nullable|string|max:32',
            'category' => 'nullable|string|max:64',
            'sort' => 'nullable|string|in:downloads,relevance,updated,newest',
            'project_type' => 'nullable|string|in:plugin,mod,datapack,modpack',
            'page' => 'nullable|integer|min:1|max:100',
        ]);

        $providerKey = $validated['provider'] ?? 'modrinth';
        $provider = $this->providers->get($providerKey);

        $results = $provider->search(
            $validated['q'] ?? '',
            $validated['loader'] ?? null,
            $validated['mc_version'] ?? null,
            $validated['category'] ?? null,
            $validated['sort'] ?? 'downloads',
            (int) ($validated['page'] ?? 1),
            20,
            $validated['project_type'] ?? null
        );

        return response()->json($results);
    }

    public function project(Request $request, Server $server, string $provider, string $projectId): JsonResponse
    {
        $this->requirePermission($request, $server, Permission::ACTION_FILE_READ);
        $client = $this->providers->get($provider);

        return response()->json([
            'project' => $client->getProject($projectId),
        ]);
    }

    public function versions(Request $request, Server $server, string $provider, string $projectId): JsonResponse
    {
        $this->requirePermission($request, $server, Permission::ACTION_FILE_READ);
        $client = $this->providers->get($provider);
        $loader = $request->query('loader');
        $mcVersion = $request->query('mc_version');

        return response()->json([
            'versions' => $client->getVersions($projectId, $loader ?: null, $mcVersion ?: null),
        ]);
    }

    public function resolveDependencies(Request $request, Server $server): JsonResponse
    {
        $this->requirePermission($request, $server, Permission::ACTION_FILE_READ);
        $validated = $request->validate([
            'provider' => 'required|string|in:modrinth,hangar,spiget',
            'project_id' => 'required|string|max:128',
            'version_id' => 'required|string|max:128',
            'loader' => 'nullable|string|max:32',
            'mc_version' => 'nullable|string|max:32',
        ]);

        $plan = $this->resolver->resolve(
            $server,
            $validated['provider'],
            $validated['project_id'],
            $validated['version_id'],
            $validated['loader'] ?? null,
            $validated['mc_version'] ?? null
        );

        return response()->json($plan);
    }

    public function install(Request $request, Server $server): JsonResponse
    {
        $this->requirePermission($request, $server, Permission::ACTION_FILE_CREATE);
        $validated = $request->validate([
            'provider' => 'required|string|in:modrinth,hangar,spiget',
            'project_id' => 'required|string|max:128',
            'version_id' => 'required|string|max:128',
            'loader' => 'nullable|string|max:32',
            'mc_version' => 'nullable|string|max:32',
            'install_dependencies' => 'boolean',
            'include_optional' => 'boolean',
        ]);

        $plan = $this->resolver->resolve(
            $server,
            $validated['provider'],
            $validated['project_id'],
            $validated['version_id'],
            $validated['loader'] ?? null,
            $validated['mc_version'] ?? null
        );

        if (!empty($plan['conflicts'])) {
            return response()->json([
                'message' => 'Incompatible addon conflict detected.',
                'conflicts' => $plan['conflicts'],
            ], 422);
        }

        $targetDir = $this->detector->targetDirectoryForLoader($validated['loader'] ?? null);
        $addonType = $targetDir === '/mods' ? 'mod' : 'plugin';
        $installedRecords = [];

        if (!empty($validated['install_dependencies'])) {
            foreach ($plan['dependencies'] as $dep) {
                if (($dep['status'] ?? '') !== 'to_install' || empty($dep['version']['file'])) {
                    continue;
                }
                if (($dep['dependency_type'] ?? 'required') === 'optional' && empty($validated['include_optional'])) {
                    continue;
                }
                $installedRecords[] = $this->installSingleVersion(
                    $server,
                    $validated['provider'],
                    $dep['project'],
                    $dep['version'],
                    $targetDir,
                    $addonType,
                    $request->user()?->id
                );
            }
        }

        $rootVersion = $plan['root']['version'];
        if (!empty($rootVersion['manual_download_required']) || empty($rootVersion['file'])) {
            return response()->json([
                'message' => 'This resource uses an external download link and must be downloaded manually.',
                'external_url' => $rootVersion['external_url'] ?? $plan['root']['project']['source_url'] ?? null,
            ], 422);
        }

        $installedRecords[] = $this->installSingleVersion(
            $server,
            $validated['provider'],
            $plan['root']['project'],
            $rootVersion,
            $targetDir,
            $addonType,
            $request->user()?->id
        );

        return response()->json([
            'installed' => array_map(fn (InstalledAddon $a) => $a->toFrontendArray(), $installedRecords),
        ], 201);
    }

    public function installed(Request $request, Server $server): JsonResponse
    {
        $this->requirePermission($request, $server, Permission::ACTION_FILE_READ);
        $addons = InstalledAddon::query()
            ->where('server_id', $server->id)
            ->orderBy('name')
            ->get();

        return response()->json([
            'items' => $addons->map(fn (InstalledAddon $a) => $a->toFrontendArray())->values(),
        ]);
    }

    public function scan(Request $request, Server $server): JsonResponse
    {
        $this->requirePermission($request, $server, Permission::ACTION_FILE_CREATE);
        $validated = $request->validate([
            'directory' => 'nullable|string|in:/plugins,/mods,/datapacks',
        ]);
        $env = $this->detector->detect($server);
        $dir = $validated['directory'] ?? $env['target_directory'];
        $summary = $this->scanner->scan($server, $dir, $request->user()?->id);

        $addons = InstalledAddon::query()
            ->where('server_id', $server->id)
            ->orderBy('name')
            ->get();

        return response()->json([
            'summary' => $summary,
            'items' => $addons->map(fn (InstalledAddon $a) => $a->toFrontendArray())->values(),
        ]);
    }

    public function checkUpdates(Request $request, Server $server): JsonResponse
    {
        $this->requirePermission($request, $server, Permission::ACTION_FILE_READ);
        $env = $this->detector->detect($server);
        $loader = $request->input('loader', $env['loader']);
        $mcVersion = $request->input('mc_version', $env['mc_version']);

        $addons = InstalledAddon::query()
            ->where('server_id', $server->id)
            ->where('provider', '!=', 'manual')
            ->get();

        $results = [];
        foreach ($addons as $addon) {
            $latest = null;
            if ($addon->external_id) {
                try {
                    $provider = $this->providers->get($addon->provider);
                    $versions = $provider->getVersions($addon->external_id, $loader, $mcVersion);
                    $latest = $versions[0] ?? null;
                } catch (\Throwable) {
                    $latest = null;
                }
            }
            $results[] = $addon->toFrontendArray($latest);
        }

        return response()->json(['items' => $results]);
    }

    public function updateAddon(Request $request, Server $server, int $addonId): JsonResponse
    {
        $this->requirePermission($request, $server, Permission::ACTION_FILE_UPDATE);
        $addon = InstalledAddon::query()->where('server_id', $server->id)->findOrFail($addonId);
        abort_if($addon->provider === 'manual' || !$addon->external_id, 422, 'Manual uploads cannot be updated automatically.');

        $env = $this->detector->detect($server);
        $provider = $this->providers->get($addon->provider);
        $versions = $provider->getVersions($addon->external_id, $request->input('loader', $env['loader']), $request->input('mc_version', $env['mc_version']));
        $latest = $versions[0] ?? null;

        if (!$latest || empty($latest['file'])) {
            return response()->json(['message' => 'No compatible update found for this server environment.'], 422);
        }

        $oldPath = $addon->file_path;
        $dir = dirname($oldPath);
        $wasEnabled = $addon->enabled;

        $written = $this->wings->downloadAndPut(
            $server,
            $latest['file']['url'],
            $dir,
            $latest['file']['filename'],
            $latest['file']['sha1'] ?? null,
            $latest['file']['sha512'] ?? null
        );

        $finalPath = $written['file_path'];
        if (!$wasEnabled && !str_ends_with($finalPath, '.disabled')) {
            $disabledPath = "{$finalPath}.disabled";
            $this->wings->renameFile($server, $finalPath, $disabledPath);
            $finalPath = $disabledPath;
        }

        if ($oldPath !== $finalPath) {
            try {
                $this->wings->deleteFile($server, $oldPath);
            } catch (\Throwable) {
                // Old file already replaced or removed.
            }
        }

        $addon->update([
            'external_version_id' => $latest['version_id'],
            'version_number' => $latest['version_number'],
            'file_path' => $finalPath,
            'file_hash_sha1' => $written['sha1'],
            'file_hash_sha512' => $written['sha512'],
        ]);

        return response()->json(['addon' => $addon->fresh()->toFrontendArray()]);
    }

    public function toggle(Request $request, Server $server, int $addonId): JsonResponse
    {
        $this->requirePermission($request, $server, Permission::ACTION_FILE_UPDATE);
        $addon = InstalledAddon::query()->where('server_id', $server->id)->findOrFail($addonId);

        $currentPath = $addon->file_path;
        if ($addon->enabled) {
            $newPath = str_ends_with($currentPath, '.disabled') ? $currentPath : "{$currentPath}.disabled";
            $newState = false;
        } else {
            $newPath = preg_replace('/\.disabled$/i', '', $currentPath);
            $newState = true;
        }

        if ($newPath !== $currentPath) {
            $this->wings->renameFile($server, $currentPath, $newPath);
        }

        $addon->update([
            'file_path' => $newPath,
            'enabled' => $newState,
        ]);

        return response()->json(['addon' => $addon->fresh()->toFrontendArray()]);
    }

    public function destroy(Request $request, Server $server, int $addonId): JsonResponse
    {
        $this->requirePermission($request, $server, Permission::ACTION_FILE_DELETE);
        $addon = InstalledAddon::query()->where('server_id', $server->id)->findOrFail($addonId);

        try {
            $this->wings->deleteFile($server, $addon->file_path);
        } catch (\Throwable) {
            // If file was already deleted on Wings, still remove DB record.
        }

        $addon->delete();

        return response()->json([], 204);
    }

    public function installModpack(Request $request, Server $server): JsonResponse
    {
        $this->requirePermission($request, $server, Permission::ACTION_FILE_CREATE);
        $validated = $request->validate([
            'clean_install' => 'boolean',
            'provider' => 'nullable|string|in:modrinth',
            'project_id' => 'nullable|string|max:128',
            'version_id' => 'nullable|string|max:128',
            'archive' => 'nullable|file|mimes:zip,mrpack|max:256000',
        ]);

        $jobId = (string) Str::uuid();
        $cleanInstall = (bool) ($validated['clean_install'] ?? false);

        if ($request->hasFile('archive')) {
            $tmpPath = $request->file('archive')->storeAs('modvault_tmp', "{$jobId}.zip");
            $archivePath = storage_path("app/{$tmpPath}");
        } elseif (!empty($validated['version_id'])) {
            $version = $this->providers->get('modrinth')->getVersion($validated['version_id'], $validated['project_id'] ?? null);
            $url = $version['file']['url'] ?? null;
            abort_unless($url, 422, 'Selected modpack version has no downloadable .mrpack file.');
            $archivePath = $this->modpacks->downloadArchiveToTemp($url);
        } else {
            return response()->json(['message' => 'Provide either a modpack archive file or a Modrinth version_id.'], 422);
        }

        $this->modpacks->updateProgress($server->id, $jobId, 'queued', 0, 'Queued modpack installation...');

        InstallModpackJob::dispatch(
            $server->id,
            $archivePath,
            $cleanInstall,
            $jobId,
            $request->user()?->id
        );

        return response()->json(['job_id' => $jobId], 202);
    }

    public function modpackJobStatus(Request $request, Server $server, string $jobId): JsonResponse
    {
        $this->requirePermission($request, $server, Permission::ACTION_FILE_READ);
        if (!Str::isUuid($jobId)) {
            return response()->json(['message' => 'Invalid modpack job identifier.'], 400);
        }

        $status = Cache::get("modvault:modpack_job:{$server->id}:{$jobId}");
        if (!$status) {
            return response()->json(['message' => 'Modpack job not found or expired.'], 404);
        }

        return response()->json($status);
    }

    private function requirePermission(Request $request, Server $server, string $permission): void
    {
        $user = $request->user();
        if (!$user || !$user->can($permission, $server)) {
            throw new AuthorizationException('You do not have permission to perform this ModVault action.');
        }
    }

    private function installSingleVersion(
        Server $server,
        string $providerKey,
        array $project,
        array $version,
        string $targetDir,
        string $addonType,
        ?int $userId
    ): InstalledAddon {
        $file = $version['file'];
        $written = $this->wings->downloadAndPut(
            $server,
            $file['url'],
            $targetDir,
            $file['filename'],
            $file['sha1'] ?? null,
            $file['sha512'] ?? null
        );

        return InstalledAddon::query()->updateOrCreate(
            [
                'server_id' => $server->id,
                'file_path' => $written['file_path'],
            ],
            [
                'provider' => $providerKey,
                'external_id' => $project['external_id'] ?? $version['project_id'],
                'external_version_id' => $version['version_id'],
                'addon_type' => $addonType,
                'name' => $project['name'] ?? $file['filename'],
                'slug' => $project['slug'] ?? null,
                'author' => $project['author'] ?? null,
                'icon_url' => $project['icon_url'] ?? null,
                'version_number' => $version['version_number'],
                'file_hash_sha1' => $written['sha1'],
                'file_hash_sha512' => $written['sha512'],
                'enabled' => true,
                'source_url' => $project['source_url'] ?? null,
                'dependencies_json' => $version['dependencies'] ?? [],
                'installed_by' => $userId,
            ]
        );
    }
}

<?php

namespace Pterodactyl\Models\ModVault;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Pterodactyl\Models\Server;
use Pterodactyl\Models\User;

/**
 * @property int $id
 * @property int $server_id
 * @property string $provider
 * @property string|null $external_id
 * @property string|null $external_version_id
 * @property string $addon_type
 * @property string $name
 * @property string|null $slug
 * @property string|null $author
 * @property string|null $icon_url
 * @property string $version_number
 * @property string $file_path
 * @property string|null $file_hash_sha1
 * @property string|null $file_hash_sha512
 * @property bool $enabled
 * @property string|null $source_url
 * @property array|null $dependencies_json
 * @property string|null $modpack_id
 * @property int|null $installed_by
 */
class InstalledAddon extends Model
{
    protected $table = 'modvault_installed_addons';

    protected $fillable = [
        'server_id',
        'provider',
        'external_id',
        'external_version_id',
        'addon_type',
        'name',
        'slug',
        'author',
        'icon_url',
        'version_number',
        'file_path',
        'file_hash_sha1',
        'file_hash_sha512',
        'enabled',
        'source_url',
        'dependencies_json',
        'modpack_id',
        'installed_by',
    ];

    protected $casts = [
        'enabled' => 'boolean',
        'dependencies_json' => 'array',
    ];

    public function server(): BelongsTo
    {
        return $this->belongsTo(Server::class);
    }

    public function installer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'installed_by');
    }

    public function toFrontendArray(?array $latestVersion = null): array
    {
        return [
            'id' => $this->id,
            'provider' => $this->provider,
            'external_id' => $this->external_id,
            'external_version_id' => $this->external_version_id,
            'addon_type' => $this->addon_type,
            'name' => $this->name,
            'slug' => $this->slug,
            'author' => $this->author,
            'icon_url' => $this->icon_url,
            'version_number' => $this->version_number,
            'file_path' => $this->file_path,
            'enabled' => $this->enabled,
            'source_url' => $this->source_url,
            'modpack_id' => $this->modpack_id,
            'has_update' => $latestVersion !== null && ($latestVersion['version_id'] ?? null) !== $this->external_version_id,
            'latest_version' => $latestVersion,
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}

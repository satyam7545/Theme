export type ProviderKey = 'modrinth' | 'hangar' | 'spiget';

export interface ServerEnvironment {
    loader: string;
    mc_version: string | null;
    target_directory: '/plugins' | '/mods';
    addon_type: 'plugin' | 'mod';
    egg_name: string;
    auto_detected: boolean;
}

export interface AddonSummary {
    provider: ProviderKey;
    external_id: string;
    slug: string;
    name: string;
    summary: string;
    author: string;
    icon_url: string | null;
    downloads: number;
    addon_type: 'plugin' | 'mod' | 'datapack' | 'modpack';
    categories: string[];
    source_url: string;
    external_only?: boolean;
    updated_at: string | null;
}

export interface AddonDependencyRef {
    provider: ProviderKey;
    project_id: string | null;
    version_id: string | null;
    dependency_type: 'required' | 'optional' | 'incompatible' | 'embedded';
}

export interface AddonVersion {
    provider: ProviderKey;
    version_id: string;
    project_id: string;
    name: string;
    version_number: string;
    version_type: 'release' | 'beta' | 'alpha' | string;
    changelog: string;
    loaders: string[];
    game_versions: string[];
    published_at: string | null;
    downloads: number;
    file: {
        filename: string;
        url: string;
        size: number;
        sha1: string | null;
        sha512: string | null;
    } | null;
    dependencies: AddonDependencyRef[];
    manual_download_required: boolean;
    external_url?: string;
}

export interface DependencyPlanItem {
    provider: ProviderKey;
    project_id: string;
    name: string;
    icon_url?: string | null;
    dependency_type: 'required' | 'optional';
    status: 'already_installed' | 'to_install' | 'unresolved';
    installed_version?: string;
    reason?: string;
    version: AddonVersion | null;
}

export interface DependencyPlan {
    root: {
        provider: ProviderKey;
        project: AddonSummary;
        version: AddonVersion;
        already_installed: boolean;
    };
    dependencies: DependencyPlanItem[];
    conflicts: Array<{
        project_id: string;
        name: string;
        reason: string;
    }>;
}

export interface InstalledAddon {
    id: number;
    provider: ProviderKey | 'manual';
    external_id: string | null;
    external_version_id: string | null;
    addon_type: 'plugin' | 'mod' | 'datapack' | 'modpack';
    name: string;
    slug: string | null;
    author: string | null;
    icon_url: string | null;
    version_number: string;
    file_path: string;
    enabled: boolean;
    source_url: string | null;
    modpack_id: string | null;
    has_update: boolean;
    latest_version: AddonVersion | null;
    updated_at: string | null;
}

export interface ModpackJobStatus {
    job_id: string;
    status: 'queued' | 'running' | 'completed' | 'failed';
    percent: number;
    message: string;
    warnings: string[];
    updated_at: string;
}

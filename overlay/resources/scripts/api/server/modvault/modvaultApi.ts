import http from '@/api/http';
import {
    AddonSummary,
    AddonVersion,
    DependencyPlan,
    InstalledAddon,
    ModpackJobStatus,
    ProviderKey,
    ServerEnvironment,
} from './types';

const base = (uuid: string) => `/api/client/servers/${uuid}/modvault`;

export async function getEnvironment(uuid: string): Promise<{
    environment: ServerEnvironment;
    enabled_providers: ProviderKey[];
}> {
    const { data } = await http.get(`${base(uuid)}/environment`);
    return data;
}

export async function searchAddons(
    uuid: string,
    params: {
        q?: string;
        provider: ProviderKey;
        loader?: string;
        mc_version?: string;
        category?: string;
        sort?: 'downloads' | 'relevance' | 'updated' | 'newest';
        project_type?: 'plugin' | 'mod' | 'datapack' | 'modpack';
        page?: number;
    }
): Promise<{ items: AddonSummary[]; total: number; page: number; page_size: number }> {
    const { data } = await http.get(`${base(uuid)}/search`, { params });
    return data;
}

export async function getAddonVersions(
    uuid: string,
    provider: ProviderKey,
    projectId: string,
    loader?: string,
    mcVersion?: string
): Promise<AddonVersion[]> {
    const { data } = await http.get(
        `${base(uuid)}/projects/${provider}/${encodeURIComponent(projectId)}/versions`,
        { params: { loader, mc_version: mcVersion } }
    );
    return data.versions;
}

export async function resolveDependencies(
    uuid: string,
    payload: {
        provider: ProviderKey;
        project_id: string;
        version_id: string;
        loader?: string;
        mc_version?: string;
    }
): Promise<DependencyPlan> {
    const { data } = await http.post(`${base(uuid)}/resolve-dependencies`, payload);
    return data;
}

export async function installAddon(
    uuid: string,
    payload: {
        provider: ProviderKey;
        project_id: string;
        version_id: string;
        loader?: string;
        mc_version?: string;
        install_dependencies: boolean;
        include_optional?: boolean;
    }
): Promise<{ installed: InstalledAddon[] }> {
    const { data } = await http.post(`${base(uuid)}/install`, payload);
    return data;
}

export async function getInstalledAddons(uuid: string): Promise<InstalledAddon[]> {
    const { data } = await http.get(`${base(uuid)}/installed`);
    return data.items;
}

export async function scanInstalledDirectory(
    uuid: string,
    directory?: string
): Promise<{ summary: { adopted: number; pruned: number }; items: InstalledAddon[] }> {
    const { data } = await http.post(`${base(uuid)}/installed/scan`, { directory });
    return data;
}

export async function checkAddonUpdates(
    uuid: string,
    loader?: string,
    mcVersion?: string
): Promise<InstalledAddon[]> {
    const { data } = await http.post(`${base(uuid)}/installed/check-updates`, {
        loader,
        mc_version: mcVersion,
    });
    return data.items;
}

export async function updateInstalledAddon(
    uuid: string,
    addonId: number,
    loader?: string,
    mcVersion?: string
): Promise<InstalledAddon> {
    const { data } = await http.post(`${base(uuid)}/installed/${addonId}/update`, {
        loader,
        mc_version: mcVersion,
    });
    return data.addon;
}

export async function toggleInstalledAddon(uuid: string, addonId: number): Promise<InstalledAddon> {
    const { data } = await http.post(`${base(uuid)}/installed/${addonId}/toggle`);
    return data.addon;
}

export async function removeInstalledAddon(uuid: string, addonId: number): Promise<void> {
    await http.delete(`${base(uuid)}/installed/${addonId}`);
}

export async function startModpackInstall(
    uuid: string,
    formData: FormData
): Promise<{ job_id: string }> {
    const { data } = await http.post(`${base(uuid)}/modpacks/install`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
}

export async function getModpackJobStatus(uuid: string, jobId: string): Promise<ModpackJobStatus> {
    const { data } = await http.get(`${base(uuid)}/modpacks/jobs/${jobId}`);
    return data;
}

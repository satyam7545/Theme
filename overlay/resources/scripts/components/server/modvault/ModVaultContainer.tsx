import React, { useCallback, useEffect, useState } from 'react';
import { ServerContext } from '@/state/server';
import {
    getAddonVersions,
    getEnvironment,
    getInstalledAddons,
    installAddon,
} from '@/api/server/modvault/modvaultApi';
import {
    AddonSummary,
    InstalledAddon,
    ProviderKey,
    ServerEnvironment,
} from '@/api/server/modvault/types';
import { BrowseCatalog } from './BrowseCatalog';
import { EnvironmentStrip } from './EnvironmentStrip';
import { InstalledManager } from './InstalledManager';
import { ModpackInstaller } from './ModpackInstaller';
import { VersionDependencyModal } from './VersionDependencyModal';
import './modvault.css';

type Tab = 'browse' | 'installed' | 'modpacks';

export const ModVaultContainer: React.FC = () => {
    const uuid = ServerContext.useStoreState((state: { server: { data?: { uuid: string } } }) => state.server.data!.uuid);

    const [tab, setTab] = useState<Tab>('browse');
    const [environment, setEnvironment] = useState<ServerEnvironment | null>(null);
    const [enabledProviders, setEnabledProviders] = useState<ProviderKey[]>(['modrinth', 'hangar', 'spiget']);
    const [installed, setInstalled] = useState<InstalledAddon[]>([]);
    const [selectedAddon, setSelectedAddon] = useState<AddonSummary | null>(null);
    const [queue, setQueue] = useState<AddonSummary[]>([]);
    const [installingQueue, setInstallingQueue] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadInitial = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [envRes, installedRes] = await Promise.all([
                getEnvironment(uuid),
                getInstalledAddons(uuid),
            ]);
            setEnvironment(envRes.environment);
            setEnabledProviders(envRes.enabled_providers);
            setInstalled(installedRes);
        } catch (err: any) {
            const msg = err?.response?.data?.errors?.[0]?.detail || err?.message || 'Failed to load ModVault environment.';
            setError(msg);
        } finally {
            setLoading(false);
        }
    }, [uuid]);

    useEffect(() => {
        loadInitial();
    }, [loadInitial]);

    const handleQueueToggle = useCallback((addon: AddonSummary) => {
        setQueue((prev) => {
            const exists = prev.some(
                (q) => q.provider === addon.provider && q.external_id === addon.external_id
            );
            return exists
                ? prev.filter((q) => !(q.provider === addon.provider && q.external_id === addon.external_id))
                : [...prev, addon];
        });
    }, []);

    const handleInstallQueue = async () => {
        if (!environment || queue.length === 0) return;
        setInstallingQueue(true);
        setError(null);
        try {
            const newlyInstalled: InstalledAddon[] = [];
            for (const addon of queue) {
                const versions = await getAddonVersions(
                    uuid,
                    addon.provider,
                    addon.external_id,
                    environment.loader,
                    environment.mc_version ?? undefined
                );
                const latest = versions[0];
                if (!latest) continue;
                const res = await installAddon(uuid, {
                    provider: addon.provider,
                    project_id: addon.external_id,
                    version_id: latest.version_id,
                    loader: environment.loader,
                    mc_version: environment.mc_version ?? undefined,
                    install_dependencies: true,
                });
                newlyInstalled.push(...res.installed);
            }
            setInstalled((prev) => [...prev, ...newlyInstalled]);
            setQueue([]);
        } catch (err: any) {
            const msg = err?.response?.data?.errors?.[0]?.detail || err?.message || 'Failed to install queued addons.';
            setError(msg);
        } finally {
            setInstallingQueue(false);
        }
    };

    if (loading) {
        return (
            <div className="mv-shell text-xs text-[#8b9ab0]">
                Loading ModVault environment...
            </div>
        );
    }

    if (!environment) {
        return (
            <div className="mv-shell space-y-3">
                <div
                    className="rounded-lg px-4 py-3 text-sm text-rose-200 flex flex-wrap items-center justify-between gap-3"
                    style={{
                        backgroundColor: 'rgba(244, 63, 94, 0.14)',
                        border: '1px solid rgba(244, 63, 94, 0.38)',
                    }}
                >
                    <span>{error || 'Unable to load ModVault environment.'}</span>
                    <button
                        type="button"
                        onClick={loadInitial}
                        className="mv-focusable px-3 py-1.5 rounded text-xs font-medium text-white bg-rose-600/80 hover:bg-rose-500 cursor-pointer"
                    >
                        Retry
                    </button>
                </div>
            </div>
        );
    }

    const updateCount = installed.filter((i) => i.has_update).length;
    const queuedIds = new Set(queue.map((q) => `${q.provider}:${q.external_id}`));

    return (
        <div className="mv-shell">
            {error && (
                <div
                    className="mb-4 rounded-lg px-4 py-3 text-xs text-rose-200 flex items-center justify-between gap-3"
                    style={{
                        backgroundColor: 'rgba(244, 63, 94, 0.14)',
                        border: '1px solid rgba(244, 63, 94, 0.38)',
                    }}
                >
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={() => setError(null)}
                        className="mv-focusable px-2 py-0.5 rounded text-rose-100 hover:bg-white/10 cursor-pointer"
                    >
                        Dismiss
                    </button>
                </div>
            )}
            <EnvironmentStrip
                environment={environment}
                installedCount={installed.length}
                updateCount={updateCount}
                onOverrideChange={(loader, mcVersion) =>
                    setEnvironment({
                        ...environment,
                        loader,
                        mc_version: mcVersion || null,
                        target_directory: ['fabric', 'forge', 'neoforge', 'quilt'].includes(loader)
                            ? '/mods'
                            : '/plugins',
                        addon_type: ['fabric', 'forge', 'neoforge', 'quilt'].includes(loader)
                            ? 'mod'
                            : 'plugin',
                        auto_detected: false,
                    })
                }
            />

            <div className="flex items-center gap-2 border-b border-[#232c3d] pb-3 mb-4">
                {(
                    [
                        ['browse', 'Browse'],
                        ['installed', `Installed (${installed.length})`],
                        ['modpacks', 'Modpacks'],
                    ] as Array<[Tab, string]>
                ).map(([key, label]) => (
                    <button
                        key={key}
                        type="button"
                        onClick={() => setTab(key)}
                        className={`mv-focusable px-3.5 py-1.5 rounded text-xs font-medium cursor-pointer transition-colors ${
                            tab === key
                                ? 'bg-[#3b82f6] text-white'
                                : 'text-[#8b9ab0] hover:text-[#f1f5f9] hover:bg-[#141a24]'
                        }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            <div className={queue.length > 0 ? 'grid grid-cols-1 lg:grid-cols-4 gap-4' : ''}>
                <div key={tab} className={`mv-panel-enter ${queue.length > 0 ? 'lg:col-span-3' : ''}`}>
                    {tab === 'browse' && (
                        <BrowseCatalog
                            serverUuid={uuid}
                            environment={environment}
                            enabledProviders={enabledProviders}
                            installed={installed}
                            queuedIds={queuedIds}
                            onSelectAddon={setSelectedAddon}
                            onQueueToggle={handleQueueToggle}
                        />
                    )}
                    {tab === 'installed' && (
                        <InstalledManager
                            serverUuid={uuid}
                            environment={environment}
                            items={installed}
                            onItemsChange={setInstalled}
                        />
                    )}
                    {tab === 'modpacks' && (
                        <ModpackInstaller
                            serverUuid={uuid}
                            environment={environment}
                            onComplete={loadInitial}
                        />
                    )}
                </div>

                {queue.length > 0 && (
                    <aside className="mv-surface mv-drawer-enter p-4 h-fit space-y-3">
                        <div className="flex items-center justify-between">
                            <h3 className="text-xs font-semibold text-[#f1f5f9]">
                                Install queue ({queue.length})
                            </h3>
                            <button
                                type="button"
                                onClick={() => setQueue([])}
                                className="mv-focusable text-[11px] text-[#8b9ab0] hover:text-white cursor-pointer"
                            >
                                Clear
                            </button>
                        </div>
                        <ul className="space-y-1.5 text-xs">
                            {queue.map((q) => (
                                <li
                                    key={`${q.provider}:${q.external_id}`}
                                    className="flex items-center justify-between gap-2 mv-inset px-2.5 py-1.5"
                                >
                                    <span className="truncate text-[#cbd5e1]">{q.name}</span>
                                    <button
                                        type="button"
                                        onClick={() => handleQueueToggle(q)}
                                        className="text-[#8b9ab0] hover:text-white cursor-pointer"
                                    >
                                        Remove
                                    </button>
                                </li>
                            ))}
                        </ul>
                        <button
                            type="button"
                            disabled={installingQueue}
                            onClick={handleInstallQueue}
                            className="w-full mv-focusable px-3 py-2 rounded text-xs font-medium bg-[#3b82f6] hover:bg-[#2563eb] disabled:opacity-40 text-white cursor-pointer"
                        >
                            {installingQueue ? 'Installing queue...' : 'Install all'}
                        </button>
                    </aside>
                )}
            </div>

            {selectedAddon && (
                <VersionDependencyModal
                    serverUuid={uuid}
                    addon={selectedAddon}
                    environment={environment}
                    onClose={() => setSelectedAddon(null)}
                    onInstalled={(records) =>
                        setInstalled((prev) => {
                            const byPath = new Map(prev.map((p) => [p.file_path, p]));
                            records.forEach((r) => byPath.set(r.file_path, r));
                            return Array.from(byPath.values());
                        })
                    }
                />
            )}
        </div>
    );
};

export default ModVaultContainer;

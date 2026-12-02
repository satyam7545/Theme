import React, { useEffect, useState } from 'react';
import {
    getAddonVersions,
    installAddon,
    resolveDependencies,
} from '@/api/server/modvault/modvaultApi';
import {
    AddonSummary,
    AddonVersion,
    DependencyPlan,
    InstalledAddon,
    ServerEnvironment,
} from '@/api/server/modvault/types';

interface Props {
    serverUuid: string;
    addon: AddonSummary;
    environment: ServerEnvironment;
    onClose: () => void;
    onInstalled: (records: InstalledAddon[]) => void;
}

export const VersionDependencyModal: React.FC<Props> = ({
    serverUuid,
    addon,
    environment,
    onClose,
    onInstalled,
}) => {
    const [versions, setVersions] = useState<AddonVersion[]>([]);
    const [selectedVersionId, setSelectedVersionId] = useState<string>('');
    const [plan, setPlan] = useState<DependencyPlan | null>(null);
    const [installDeps, setInstallDeps] = useState(true);
    const [includeOptional, setIncludeOptional] = useState(false);
    const [loadingVersions, setLoadingVersions] = useState(true);
    const [resolving, setResolving] = useState(false);
    const [installing, setInstalling] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        setLoadingVersions(true);
        setError(null);

        getAddonVersions(
            serverUuid,
            addon.provider,
            addon.external_id,
            environment.loader,
            environment.mc_version ?? undefined
        )
            .then((list) => {
                if (cancelled) return;
                setVersions(list);
                if (list[0]) {
                    setSelectedVersionId(list[0].version_id);
                }
            })
            .catch((err) => {
                if (cancelled) return;
                setError(err?.response?.data?.message || 'Unable to load versions.');
            })
            .finally(() => {
                if (!cancelled) setLoadingVersions(false);
            });

        return () => {
            cancelled = true;
        };
    }, [serverUuid, addon.provider, addon.external_id, environment.loader, environment.mc_version]);

    useEffect(() => {
        if (!selectedVersionId) {
            setPlan(null);
            return;
        }
        let cancelled = false;
        setResolving(true);

        resolveDependencies(serverUuid, {
            provider: addon.provider,
            project_id: addon.external_id,
            version_id: selectedVersionId,
            loader: environment.loader,
            mc_version: environment.mc_version ?? undefined,
        })
            .then((res) => {
                if (!cancelled) setPlan(res);
            })
            .catch(() => {
                if (!cancelled) setPlan(null);
            })
            .finally(() => {
                if (!cancelled) setResolving(false);
            });

        return () => {
            cancelled = true;
        };
    }, [serverUuid, addon.provider, addon.external_id, selectedVersionId, environment.loader, environment.mc_version]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [onClose]);

    const selectedVersion = versions.find((v) => v.version_id === selectedVersionId);

    const handleInstall = async () => {
        if (!selectedVersionId) return;
        setInstalling(true);
        setError(null);

        try {
            const res = await installAddon(serverUuid, {
                provider: addon.provider,
                project_id: addon.external_id,
                version_id: selectedVersionId,
                loader: environment.loader,
                mc_version: environment.mc_version ?? undefined,
                install_dependencies: installDeps,
                include_optional: includeOptional,
            });
            onInstalled(res.installed);
            onClose();
        } catch (err: any) {
            setError(err?.response?.data?.message || err?.message || 'Installation failed.');
        } finally {
            setInstalling(false);
        }
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mv-modal-title"
            className="mv-backdrop-enter fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
        >
            <div className="mv-surface mv-modal-enter w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
                <div className="px-5 py-4 border-b border-[#232c3d] flex items-center justify-between">
                    <div>
                        <h2 id="mv-modal-title" className="text-base font-semibold text-[#f1f5f9]">
                            {addon.name}
                        </h2>
                        <p className="text-xs text-[#8b9ab0]">
                            Select a version for {environment.loader} {environment.mc_version || ''}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close modal"
                        className="mv-focusable px-2.5 py-1 rounded text-xs text-[#8b9ab0] hover:text-white cursor-pointer"
                    >
                        Close
                    </button>
                </div>

                <div className="p-5 overflow-y-auto space-y-4">
                    {error && (
                        <div
                            role="alert"
                            className="px-3 py-2 rounded text-xs border"
                            style={{
                                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                                borderColor: 'rgba(239, 68, 68, 0.4)',
                                color: '#fca5a5',
                            }}
                        >
                            {error}
                        </div>
                    )}

                    {loadingVersions ? (
                        <div className="text-xs text-[#8b9ab0]">Loading compatible versions...</div>
                    ) : versions.length === 0 ? (
                        <div className="text-xs text-[#8b9ab0]">
                            No versions match {environment.loader} {environment.mc_version || ''}. Try changing the server environment override.
                        </div>
                    ) : (
                        <div>
                            <label htmlFor="mv-version-select" className="block text-xs text-[#8b9ab0] mb-1.5">
                                Version
                            </label>
                            <select
                                id="mv-version-select"
                                value={selectedVersionId}
                                onChange={(e) => setSelectedVersionId(e.target.value)}
                                className="w-full mv-inset mv-focusable mv-mono px-3 py-2 text-xs text-[#f1f5f9]"
                            >
                                {versions.map((v) => (
                                    <option key={v.version_id} value={v.version_id}>
                                        {v.version_number} ({v.version_type})
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {selectedVersion?.manual_download_required && (
                        <div
                            className="p-3 rounded text-xs border"
                            style={{
                                backgroundColor: 'rgba(245, 158, 11, 0.12)',
                                borderColor: 'rgba(245, 158, 11, 0.35)',
                                color: '#fcd34d',
                            }}
                        >
                            This resource uses an external download link on SpigotMC and cannot be fetched directly.{' '}
                            <a
                                href={selectedVersion.external_url || addon.source_url}
                                target="_blank"
                                rel="noreferrer"
                                className="underline font-medium"
                            >
                                Open download page
                            </a>
                        </div>
                    )}

                    {resolving && <div className="text-xs text-[#8b9ab0]">Checking dependencies...</div>}

                    {plan && plan.conflicts.length > 0 && (
                        <div
                            className="p-3 rounded text-xs border space-y-1"
                            style={{
                                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                                borderColor: 'rgba(239, 68, 68, 0.4)',
                                color: '#fca5a5',
                            }}
                        >
                            <div className="font-semibold">Conflicts detected</div>
                            {plan.conflicts.map((c) => (
                                <div key={c.project_id}>
                                    {c.name}: {c.reason}
                                </div>
                            ))}
                        </div>
                    )}

                    {plan && plan.dependencies.length > 0 && (
                        <div className="mv-inset p-3 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-medium text-[#f1f5f9]">
                                    Dependencies ({plan.dependencies.length})
                                </span>
                                <label className="flex items-center gap-1.5 text-xs text-[#cbd5e1] cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={installDeps}
                                        onChange={(e) => setInstallDeps(e.target.checked)}
                                    />
                                    Install required automatically
                                </label>
                            </div>

                            <ul className="space-y-1.5">
                                {plan.dependencies.map((dep) => (
                                    <li key={dep.project_id} className="flex items-center justify-between text-xs">
                                        <span className="text-[#cbd5e1]">
                                            {dep.name}{' '}
                                            <span className="text-[#8b9ab0]">({dep.dependency_type})</span>
                                        </span>
                                        <span className="mv-mono text-[11px] text-[#8b9ab0]">
                                            {dep.status === 'already_installed'
                                                ? `installed (${dep.installed_version})`
                                                : dep.status === 'to_install'
                                                ? dep.version?.version_number
                                                : 'manual'}
                                        </span>
                                    </li>
                                ))}
                            </ul>

                            {plan.dependencies.some((d) => d.dependency_type === 'optional') && (
                                <label className="flex items-center gap-1.5 text-xs text-[#8b9ab0] pt-1 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={includeOptional}
                                        onChange={(e) => setIncludeOptional(e.target.checked)}
                                    />
                                    Also install optional dependencies
                                </label>
                            )}
                        </div>
                    )}
                </div>

                <div className="px-5 py-3 border-t border-[#232c3d] flex items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="mv-focusable px-3 py-1.5 rounded text-xs border border-[#232c3d] text-[#cbd5e1] cursor-pointer"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={
                            installing ||
                            !selectedVersionId ||
                            Boolean(selectedVersion?.manual_download_required) ||
                            Boolean(plan && plan.conflicts.length > 0)
                        }
                        onClick={handleInstall}
                        className="mv-focusable px-4 py-1.5 rounded text-xs font-medium bg-[#3b82f6] hover:bg-[#2563eb] disabled:opacity-40 text-white cursor-pointer"
                    >
                        {installing ? 'Installing...' : 'Install'}
                    </button>
                </div>
            </div>
        </div>
    );
};

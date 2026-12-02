import React, { useState } from 'react';
import {
    checkAddonUpdates,
    removeInstalledAddon,
    scanInstalledDirectory,
    toggleInstalledAddon,
    updateInstalledAddon,
} from '@/api/server/modvault/modvaultApi';
import { InstalledAddon, ServerEnvironment } from '@/api/server/modvault/types';

interface Props {
    serverUuid: string;
    environment: ServerEnvironment;
    items: InstalledAddon[];
    onItemsChange: (items: InstalledAddon[]) => void;
}

export const InstalledManager: React.FC<Props> = ({
    serverUuid,
    environment,
    items,
    onItemsChange,
}) => {
    const [busyId, setBusyId] = useState<number | null>(null);
    const [scanning, setScanning] = useState(false);
    const [checking, setChecking] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const formatError = (err: any, fallback: string) =>
        err?.response?.data?.message || err?.message || fallback;

    const handleScan = async () => {
        setScanning(true);
        setNotice(null);
        setError(null);
        try {
            const res = await scanInstalledDirectory(serverUuid, environment.target_directory);
            onItemsChange(res.items);
            setNotice(
                `Scanned ${environment.target_directory}: adopted ${res.summary.adopted}, removed ${res.summary.pruned} missing.`
            );
        } catch (err) {
            setError(formatError(err, 'Failed to scan directory.'));
        } finally {
            setScanning(false);
        }
    };

    const handleCheckUpdates = async () => {
        setChecking(true);
        setNotice(null);
        setError(null);
        try {
            const updated = await checkAddonUpdates(
                serverUuid,
                environment.loader,
                environment.mc_version ?? undefined
            );
            onItemsChange(updated);
            const count = updated.filter((u) => u.has_update).length;
            setNotice(count > 0 ? `${count} update(s) available.` : 'All tracked addons are up to date.');
        } catch (err) {
            setError(formatError(err, 'Failed to check for updates.'));
        } finally {
            setChecking(false);
        }
    };

    const handleToggle = async (addon: InstalledAddon) => {
        setBusyId(addon.id);
        setError(null);
        try {
            const updated = await toggleInstalledAddon(serverUuid, addon.id);
            onItemsChange(items.map((i) => (i.id === addon.id ? updated : i)));
        } catch (err) {
            setError(formatError(err, `Failed to toggle ${addon.name}.`));
        } finally {
            setBusyId(null);
        }
    };

    const handleUpdate = async (addon: InstalledAddon) => {
        setBusyId(addon.id);
        setError(null);
        try {
            const updated = await updateInstalledAddon(
                serverUuid,
                addon.id,
                environment.loader,
                environment.mc_version ?? undefined
            );
            onItemsChange(items.map((i) => (i.id === addon.id ? updated : i)));
        } catch (err) {
            setError(formatError(err, `Failed to update ${addon.name}.`));
        } finally {
            setBusyId(null);
        }
    };

    const handleRemove = async (addon: InstalledAddon) => {
        setBusyId(addon.id);
        setError(null);
        try {
            await removeInstalledAddon(serverUuid, addon.id);
            onItemsChange(items.filter((i) => i.id !== addon.id));
        } catch (err) {
            setError(formatError(err, `Failed to remove ${addon.name}.`));
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-[#8b9ab0]">
                    Managing files in <span className="mv-mono text-[#f1f5f9]">{environment.target_directory}</span>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        disabled={scanning}
                        onClick={handleScan}
                        className="mv-focusable px-3 py-1.5 rounded text-xs border border-[#232c3d] hover:border-[#324059] text-[#cbd5e1] cursor-pointer"
                    >
                        {scanning ? 'Scanning...' : 'Scan directory'}
                    </button>
                    <button
                        type="button"
                        disabled={checking}
                        onClick={handleCheckUpdates}
                        className="mv-focusable px-3 py-1.5 rounded text-xs font-medium bg-[#3b82f6] hover:bg-[#2563eb] text-white cursor-pointer"
                    >
                        {checking ? 'Checking...' : 'Check updates'}
                    </button>
                </div>
            </div>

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

            {notice && (
                <div className="mv-inset px-3 py-2 text-xs text-[#cbd5e1]">{notice}</div>
            )}

            {items.length === 0 ? (
                <div className="mv-surface p-8 text-center text-sm text-[#8b9ab0]">
                    No plugins or mods tracked yet. Browse the catalog or click Scan directory to adopt existing JARs.
                </div>
            ) : (
                <div className="mv-surface overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#232c3d] text-[#8b9ab0]">
                            <tr>
                                <th className="py-2.5 px-4 font-medium">Addon</th>
                                <th className="py-2.5 px-3 font-medium">Version</th>
                                <th className="py-2.5 px-3 font-medium">Source</th>
                                <th className="py-2.5 px-3 font-medium">State</th>
                                <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#232c3d]">
                            {items.map((addon) => (
                                <tr key={addon.id} className={!addon.enabled ? 'opacity-60' : ''}>
                                    <td className="py-3 px-4">
                                        <div className="font-medium text-[#f1f5f9]">{addon.name}</div>
                                        <div className="mv-mono text-[11px] text-[#8b9ab0]">{addon.file_path}</div>
                                    </td>
                                    <td className="py-3 px-3 mv-mono text-[#cbd5e1]">
                                        {addon.version_number}
                                        {addon.has_update && addon.latest_version && (
                                            <span className="ml-2 text-[#fbbf24]">
                                                (new: {addon.latest_version.version_number})
                                            </span>
                                        )}
                                    </td>
                                    <td className="py-3 px-3 mv-mono text-[#8b9ab0]">{addon.provider}</td>
                                    <td className="py-3 px-3">
                                        <span
                                            className="mv-mono px-2 py-0.5 rounded text-[11px]"
                                            style={{
                                                backgroundColor: addon.enabled
                                                    ? 'rgba(16, 185, 129, 0.14)'
                                                    : 'rgba(148, 163, 184, 0.14)',
                                                color: addon.enabled ? '#34d399' : '#94a3b8',
                                            }}
                                        >
                                            {addon.enabled ? 'Enabled' : 'Disabled'}
                                        </span>
                                    </td>
                                    <td className="py-3 px-4 text-right space-x-2">
                                        {addon.has_update && (
                                            <button
                                                type="button"
                                                disabled={busyId === addon.id}
                                                onClick={() => handleUpdate(addon)}
                                                className="mv-focusable px-2.5 py-1 rounded bg-[#f59e0b] text-[#0c1017] font-medium cursor-pointer"
                                            >
                                                Update
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            disabled={busyId === addon.id}
                                            onClick={() => handleToggle(addon)}
                                            className="mv-focusable px-2.5 py-1 rounded border border-[#232c3d] text-[#cbd5e1] cursor-pointer"
                                        >
                                            {addon.enabled ? 'Disable' : 'Enable'}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={busyId === addon.id}
                                            onClick={() => handleRemove(addon)}
                                            className="mv-focusable px-2.5 py-1 rounded border border-[#7f1d1d] text-[#fca5a5] cursor-pointer"
                                        >
                                            Remove
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

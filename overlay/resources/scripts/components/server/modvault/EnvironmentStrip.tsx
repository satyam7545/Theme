import React, { useState } from 'react';
import { ServerEnvironment } from '@/api/server/modvault/types';

interface Props {
    environment: ServerEnvironment;
    installedCount: number;
    updateCount: number;
    onOverrideChange: (loader: string, mcVersion: string) => void;
}

const LOADERS = [
    'paper',
    'purpur',
    'spigot',
    'velocity',
    'bungeecord',
    'fabric',
    'forge',
    'neoforge',
    'quilt',
];

export const EnvironmentStrip: React.FC<Props> = ({
    environment,
    installedCount,
    updateCount,
    onOverrideChange,
}) => {
    const [editing, setEditing] = useState(false);
    const [loader, setLoader] = useState(environment.loader);
    const [mcVersion, setMcVersion] = useState(environment.mc_version ?? '');

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        onOverrideChange(loader, mcVersion.trim());
        setEditing(false);
    };

    return (
        <div className="mv-surface px-4 py-3 mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                    <span className="text-xs text-[#8b9ab0]">Loader</span>
                    <span className="mv-mono mv-inset px-2 py-0.5 text-xs font-medium text-[#f1f5f9]">
                        {environment.loader}
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-xs text-[#8b9ab0]">Minecraft</span>
                    <span className="mv-mono mv-inset px-2 py-0.5 text-xs font-medium text-[#f1f5f9]">
                        {environment.mc_version || 'any'}
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-xs text-[#8b9ab0]">Target</span>
                    <span className="mv-mono text-xs text-[#8b9ab0]">
                        {environment.target_directory}
                    </span>
                </div>
                <button
                    type="button"
                    onClick={() => setEditing((v) => !v)}
                    className="mv-focusable text-xs text-[#60a5fa] hover:text-[#93c5fd] underline cursor-pointer"
                >
                    {editing ? 'Cancel' : 'Change'}
                </button>
            </div>

            <div className="flex items-center gap-4 text-xs">
                <span className="text-[#8b9ab0]">
                    Installed: <strong className="mv-mono text-[#f1f5f9]">{installedCount}</strong>
                </span>
                {updateCount > 0 && (
                    <span
                        className="mv-mono px-2 py-0.5 rounded font-medium"
                        style={{
                            backgroundColor: 'rgba(245, 158, 11, 0.14)',
                            color: '#fbbf24',
                            border: '1px solid rgba(245, 158, 11, 0.35)',
                        }}
                    >
                        {updateCount} update{updateCount === 1 ? '' : 's'} ready
                    </span>
                )}
            </div>

            {editing && (
                <form onSubmit={handleSave} className="w-full pt-2 mt-1 border-t border-[#232c3d] flex flex-wrap items-end gap-3">
                    <div>
                        <label htmlFor="mv-env-loader" className="block text-xs text-[#8b9ab0] mb-1">
                            Loader
                        </label>
                        <select
                            id="mv-env-loader"
                            value={loader}
                            onChange={(e) => setLoader(e.target.value)}
                            className="mv-inset mv-focusable px-2.5 py-1.5 text-xs text-[#f1f5f9]"
                        >
                            {LOADERS.map((l) => (
                                <option key={l} value={l}>
                                    {l}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="mv-env-version" className="block text-xs text-[#8b9ab0] mb-1">
                            Minecraft version
                        </label>
                        <input
                            id="mv-env-version"
                            type="text"
                            placeholder="1.21.4"
                            value={mcVersion}
                            onChange={(e) => setMcVersion(e.target.value)}
                            className="mv-inset mv-focusable mv-mono px-2.5 py-1.5 text-xs text-[#f1f5f9] w-28"
                        />
                    </div>
                    <button
                        type="submit"
                        className="mv-focusable px-3 py-1.5 rounded text-xs font-medium bg-[#3b82f6] hover:bg-[#2563eb] text-white cursor-pointer"
                    >
                        Apply
                    </button>
                </form>
            )}
        </div>
    );
};

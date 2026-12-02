import React, { useEffect, useState } from 'react';
import {
    getAddonVersions,
    getModpackJobStatus,
    searchAddons,
    startModpackInstall,
} from '@/api/server/modvault/modvaultApi';
import { AddonSummary, ModpackJobStatus, ServerEnvironment } from '@/api/server/modvault/types';

interface Props {
    serverUuid: string;
    environment: ServerEnvironment;
    onComplete: () => void;
}

export const ModpackInstaller: React.FC<Props> = ({
    serverUuid,
    environment,
    onComplete,
}) => {
    const [query, setQuery] = useState('');
    const [packs, setPacks] = useState<AddonSummary[]>([]);
    const [file, setFile] = useState<File | null>(null);
    const [cleanInstall, setCleanInstall] = useState(false);
    const [job, setJob] = useState<ModpackJobStatus | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        searchAddons(serverUuid, {
            q: query,
            provider: 'modrinth',
            loader: environment.loader,
            project_type: 'modpack',
            sort: 'downloads',
            page: 1,
        })
            .then((res) => setPacks(res.items.slice(0, 6)))
            .catch(() => setPacks([]));
    }, [serverUuid, query, environment.loader]);

    useEffect(() => {
        if (!job || job.status === 'completed' || job.status === 'failed') {
            return;
        }
        const timer = setInterval(async () => {
            try {
                const status = await getModpackJobStatus(serverUuid, job.job_id);
                setJob(status);
                if (status.status === 'completed') {
                    onComplete();
                }
            } catch {
                clearInterval(timer);
            }
        }, 1500);
        return () => clearInterval(timer);
    }, [serverUuid, job, onComplete]);

    const installModrinthPack = async (pack: AddonSummary) => {
        setSubmitting(true);
        setError(null);
        try {
            const versions = await getAddonVersions(serverUuid, 'modrinth', pack.external_id);
            const latest = versions[0];
            if (!latest) {
                throw new Error('No downloadable version found for this modpack.');
            }
            const form = new FormData();
            form.append('provider', 'modrinth');
            form.append('project_id', pack.external_id);
            form.append('version_id', latest.version_id);
            form.append('clean_install', cleanInstall ? '1' : '0');
            const { job_id } = await startModpackInstall(serverUuid, form);
            setJob({
                job_id,
                status: 'queued',
                percent: 0,
                message: 'Queued modpack installation...',
                warnings: [],
                updated_at: new Date().toISOString(),
            });
        } catch (err: any) {
            setError(err?.response?.data?.message || err?.message || 'Failed to start modpack install.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleArchiveUpload = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!file) return;
        setSubmitting(true);
        setError(null);
        try {
            const form = new FormData();
            form.append('archive', file);
            form.append('clean_install', cleanInstall ? '1' : '0');
            const { job_id } = await startModpackInstall(serverUuid, form);
            setJob({
                job_id,
                status: 'queued',
                percent: 0,
                message: 'Queued archive extraction...',
                warnings: [],
                updated_at: new Date().toISOString(),
            });
        } catch (err: any) {
            setError(err?.response?.data?.message || err?.message || 'Upload failed.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-5">
            <div className="mv-surface p-4 space-y-3">
                <div className="text-sm font-medium text-[#f1f5f9]">Install mode</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <label className="mv-inset p-3 flex items-start gap-2.5 cursor-pointer">
                        <input
                            type="radio"
                            name="mv-pack-mode"
                            checked={!cleanInstall}
                            onChange={() => setCleanInstall(false)}
                            className="mt-0.5"
                        />
                        <div>
                            <div className="font-medium text-[#f1f5f9]">Merge with existing files</div>
                            <div className="text-[#8b9ab0]">Keeps current mods and overwrites matching configs.</div>
                        </div>
                    </label>
                    <label className="mv-inset p-3 flex items-start gap-2.5 cursor-pointer border border-[#7c2d12]">
                        <input
                            type="radio"
                            name="mv-pack-mode"
                            checked={cleanInstall}
                            onChange={() => setCleanInstall(true)}
                            className="mt-0.5"
                        />
                        <div>
                            <div className="font-medium text-[#fbbf24]">Clean install (backup & replace)</div>
                            <div className="text-[#8b9ab0]">
                                Moves existing <span className="mv-mono">/mods</span> to a timestamped backup folder before installing.
                            </div>
                        </div>
                    </label>
                </div>
            </div>

            {error && (
                <div
                    role="alert"
                    className="px-4 py-3 rounded text-xs border"
                    style={{
                        backgroundColor: 'rgba(239, 68, 68, 0.12)',
                        borderColor: 'rgba(239, 68, 68, 0.4)',
                        color: '#fca5a5',
                    }}
                >
                    {error}
                </div>
            )}

            {job && (
                <div className="mv-surface p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#f1f5f9]">{job.message}</span>
                        <span className="mv-mono text-[#8b9ab0]">{job.percent}%</span>
                    </div>
                    <div className="w-full h-2 rounded bg-[#090c12] overflow-hidden">
                        <div
                            className="h-full transition-all"
                            style={{
                                width: `${job.percent}%`,
                                backgroundColor: job.status === 'failed' ? '#ef4444' : '#3b82f6',
                            }}
                        />
                    </div>
                    {job.warnings.length > 0 && (
                        <ul className="text-xs text-[#fbbf24] list-disc pl-5 pt-1">
                            {job.warnings.map((w, i) => (
                                <li key={i}>{w}</li>
                            ))}
                        </ul>
                    )}
                </div>
            )}

            <form onSubmit={handleArchiveUpload} className="mv-surface p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div className="text-sm font-medium text-[#f1f5f9]">Upload .mrpack or CurseForge .zip</div>
                    <div className="text-xs text-[#8b9ab0]">Extracts overrides and installs Modrinth-hosted files automatically.</div>
                </div>
                <div className="flex items-center gap-2">
                    <input
                        type="file"
                        accept=".mrpack,.zip"
                        onChange={(e) => setFile(e.target.files?.[0] || null)}
                        className="text-xs text-[#cbd5e1]"
                    />
                    <button
                        type="submit"
                        disabled={!file || submitting}
                        className="mv-focusable px-4 py-1.5 rounded text-xs font-medium bg-[#3b82f6] hover:bg-[#2563eb] disabled:opacity-40 text-white cursor-pointer"
                    >
                        Upload & Install
                    </button>
                </div>
            </form>

            <div className="space-y-3">
                <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search Modrinth modpacks..."
                    className="w-full mv-inset mv-focusable px-3 py-2 text-sm text-[#f1f5f9] placeholder-[#64748b]"
                />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {packs.map((pack) => (
                        <div key={pack.external_id} className="mv-surface p-4 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <div className="text-sm font-semibold text-[#f1f5f9] truncate">{pack.name}</div>
                                <div className="text-xs text-[#8b9ab0] truncate">{pack.summary}</div>
                            </div>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => installModrinthPack(pack)}
                                className="mv-focusable px-3 py-1.5 rounded text-xs font-medium bg-[#3b82f6] hover:bg-[#2563eb] text-white shrink-0 cursor-pointer"
                            >
                                Install
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

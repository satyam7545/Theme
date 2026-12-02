import React, { useEffect, useState } from 'react';
import { searchAddons } from '@/api/server/modvault/modvaultApi';
import { AddonSummary, InstalledAddon, ProviderKey, ServerEnvironment } from '@/api/server/modvault/types';
import { AddonCard } from './AddonCard';

interface Props {
    serverUuid: string;
    environment: ServerEnvironment;
    enabledProviders: ProviderKey[];
    installed: InstalledAddon[];
    queuedIds: Set<string>;
    onSelectAddon: (addon: AddonSummary) => void;
    onQueueToggle: (addon: AddonSummary) => void;
}

export const BrowseCatalog: React.FC<Props> = ({
    serverUuid,
    environment,
    enabledProviders,
    installed,
    queuedIds,
    onSelectAddon,
    onQueueToggle,
}) => {
    const [provider, setProvider] = useState<ProviderKey>(enabledProviders[0] || 'modrinth');
    const [query, setQuery] = useState('');
    const [debouncedQuery, setDebouncedQuery] = useState('');
    const [sort, setSort] = useState<'downloads' | 'relevance' | 'updated' | 'newest'>('downloads');
    const [page, setPage] = useState(1);
    const [items, setItems] = useState<AddonSummary[]>([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const t = setTimeout(() => {
            setDebouncedQuery(query);
            setPage(1);
        }, 300);
        return () => clearTimeout(t);
    }, [query]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(null);

        searchAddons(serverUuid, {
            q: debouncedQuery,
            provider,
            loader: environment.loader,
            mc_version: environment.mc_version ?? undefined,
            sort,
            project_type: provider === 'modrinth' ? environment.addon_type : undefined,
            page,
        })
            .then((res) => {
                if (cancelled) return;
                setItems(res.items);
                setTotal(res.total);
            })
            .catch((err) => {
                if (cancelled) return;
                setError(err?.response?.data?.message || err?.message || 'Search failed. Try again or switch providers.');
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [serverUuid, debouncedQuery, provider, environment.loader, environment.mc_version, environment.addon_type, sort, page]);

    const installedKeys = new Set(installed.map((i) => `${i.provider}:${i.external_id}`));

    return (
        <div>
            <div className="flex flex-wrap items-center gap-3 mb-4">
                <div className="flex-1 min-w-[220px]">
                    <label htmlFor="mv-search-input" className="sr-only">
                        Search plugins and mods
                    </label>
                    <input
                        id="mv-search-input"
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={`Search ${environment.addon_type}s for ${environment.loader}...`}
                        className="w-full mv-inset mv-focusable px-3 py-2 text-sm text-[#f1f5f9] placeholder-[#64748b]"
                    />
                </div>

                <select
                    aria-label="Catalog provider"
                    value={provider}
                    onChange={(e) => {
                        setProvider(e.target.value as ProviderKey);
                        setPage(1);
                    }}
                    className="mv-inset mv-focusable px-3 py-2 text-xs text-[#f1f5f9]"
                >
                    {enabledProviders.map((p) => (
                        <option key={p} value={p}>
                            {p === 'modrinth' ? 'Modrinth' : p === 'hangar' ? 'Hangar' : 'Spiget'}
                        </option>
                    ))}
                </select>

                <select
                    aria-label="Sort results"
                    value={sort}
                    onChange={(e) => {
                        setSort(e.target.value as typeof sort);
                        setPage(1);
                    }}
                    className="mv-inset mv-focusable px-3 py-2 text-xs text-[#f1f5f9]"
                >
                    <option value="downloads">Most downloaded</option>
                    <option value="relevance">Relevance</option>
                    <option value="updated">Recently updated</option>
                    <option value="newest">Newest</option>
                </select>
            </div>

            {error && (
                <div
                    role="alert"
                    className="mb-4 px-4 py-3 rounded text-xs border"
                    style={{
                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                        borderColor: 'rgba(239, 68, 68, 0.4)',
                        color: '#fca5a5',
                    }}
                >
                    {error}
                </div>
            )}

            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3" aria-busy="true">
                    {Array.from({ length: 6 }).map((_, idx) => (
                        <div key={idx} className="mv-surface p-4 h-36 animate-pulse opacity-60" />
                    ))}
                </div>
            ) : items.length === 0 ? (
                <div className="mv-surface p-8 text-center text-sm text-[#8b9ab0]">
                    No matching {environment.addon_type}s found for {environment.loader}{' '}
                    {environment.mc_version || ''}. Try clearing your search or switching providers.
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {items.map((item, idx) => (
                        <AddonCard
                            key={`${item.provider}:${item.external_id}`}
                            addon={item}
                            index={idx}
                            isInstalled={installedKeys.has(`${item.provider}:${item.external_id}`)}
                            inQueue={queuedIds.has(`${item.provider}:${item.external_id}`)}
                            onSelect={onSelectAddon}
                            onQueueToggle={onQueueToggle}
                        />
                    ))}
                </div>
            )}

            {total > 20 && (
                <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#232c3d] text-xs text-[#8b9ab0]">
                    <span>
                        Page <strong className="mv-mono text-[#f1f5f9]">{page}</strong>
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            disabled={page <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            className="mv-focusable px-3 py-1 rounded border border-[#232c3d] disabled:opacity-40 cursor-pointer"
                        >
                            Previous
                        </button>
                        <button
                            type="button"
                            disabled={page * 20 >= total}
                            onClick={() => setPage((p) => p + 1)}
                            className="mv-focusable px-3 py-1 rounded border border-[#232c3d] disabled:opacity-40 cursor-pointer"
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

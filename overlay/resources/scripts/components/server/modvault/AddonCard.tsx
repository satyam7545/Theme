import React, { memo } from 'react';
import { AddonSummary } from '@/api/server/modvault/types';

interface Props {
    addon: AddonSummary;
    index?: number;
    isInstalled: boolean;
    inQueue: boolean;
    onSelect: (addon: AddonSummary) => void;
    onQueueToggle: (addon: AddonSummary) => void;
}

function formatDownloads(count: number): string {
    if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
    if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
    return String(count);
}

export const AddonCard: React.FC<Props> = memo(({
    addon,
    index = 0,
    isInstalled,
    inQueue,
    onSelect,
    onQueueToggle,
}) => {
    return (
        <article
            className="mv-surface mv-card mv-card-enter p-4 flex flex-col justify-between gap-3"
            style={{ '--mv-idx': index } as React.CSSProperties}
        >
            <div className="flex items-start gap-3">
                {addon.icon_url ? (
                    <img
                        src={addon.icon_url}
                        alt=""
                        className="w-11 h-11 rounded-md object-cover bg-[#090c12] shrink-0"
                        loading="lazy"
                    />
                ) : (
                    <div
                        aria-hidden="true"
                        className="w-11 h-11 rounded-md bg-[#090c12] border border-[#232c3d] flex items-center justify-center shrink-0 text-[#8b9ab0]"
                    >
                        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />
                        </svg>
                    </div>
                )}

                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#f1f5f9] truncate">
                            {addon.name}
                        </h3>
                        {isInstalled && (
                            <span
                                className="mv-mono text-[11px] px-1.5 py-0.5 rounded shrink-0"
                                style={{
                                    backgroundColor: 'rgba(16, 185, 129, 0.14)',
                                    color: '#34d399',
                                }}
                            >
                                Installed
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-[#8b9ab0] truncate">by {addon.author}</p>
                </div>
            </div>

            <p className="text-xs text-[#cbd5e1] line-clamp-2 leading-relaxed">
                {addon.summary || 'No description provided.'}
            </p>

            <div className="flex items-center justify-between pt-2 border-t border-[#232c3d] gap-2">
                <div className="flex items-center gap-2 text-xs text-[#8b9ab0]">
                    <span className="mv-mono">{formatDownloads(addon.downloads)} dl</span>
                    <span className="mv-inset px-1.5 py-0.5 text-[11px] mv-mono text-[#8b9ab0]">
                        {addon.provider}
                    </span>
                </div>

                <div className="flex items-center gap-1.5">
                    {!addon.external_only && (
                        <button
                            type="button"
                            onClick={() => onQueueToggle(addon)}
                            className="mv-focusable px-2.5 py-1 rounded text-xs border border-[#232c3d] hover:border-[#324059] text-[#cbd5e1] cursor-pointer"
                        >
                            {inQueue ? 'Queued' : 'Queue'}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => onSelect(addon)}
                        className="mv-focusable px-3 py-1 rounded text-xs font-medium bg-[#3b82f6] hover:bg-[#2563eb] text-white cursor-pointer"
                    >
                        {addon.external_only ? 'External' : 'Versions'}
                    </button>
                </div>
            </div>
        </article>
    );
});

AddonCard.displayName = 'AddonCard';

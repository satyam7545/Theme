import React from 'react';

const MC_COLORS: Record<string, { hex: string; name: string }> = {
    '0': { hex: '#000000', name: 'Black' },
    '1': { hex: '#0000AA', name: 'Dark Blue' },
    '2': { hex: '#00AA00', name: 'Dark Green' },
    '3': { hex: '#00AAAA', name: 'Dark Aqua' },
    '4': { hex: '#AA0000', name: 'Dark Red' },
    '5': { hex: '#AA00AA', name: 'Dark Purple' },
    '6': { hex: '#FFAA00', name: 'Gold' },
    '7': { hex: '#AAAAAA', name: 'Gray' },
    '8': { hex: '#555555', name: 'Dark Gray' },
    '9': { hex: '#5555FF', name: 'Blue' },
    a: { hex: '#55FF55', name: 'Green' },
    b: { hex: '#55FFFF', name: 'Aqua' },
    c: { hex: '#FF5555', name: 'Red' },
    d: { hex: '#FF55FF', name: 'Light Purple' },
    e: { hex: '#FFFF55', name: 'Yellow' },
    f: { hex: '#FFFFFF', name: 'White' },
};

interface Segment {
    text: string;
    color: string;
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strike: boolean;
}

export function parseMinecraftMotd(input: string): Segment[][] {
    const lines = input.split('\n').slice(0, 2);
    return lines.map((line) => {
        const segments: Segment[] = [];
        let color = '#AAAAAA';
        let bold = false;
        let italic = false;
        let underline = false;
        let strike = false;
        let buf = '';

        const flush = () => {
            if (buf.length > 0) {
                segments.push({ text: buf, color, bold, italic, underline, strike });
                buf = '';
            }
        };

        for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if ((ch === '§' || ch === '&') && i + 1 < line.length) {
                const code = line[i + 1].toLowerCase();
                if (MC_COLORS[code]) {
                    flush();
                    color = MC_COLORS[code].hex;
                    bold = false;
                    italic = false;
                    underline = false;
                    strike = false;
                    i++;
                    continue;
                }
                if (code === 'l') {
                    flush();
                    bold = true;
                    i++;
                    continue;
                }
                if (code === 'o') {
                    flush();
                    italic = true;
                    i++;
                    continue;
                }
                if (code === 'n') {
                    flush();
                    underline = true;
                    i++;
                    continue;
                }
                if (code === 'm') {
                    flush();
                    strike = true;
                    i++;
                    continue;
                }
                if (code === 'r') {
                    flush();
                    color = '#AAAAAA';
                    bold = false;
                    italic = false;
                    underline = false;
                    strike = false;
                    i++;
                    continue;
                }
                if (code === 'k') {
                    i++;
                    continue;
                }
            }
            buf += ch;
        }
        flush();
        return segments;
    });
}

interface Props {
    serverName: string;
    motd: string;
    maxPlayers: string;
    readOnly?: boolean;
    onInsertCode: (code: string) => void;
}

const QUICK_CODES = ['b', 'd', 'a', 'e', '6', 'c', 'f', '7', 'l', 'n', 'r'];

export const MotdPreviewCard: React.FC<Props> = ({ serverName, motd, maxPlayers, readOnly, onInsertCode }) => {
    const parsedLines = parseMinecraftMotd(motd || 'A Minecraft Server');

    return (
        <div
            className="rounded-xl p-4 border mb-5"
            style={{
                backgroundColor: 'rgba(9, 8, 23, 0.78)',
                borderColor: 'rgba(167, 139, 250, 0.22)',
            }}
        >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                    Live Multiplayer MOTD Preview
                </span>
                {!readOnly && (
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-neutral-400 mr-1">Insert:</span>
                        {QUICK_CODES.map((code) => {
                            const colorInfo = MC_COLORS[code];
                            const label = colorInfo ? `§${code}` : code === 'l' ? 'Bold' : code === 'n' ? 'Under' : 'Reset';
                            return (
                                <button
                                    key={code}
                                    type="button"
                                    title={colorInfo ? colorInfo.name : label}
                                    onClick={() => onInsertCode(`§${code}`)}
                                    className="px-2 py-0.5 rounded text-xs font-mono border transition-colors hover:border-cyan-400"
                                    style={{
                                        backgroundColor: 'rgba(22, 19, 44, 0.9)',
                                        borderColor: 'rgba(167, 139, 250, 0.25)',
                                        color: colorInfo ? colorInfo.hex : '#e2e8f0',
                                    }}
                                >
                                    {label}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            <div
                className="rounded-lg p-3.5 border font-mono text-sm"
                style={{
                    backgroundColor: '#111111',
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                }}
            >
                <div className="flex items-center justify-between mb-1">
                    <span className="text-white font-semibold truncate">{serverName || 'Minecraft Server'}</span>
                    <span className="text-xs text-neutral-400">0/{maxPlayers || '20'}</span>
                </div>
                <div className="space-y-0.5 leading-snug min-h-[2.4rem]">
                    {parsedLines.map((segments, idx) => (
                        <div key={idx} className="truncate">
                            {segments.length === 0 ? (
                                <span>&nbsp;</span>
                            ) : (
                                segments.map((seg, sIdx) => (
                                    <span
                                        key={sIdx}
                                        style={{
                                            color: seg.color,
                                            fontWeight: seg.bold ? 700 : 400,
                                            fontStyle: seg.italic ? 'italic' : 'normal',
                                            textDecoration: [
                                                seg.underline ? 'underline' : '',
                                                seg.strike ? 'line-through' : '',
                                            ]
                                                .filter(Boolean)
                                                .join(' '),
                                        }}
                                    >
                                        {seg.text}
                                    </span>
                                ))
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default MotdPreviewCard;

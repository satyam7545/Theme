import React, { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEye, faEyeSlash, faUndo } from '@fortawesome/free-solid-svg-icons';
import { PropertyDefinition } from '@/api/server/properties/propertiesSchema';

interface Props {
    definition: PropertyDefinition;
    value: string;
    isModified: boolean;
    readOnly: boolean;
    onChange: (key: string, value: string) => void;
    onReset: (key: string) => void;
}

export const PropertyFieldRow: React.FC<Props> = ({
    definition,
    value,
    isModified,
    readOnly,
    onChange,
    onReset,
}) => {
    const [showSecret, setShowSecret] = useState(false);
    const isBoolTrue = value.toLowerCase() === 'true';

    return (
        <div
            className="rounded-xl p-4 border transition-all duration-150 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            style={{
                backgroundColor: isModified ? 'rgba(34, 28, 66, 0.86)' : 'rgba(22, 19, 44, 0.74)',
                borderColor: isModified ? 'rgba(34, 211, 238, 0.45)' : 'rgba(167, 139, 250, 0.18)',
                backdropFilter: 'blur(14px)',
            }}
        >
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                    <label
                        htmlFor={`prop-${definition.key}`}
                        className="text-sm font-semibold text-gray-50 cursor-pointer"
                    >
                        {definition.label}
                    </label>
                    <code
                        className="text-xs px-2 py-0.5 rounded font-mono text-cyan-300 border"
                        style={{
                            backgroundColor: 'rgba(9, 8, 23, 0.75)',
                            borderColor: 'rgba(167, 139, 250, 0.2)',
                        }}
                    >
                        {definition.key}
                    </code>
                    {isModified && (
                        <span
                            className="text-[11px] font-medium px-2 py-0.5 rounded-full text-cyan-200 border"
                            style={{
                                backgroundColor: 'rgba(34, 211, 238, 0.14)',
                                borderColor: 'rgba(34, 211, 238, 0.4)',
                            }}
                        >
                            Modified
                        </span>
                    )}
                </div>
                <p className="text-xs text-neutral-300 leading-relaxed">{definition.description}</p>
            </div>

            <div className="flex items-center gap-2.5 sm:w-72 shrink-0 justify-end">
                {definition.type === 'boolean' && (
                    <button
                        id={`prop-${definition.key}`}
                        type="button"
                        role="switch"
                        aria-checked={isBoolTrue}
                        disabled={readOnly}
                        onClick={() => onChange(definition.key, isBoolTrue ? 'false' : 'true')}
                        className="relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-cyan-400 disabled:opacity-50"
                        style={{
                            width: '52px',
                            background: isBoolTrue
                                ? 'linear-gradient(135deg, #7c3aed 0%, #22d3ee 100%)'
                                : 'rgba(9, 8, 23, 0.85)',
                            borderColor: isBoolTrue ? 'rgba(34, 211, 238, 0.6)' : 'rgba(167, 139, 250, 0.28)',
                        }}
                    >
                        <span
                            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-150 ${
                                isBoolTrue ? 'translate-x-6' : 'translate-x-1'
                            }`}
                        />
                        <span className="sr-only">{isBoolTrue ? 'Enabled' : 'Disabled'}</span>
                    </button>
                )}

                {definition.type === 'select' && (
                    <select
                        id={`prop-${definition.key}`}
                        value={value}
                        disabled={readOnly}
                        onChange={(e) => onChange(definition.key, e.target.value)}
                        className="w-full rounded-lg px-3 py-2 text-sm border text-gray-50 disabled:opacity-60"
                    >
                        {(definition.options || []).map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                        {!(definition.options || []).some((o) => o.value === value) && value !== '' && (
                            <option value={value}>{value} (Custom)</option>
                        )}
                    </select>
                )}

                {definition.type === 'number' && (
                    <input
                        id={`prop-${definition.key}`}
                        type="number"
                        value={value}
                        min={definition.min}
                        max={definition.max}
                        disabled={readOnly}
                        onChange={(e) => onChange(definition.key, e.target.value)}
                        className="w-full rounded-lg px-3 py-2 text-sm border text-gray-50 font-mono disabled:opacity-60"
                    />
                )}

                {definition.type === 'password' && (
                    <div className="relative w-full">
                        <input
                            id={`prop-${definition.key}`}
                            type={showSecret ? 'text' : 'password'}
                            value={value}
                            disabled={readOnly}
                            placeholder="Leave blank if disabled"
                            onChange={(e) => onChange(definition.key, e.target.value)}
                            className="w-full rounded-lg pl-3 pr-9 py-2 text-sm border text-gray-50 font-mono disabled:opacity-60"
                        />
                        <button
                            type="button"
                            onClick={() => setShowSecret((v) => !v)}
                            aria-label={showSecret ? 'Hide password' : 'Show password'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-cyan-300"
                        >
                            <FontAwesomeIcon icon={showSecret ? faEyeSlash : faEye} />
                        </button>
                    </div>
                )}

                {(definition.type === 'text' || definition.type === 'motd') && (
                    <input
                        id={`prop-${definition.key}`}
                        type="text"
                        value={value}
                        disabled={readOnly}
                        placeholder={definition.placeholder || ''}
                        onChange={(e) => onChange(definition.key, e.target.value)}
                        className="w-full rounded-lg px-3 py-2 text-sm border text-gray-50 disabled:opacity-60"
                    />
                )}

                {isModified && !readOnly && (
                    <button
                        type="button"
                        title="Revert to saved value"
                        aria-label={`Reset ${definition.key}`}
                        onClick={() => onReset(definition.key)}
                        className="p-2 rounded-lg border text-neutral-300 hover:text-white hover:border-cyan-400 transition-colors shrink-0"
                        style={{
                            backgroundColor: 'rgba(9, 8, 23, 0.72)',
                            borderColor: 'rgba(167, 139, 250, 0.25)',
                        }}
                    >
                        <FontAwesomeIcon icon={faUndo} className="text-xs" />
                    </button>
                )}
            </div>
        </div>
    );
};

export default PropertyFieldRow;

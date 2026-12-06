import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faCheckCircle,
    faCode,
    faExclamationTriangle,
    faPlus,
    faRedo,
    faSave,
    faSearch,
    faSlidersH,
    faTrash,
} from '@fortawesome/free-solid-svg-icons';
import PageContentBlock from '@/components/elements/PageContentBlock';
import SpinnerOverlay from '@/components/elements/SpinnerOverlay';
import { Button } from '@/components/elements/button/index';
import { ServerContext } from '@/state/server';
import { usePermissions } from '@/plugins/usePermissions';
import getFileContents from '@/api/server/files/getFileContents';
import saveFileContents from '@/api/server/files/saveFileContents';
import { httpErrorToHuman } from '@/api/http';
import {
    buildDefaultProperties,
    ParsedPropertiesDocument,
    parseProperties,
    serializeProperties,
} from '@/api/server/properties/propertiesParser';
import {
    DEFAULT_PROPERTIES_MAP,
    PROPERTY_CATEGORIES,
    PROPERTY_SCHEMA_MAP,
    PropertyCategory,
    SERVER_PROPERTIES_SCHEMA,
} from '@/api/server/properties/propertiesSchema';
import MotdPreviewCard from '@/components/server/properties/MotdPreviewCard';
import PropertyFieldRow from '@/components/server/properties/PropertyFieldRow';

const TARGET_FILE = '/server.properties';

type CategoryFilter = 'all' | PropertyCategory | 'custom';

export const ServerPropertiesContainer: React.FC = () => {
    const serverId = ServerContext.useStoreState((state) => state.server.data!.id);
    const uuid = ServerContext.useStoreState((state) => state.server.data!.uuid);
    const serverName = ServerContext.useStoreState((state) => state.server.data!.name);
    const status = ServerContext.useStoreState((state) => state.status.value);
    const socketInstance = ServerContext.useStoreState((state) => state.socket.instance);

    const [canUpdate] = usePermissions(['file.update']);
    const [canRestart] = usePermissions(['control.restart']);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [fileMissing, setFileMissing] = useState(false);
    const [saveNotice, setSaveNotice] = useState<string | null>(null);
    const [showRestartPrompt, setShowRestartPrompt] = useState(false);
    const [restarting, setRestarting] = useState(false);

    const [doc, setDoc] = useState<ParsedPropertiesDocument | null>(null);
    const [values, setValues] = useState<Record<string, string>>({});
    const [removedKeys, setRemovedKeys] = useState<Set<string>>(new Set());

    const [search, setSearch] = useState('');
    const [category, setCategory] = useState<CategoryFilter>('all');
    const [modifiedOnly, setModifiedOnly] = useState(false);

    const [newCustomKey, setNewCustomKey] = useState('');
    const [newCustomValue, setNewCustomValue] = useState('');

    const loadProperties = useCallback(async () => {
        setLoading(true);
        setError(null);
        setFileMissing(false);
        try {
            const raw = await getFileContents(uuid, TARGET_FILE);
            const parsed = parseProperties(raw);
            setDoc(parsed);
            setValues({ ...parsed.values });
            setRemovedKeys(new Set());
        } catch (err: any) {
            const statusCode = err?.response?.status;
            if (statusCode === 404) {
                setFileMissing(true);
                setDoc(null);
                setValues({});
            } else {
                setError(httpErrorToHuman(err));
            }
        } finally {
            setLoading(false);
        }
    }, [uuid]);

    useEffect(() => {
        loadProperties();
    }, [loadProperties]);

    const originalValues = doc?.values || {};

    const modifiedKeys = useMemo(() => {
        const changed = new Set<string>();
        const allKeys = new Set([...Object.keys(originalValues), ...Object.keys(values)]);
        allKeys.forEach((key) => {
            if (removedKeys.has(key)) {
                if (key in originalValues) changed.add(key);
                return;
            }
            const orig = originalValues[key];
            const curr = values[key];
            if (orig === undefined) {
                const schemaDef = PROPERTY_SCHEMA_MAP[key];
                if (curr !== undefined && curr !== (schemaDef?.defaultValue ?? '')) {
                    changed.add(key);
                }
            } else if (curr !== orig) {
                changed.add(key);
            }
        });
        return changed;
    }, [originalValues, values, removedKeys]);

    const customKeys = useMemo(() => {
        return Object.keys(values).filter((key) => !(key in PROPERTY_SCHEMA_MAP) && !removedKeys.has(key));
    }, [values, removedKeys]);

    const filteredSchema = useMemo(() => {
        const q = search.trim().toLowerCase();
        return SERVER_PROPERTIES_SCHEMA.filter((def) => {
            if (category !== 'all' && category !== 'custom' && def.category !== category) {
                return false;
            }
            if (category === 'custom') {
                return false;
            }
            if (modifiedOnly && !modifiedKeys.has(def.key)) {
                return false;
            }
            if (!q) return true;
            return (
                def.key.toLowerCase().includes(q) ||
                def.label.toLowerCase().includes(q) ||
                def.description.toLowerCase().includes(q)
            );
        });
    }, [search, category, modifiedOnly, modifiedKeys]);

    const filteredCustomKeys = useMemo(() => {
        if (category !== 'all' && category !== 'custom') return [];
        const q = search.trim().toLowerCase();
        return customKeys.filter((key) => {
            if (modifiedOnly && !modifiedKeys.has(key)) return false;
            if (!q) return true;
            return key.toLowerCase().includes(q) || (values[key] || '').toLowerCase().includes(q);
        });
    }, [customKeys, category, search, modifiedOnly, modifiedKeys, values]);

    const handleChange = (key: string, nextVal: string) => {
        setSaveNotice(null);
        setValues((prev) => ({ ...prev, [key]: nextVal }));
        setRemovedKeys((prev) => {
            if (!prev.has(key)) return prev;
            const copy = new Set(prev);
            copy.delete(key);
            return copy;
        });
    };

    const handleResetKey = (key: string) => {
        setValues((prev) => {
            const copy = { ...prev };
            if (key in originalValues) {
                copy[key] = originalValues[key];
            } else {
                delete copy[key];
            }
            return copy;
        });
    };

    const handleDiscardAll = () => {
        setValues({ ...originalValues });
        setRemovedKeys(new Set());
        setSaveNotice(null);
    };

    const handleAddCustomProperty = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedKey = newCustomKey.trim();
        if (!trimmedKey) return;
        handleChange(trimmedKey, newCustomValue);
        setNewCustomKey('');
        setNewCustomValue('');
    };

    const handleRemoveCustomKey = (key: string) => {
        setRemovedKeys((prev) => new Set(prev).add(key));
        setValues((prev) => {
            const copy = { ...prev };
            delete copy[key];
            return copy;
        });
    };

    const handleCreateDefaultFile = async () => {
        setSaving(true);
        setError(null);
        try {
            const raw = buildDefaultProperties(DEFAULT_PROPERTIES_MAP);
            await saveFileContents(uuid, TARGET_FILE, raw);
            await loadProperties();
            setSaveNotice('Created default server.properties.');
        } catch (err: any) {
            setError(httpErrorToHuman(err));
        } finally {
            setSaving(false);
        }
    };

    const handleSave = async () => {
        if (!doc || !canUpdate) return;
        setSaving(true);
        setError(null);
        setSaveNotice(null);
        try {
            const payload = serializeProperties(doc, values, removedKeys);
            await saveFileContents(uuid, TARGET_FILE, payload);
            const refreshed = parseProperties(payload);
            setDoc(refreshed);
            setValues({ ...refreshed.values });
            setRemovedKeys(new Set());
            setSaveNotice('Saved server.properties successfully.');
            setShowRestartPrompt(status !== 'offline' && canRestart);
        } catch (err: any) {
            setError(httpErrorToHuman(err));
        } finally {
            setSaving(false);
        }
    };

    const handleRestartServer = () => {
        if (!socketInstance) return;
        setRestarting(true);
        socketInstance.send('set state', 'restart');
        setShowRestartPrompt(false);
        setSaveNotice('Server restart signal sent.');
        setTimeout(() => setRestarting(false), 1500);
    };

    const motdValue = values['motd'] ?? PROPERTY_SCHEMA_MAP['motd'].defaultValue;
    const maxPlayersValue = values['max-players'] ?? PROPERTY_SCHEMA_MAP['max-players'].defaultValue;

    return (
        <PageContentBlock title={'Server Properties'}>
            <SpinnerOverlay visible={loading} />

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
                <div>
                    <h1 className="text-2xl font-semibold text-gray-50 flex items-center gap-2.5">
                        <FontAwesomeIcon icon={faSlidersH} className="text-cyan-400" />
                        <span>server.properties Visual Editor</span>
                    </h1>
                    <p className="text-sm text-neutral-300 mt-1">
                        Configure Minecraft settings safely without breaking syntax or losing file comments.
                    </p>
                </div>
                <div className="flex items-center gap-2.5">
                    <Link
                        to={`/server/${serverId}/files/edit#/server.properties`}
                        className="px-3.5 py-2 rounded-lg text-xs font-medium text-neutral-200 border no-underline inline-flex items-center gap-2 hover:border-cyan-400 transition-colors"
                        style={{
                            backgroundColor: 'rgba(22, 19, 44, 0.82)',
                            borderColor: 'rgba(167, 139, 250, 0.25)',
                        }}
                    >
                        <FontAwesomeIcon icon={faCode} className="text-cyan-400" />
                        <span>Raw File View</span>
                    </Link>
                    <Button.Text size={Button.Sizes.Small} onClick={loadProperties} disabled={loading || saving}>
                        <FontAwesomeIcon icon={faRedo} className="mr-1.5" />
                        Reload
                    </Button.Text>
                </div>
            </div>

            {error && (
                <div
                    role="alert"
                    className="rounded-xl p-4 mb-5 border flex items-start gap-3 text-rose-100"
                    style={{
                        backgroundColor: 'rgba(244, 63, 94, 0.14)',
                        borderColor: 'rgba(244, 63, 94, 0.45)',
                    }}
                >
                    <FontAwesomeIcon icon={faExclamationTriangle} className="text-rose-400 mt-0.5 shrink-0" />
                    <div className="text-sm">{error}</div>
                </div>
            )}

            {saveNotice && (
                <div
                    role="status"
                    className="rounded-xl p-4 mb-5 border flex flex-wrap items-center justify-between gap-3 text-emerald-100"
                    style={{
                        backgroundColor: 'rgba(16, 185, 129, 0.14)',
                        borderColor: 'rgba(16, 185, 129, 0.45)',
                    }}
                >
                    <div className="flex items-center gap-2.5 text-sm">
                        <FontAwesomeIcon icon={faCheckCircle} className="text-emerald-400 shrink-0" />
                        <span>{saveNotice}</span>
                    </div>
                    {showRestartPrompt && (
                        <Button size={Button.Sizes.Small} onClick={handleRestartServer} disabled={restarting}>
                            Restart Server Now
                        </Button>
                    )}
                </div>
            )}

            {!loading && fileMissing && (
                <div
                    className="rounded-2xl p-8 border text-center"
                    style={{
                        backgroundColor: 'rgba(22, 19, 44, 0.78)',
                        borderColor: 'rgba(167, 139, 250, 0.22)',
                    }}
                >
                    <h2 className="text-lg font-semibold text-gray-50 mb-2">server.properties not found</h2>
                    <p className="text-sm text-neutral-300 max-w-md mx-auto mb-5">
                        This server does not have a <code>/server.properties</code> file yet. Start the server once or
                        generate a standard default configuration now.
                    </p>
                    {canUpdate && (
                        <Button onClick={handleCreateDefaultFile} disabled={saving}>
                            Create Default server.properties
                        </Button>
                    )}
                </div>
            )}

            {!loading && !fileMissing && doc && (
                <>
                    <MotdPreviewCard
                        serverName={serverName}
                        motd={motdValue}
                        maxPlayers={maxPlayersValue}
                        readOnly={!canUpdate}
                        onInsertCode={(code) => handleChange('motd', `${motdValue}${code}`)}
                    />

                    {/* Search & Filters */}
                    <div
                        className="rounded-xl p-3.5 border mb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                        style={{
                            backgroundColor: 'rgba(22, 19, 44, 0.74)',
                            borderColor: 'rgba(167, 139, 250, 0.18)',
                        }}
                    >
                        <div className="relative flex-1 max-w-md">
                            <FontAwesomeIcon
                                icon={faSearch}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 text-xs"
                            />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search keys, labels, or descriptions..."
                                className="w-full rounded-lg pl-9 pr-3 py-2 text-sm border text-gray-50"
                            />
                        </div>

                        <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={modifiedOnly}
                                onChange={(e) => setModifiedOnly(e.target.checked)}
                                className="rounded border-neutral-500 text-primary-500"
                            />
                            <span>Modified only ({modifiedKeys.size})</span>
                        </label>
                    </div>

                    {/* Category Tabs */}
                    <div className="flex flex-wrap gap-2 mb-5">
                        <button
                            type="button"
                            onClick={() => setCategory('all')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                                category === 'all' ? 'text-white' : 'text-neutral-300 hover:text-white'
                            }`}
                            style={{
                                background:
                                    category === 'all'
                                        ? 'linear-gradient(135deg, rgba(124, 58, 237, 0.55), rgba(34, 211, 238, 0.25))'
                                        : 'rgba(22, 19, 44, 0.74)',
                                borderColor:
                                    category === 'all' ? 'rgba(34, 211, 238, 0.55)' : 'rgba(167, 139, 250, 0.18)',
                            }}
                        >
                            All ({SERVER_PROPERTIES_SCHEMA.length + customKeys.length})
                        </button>
                        {PROPERTY_CATEGORIES.map((cat) => (
                            <button
                                key={cat.id}
                                type="button"
                                onClick={() => setCategory(cat.id)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                                    category === cat.id ? 'text-white' : 'text-neutral-300 hover:text-white'
                                }`}
                                style={{
                                    background:
                                        category === cat.id
                                            ? 'linear-gradient(135deg, rgba(124, 58, 237, 0.55), rgba(34, 211, 238, 0.25))'
                                            : 'rgba(22, 19, 44, 0.74)',
                                    borderColor:
                                        category === cat.id ? 'rgba(34, 211, 238, 0.55)' : 'rgba(167, 139, 250, 0.18)',
                                }}
                            >
                                {cat.label}
                            </button>
                        ))}
                        <button
                            type="button"
                            onClick={() => setCategory('custom')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                                category === 'custom' ? 'text-white' : 'text-neutral-300 hover:text-white'
                            }`}
                            style={{
                                background:
                                    category === 'custom'
                                        ? 'linear-gradient(135deg, rgba(124, 58, 237, 0.55), rgba(34, 211, 238, 0.25))'
                                        : 'rgba(22, 19, 44, 0.74)',
                                borderColor:
                                    category === 'custom' ? 'rgba(34, 211, 238, 0.55)' : 'rgba(167, 139, 250, 0.18)',
                            }}
                        >
                            Custom ({customKeys.length})
                        </button>
                    </div>

                    {/* Standard Properties */}
                    <div className="space-y-3 mb-8">
                        {filteredSchema.map((def) => (
                            <PropertyFieldRow
                                key={def.key}
                                definition={def}
                                value={values[def.key] ?? def.defaultValue}
                                isModified={modifiedKeys.has(def.key)}
                                readOnly={!canUpdate}
                                onChange={handleChange}
                                onReset={handleResetKey}
                            />
                        ))}
                    </div>

                    {/* Unknown / Custom Properties */}
                    {(category === 'all' || category === 'custom') && (
                        <div className="space-y-3 mb-24">
                            <h2 className="text-sm font-semibold uppercase tracking-wider text-indigo-300">
                                Custom &amp; Modded Properties ({filteredCustomKeys.length})
                            </h2>
                            {filteredCustomKeys.map((key) => (
                                <div
                                    key={key}
                                    className="rounded-xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                    style={{
                                        backgroundColor: 'rgba(22, 19, 44, 0.74)',
                                        borderColor: modifiedKeys.has(key)
                                            ? 'rgba(34, 211, 238, 0.45)'
                                            : 'rgba(167, 139, 250, 0.18)',
                                    }}
                                >
                                    <code className="text-sm font-mono text-cyan-300">{key}</code>
                                    <div className="flex items-center gap-2 sm:w-80">
                                        <input
                                            type="text"
                                            value={values[key] ?? ''}
                                            disabled={!canUpdate}
                                            onChange={(e) => handleChange(key, e.target.value)}
                                            className="w-full rounded-lg px-3 py-2 text-sm border text-gray-50"
                                        />
                                        {canUpdate && (
                                            <button
                                                type="button"
                                                aria-label={`Remove ${key}`}
                                                onClick={() => handleRemoveCustomKey(key)}
                                                className="p-2 rounded-lg border text-rose-300 hover:text-rose-100 hover:border-rose-400"
                                                style={{
                                                    backgroundColor: 'rgba(9, 8, 23, 0.72)',
                                                    borderColor: 'rgba(244, 63, 94, 0.35)',
                                                }}
                                            >
                                                <FontAwesomeIcon icon={faTrash} className="text-xs" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}

                            {canUpdate && (
                                <form
                                    onSubmit={handleAddCustomProperty}
                                    className="rounded-xl p-4 border flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
                                    style={{
                                        backgroundColor: 'rgba(9, 8, 23, 0.65)',
                                        borderColor: 'rgba(167, 139, 250, 0.18)',
                                    }}
                                >
                                    <input
                                        type="text"
                                        value={newCustomKey}
                                        onChange={(e) => setNewCustomKey(e.target.value)}
                                        placeholder="custom-property-key"
                                        className="flex-1 rounded-lg px-3 py-2 text-sm border text-gray-50 font-mono"
                                    />
                                    <input
                                        type="text"
                                        value={newCustomValue}
                                        onChange={(e) => setNewCustomValue(e.target.value)}
                                        placeholder="value"
                                        className="flex-1 rounded-lg px-3 py-2 text-sm border text-gray-50"
                                    />
                                    <Button.Text type="submit" size={Button.Sizes.Small} disabled={!newCustomKey.trim()}>
                                        <FontAwesomeIcon icon={faPlus} className="mr-1.5" />
                                        Add Key
                                    </Button.Text>
                                </form>
                            )}
                        </div>
                    )}

                    {/* Sticky Unsaved Changes Bar */}
                    {canUpdate && modifiedKeys.size > 0 && (
                        <div
                            className="fixed bottom-4 right-4 left-4 lg:left-[284px] z-30 rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3"
                            style={{
                                backgroundColor: 'rgba(16, 13, 34, 0.94)',
                                backdropFilter: 'blur(20px)',
                                borderColor: 'rgba(34, 211, 238, 0.5)',
                                boxShadow: '0 20px 50px -15px rgba(0, 0, 0, 0.85), 0 0 32px -14px rgba(124, 58, 237, 0.6)',
                            }}
                        >
                            <div className="text-sm text-gray-100">
                                <span className="font-semibold text-cyan-300">{modifiedKeys.size}</span> unsaved{' '}
                                {modifiedKeys.size === 1 ? 'change' : 'changes'} in <code>server.properties</code>
                            </div>
                            <div className="flex items-center gap-2.5">
                                <Button.Text size={Button.Sizes.Small} onClick={handleDiscardAll} disabled={saving}>
                                    Discard
                                </Button.Text>
                                <Button size={Button.Sizes.Small} onClick={handleSave} disabled={saving}>
                                    <FontAwesomeIcon icon={faSave} className="mr-1.5" />
                                    {saving ? 'Saving...' : 'Save Changes'}
                                </Button>
                            </div>
                        </div>
                    )}
                </>
            )}
        </PageContentBlock>
    );
};

export default ServerPropertiesContainer;

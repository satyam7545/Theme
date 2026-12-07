import React, { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faBars,
    faCalendarAlt,
    faClock,
    faCogs,
    faCubes,
    faDatabase,
    faExternalLinkAlt,
    faFolderOpen,
    faLayerGroup,
    faNetworkWired,
    faPlay,
    faSave,
    faSignOutAlt,
    faSlidersH,
    faTerminal,
    faTimes,
    faUser,
    faUsers,
    faWrench,
} from '@fortawesome/free-solid-svg-icons';
import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { useStoreState } from 'easy-peasy';
import { ApplicationStore } from '@/state';
import http from '@/api/http';
import SearchContainer from '@/components/dashboard/search/SearchContainer';
import SpinnerOverlay from '@/components/elements/SpinnerOverlay';
import Avatar from '@/components/Avatar';
import Can from '@/components/elements/Can';
import routes from '@/routers/routes';

interface Props {
    mode: 'dashboard' | 'server';
    serverName?: string;
    serverId?: string;
    to?: (path: string, url?: boolean) => string;
}

const routeIconMap: Record<string, IconDefinition> = {
    '/': faTerminal,
    '/files': faFolderOpen,
    '/modvault': faCubes,
    '/properties': faWrench,
    '/databases': faDatabase,
    '/schedules': faCalendarAlt,
    '/users': faUsers,
    '/backups': faSave,
    '/network': faNetworkWired,
    '/startup': faPlay,
    '/settings': faSlidersH,
    '/activity': faClock,
};

export const AuroraSidebar: React.FC<Props> = ({ mode, serverName, serverId, to }) => {
    const name = useStoreState((state: ApplicationStore) => state.settings.data!.name);
    const username = useStoreState((state: ApplicationStore) => state.user.data!.username);
    const rootAdmin = useStoreState((state: ApplicationStore) => state.user.data!.rootAdmin);

    const [mobileOpen, setMobileOpen] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setMobileOpen(false);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    useEffect(() => {
        if (!mobileOpen) return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = prevOverflow;
        };
    }, [mobileOpen]);

    const onTriggerLogout = () => {
        setIsLoggingOut(true);
        http.post('/auth/logout').finally(() => {
            // @ts-expect-error this is valid
            window.location = '/';
        });
    };

    const closeMobile = () => setMobileOpen(false);

    return (
        <>
            <SpinnerOverlay visible={isLoggingOut} />

            {/* Mobile top bar */}
            <header className="lg:hidden fixed top-0 inset-x-0 z-30 h-14 px-4 flex items-center justify-between Aurora-sidebar border-x-0 border-t-0">
                <div className="flex items-center gap-3 min-w-0">
                    <button
                        type="button"
                        aria-label="Open navigation"
                        onClick={() => setMobileOpen(true)}
                        className="Aurora-btn p-2 rounded-lg text-neutral-200 hover:bg-white/10"
                    >
                        <FontAwesomeIcon icon={faBars} />
                    </button>
                    <Link to="/" className="text-base font-semibold text-white truncate no-underline">
                        {serverName || name}
                    </Link>
                </div>
                <div className="flex-shrink-0 ml-2">
                    <SearchContainer />
                </div>
            </header>

            {/* Mobile backdrop */}
            {mobileOpen && (
                <div
                    className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
                    onClick={closeMobile}
                    aria-hidden="true"
                />
            )}

            {/* Docked floating left sidebar */}
            <aside
                aria-label="Primary navigation"
                className={`fixed top-3 bottom-3 left-3 z-50 w-[248px] rounded-2xl Aurora-sidebar flex flex-col justify-between p-3.5 transition-transform duration-200 lg:translate-x-0 ${
                    mobileOpen ? 'translate-x-0' : '-translate-x-[280px]'
                }`}
            >
                <div className="flex flex-col min-h-0 flex-1">
                    <div className="flex items-center justify-between px-2 pb-3 mb-3 border-b border-white/10">
                        <Link
                            to="/"
                            onClick={closeMobile}
                            className="text-lg font-semibold tracking-tight text-white no-underline truncate"
                        >
                            {name}
                        </Link>
                        <button
                            type="button"
                            aria-label="Close navigation"
                            onClick={closeMobile}
                            className="lg:hidden Aurora-btn p-1.5 rounded-lg text-neutral-400 hover:text-white"
                        >
                            <FontAwesomeIcon icon={faTimes} />
                        </button>
                    </div>

                    <div className="mb-3 px-1">
                        <SearchContainer />
                    </div>

                    <nav className="flex-1 overflow-y-auto Aurora-scroll space-y-1 pr-1">
                        <NavLink to="/" exact onClick={closeMobile} className="Aurora-nav-link">
                            <FontAwesomeIcon icon={faLayerGroup} className="w-4 text-center" />
                            <span>Servers</span>
                        </NavLink>
                        <NavLink to="/account" onClick={closeMobile} className="Aurora-nav-link">
                            <FontAwesomeIcon icon={faUser} className="w-4 text-center" />
                            <span>Account</span>
                        </NavLink>

                        {mode === 'dashboard' &&
                            routes.account
                                .filter((r) => !!r.name)
                                .map(({ path, name: label, exact = false }) => (
                                    <NavLink
                                        key={path}
                                        to={`/account/${path}`.replace('//', '/')}
                                        exact={exact}
                                        onClick={closeMobile}
                                        className="Aurora-nav-link pl-6 text-xs"
                                    >
                                        <span>{label}</span>
                                    </NavLink>
                                ))}

                        {mode === 'server' && to && (
                            <div className="pt-3 mt-3 border-t border-white/10 space-y-1">
                                {serverName && (
                                    <div className="px-2 pb-1 text-xs font-medium text-indigo-300 truncate">
                                        {serverName}
                                    </div>
                                )}
                                {routes.server
                                    .filter((route) => !!route.name)
                                    .map((route) => {
                                        const icon = routeIconMap[route.path] || faCubes;
                                        const link = (
                                            <NavLink
                                                key={route.path}
                                                to={to(route.path, true)}
                                                exact={route.exact}
                                                onClick={closeMobile}
                                                className="Aurora-nav-link"
                                            >
                                                <FontAwesomeIcon icon={icon} className="w-4 text-center" />
                                                <span>{route.name}</span>
                                            </NavLink>
                                        );

                                        return route.permission ? (
                                            <Can key={route.path} action={route.permission} matchAny>
                                                {link}
                                            </Can>
                                        ) : (
                                            link
                                        );
                                    })}
                                {rootAdmin && serverId && (
                                    <a
                                        href={`/admin/servers/view/${serverId}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="Aurora-nav-link"
                                    >
                                        <FontAwesomeIcon icon={faExternalLinkAlt} className="w-4 text-center" />
                                        <span>Admin View</span>
                                    </a>
                                )}
                            </div>
                        )}
                    </nav>
                </div>

                <div className="pt-3 mt-3 border-t border-white/10 space-y-1.5">
                    {rootAdmin && (
                        <a href="/admin" rel="noreferrer" className="Aurora-nav-link">
                            <FontAwesomeIcon icon={faCogs} className="w-4 text-center" />
                            <span>Admin Panel</span>
                        </a>
                    )}
                    <div className="flex items-center justify-between px-2 pt-1">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span className="flex items-center w-6 h-6 shrink-0">
                                <Avatar.User />
                            </span>
                            <span className="text-xs text-neutral-200 truncate">{username}</span>
                        </div>
                        <button
                            type="button"
                            onClick={onTriggerLogout}
                            aria-label="Sign out"
                            title="Sign out"
                            className="Aurora-btn p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faSignOutAlt} />
                        </button>
                    </div>
                </div>
            </aside>
        </>
    );
};

export default AuroraSidebar;

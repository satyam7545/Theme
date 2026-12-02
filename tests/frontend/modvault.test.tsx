import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EnvironmentStrip } from '../../overlay/resources/scripts/components/server/modvault/EnvironmentStrip';
import { AddonCard } from '../../overlay/resources/scripts/components/server/modvault/AddonCard';
import { InstalledManager } from '../../overlay/resources/scripts/components/server/modvault/InstalledManager';
import { AddonSummary, InstalledAddon, ServerEnvironment } from '../../overlay/resources/scripts/api/server/modvault/types';

const mockEnv: ServerEnvironment = {
    loader: 'paper',
    mc_version: '1.21.4',
    target_directory: '/plugins',
    addon_type: 'plugin',
    egg_name: 'Paper',
    auto_detected: true,
};

describe('ModVault Frontend Components', () => {
    it('renders EnvironmentStrip and allows loader override', () => {
        const onOverride = vi.fn();
        render(
            <EnvironmentStrip
                environment={mockEnv}
                installedCount={3}
                updateCount={1}
                onOverrideChange={onOverride}
            />
        );

        expect(screen.getByText('paper')).toBeInTheDocument();
        expect(screen.getByText('1.21.4')).toBeInTheDocument();
        expect(screen.getByText('1 update ready')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Change' }));
        fireEvent.change(screen.getByLabelText('Loader'), { target: { value: 'fabric' } });
        fireEvent.change(screen.getByLabelText('Minecraft version'), { target: { value: '1.21.1' } });
        fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

        expect(onOverride).toHaveBeenCalledWith('fabric', '1.21.1');
    });

    it('renders AddonCard with install state and queue toggle', () => {
        const addon: AddonSummary = {
            provider: 'modrinth',
            external_id: 'luckperms',
            slug: 'luckperms',
            name: 'LuckPerms',
            summary: 'A permissions plugin for Minecraft servers.',
            author: 'Luck',
            icon_url: null,
            downloads: 12400000,
            addon_type: 'plugin',
            categories: ['management'],
            source_url: 'https://modrinth.com/plugin/luckperms',
            updated_at: null,
        };

        const onSelect = vi.fn();
        const onQueue = vi.fn();

        render(
            <AddonCard
                addon={addon}
                isInstalled={true}
                inQueue={false}
                onSelect={onSelect}
                onQueueToggle={onQueue}
            />
        );

        expect(screen.getByText('LuckPerms')).toBeInTheDocument();
        expect(screen.getByText('Installed')).toBeInTheDocument();
        expect(screen.getByText('12.4M dl')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Queue' }));
        expect(onQueue).toHaveBeenCalledWith(addon);

        fireEvent.click(screen.getByRole('button', { name: 'Versions' }));
        expect(onSelect).toHaveBeenCalledWith(addon);
    });

    it('renders InstalledManager rows with update badge', () => {
        const installed: InstalledAddon[] = [
            {
                id: 1,
                provider: 'modrinth',
                external_id: 'vault',
                external_version_id: 'v1',
                addon_type: 'plugin',
                name: 'Vault',
                slug: 'vault',
                author: 'MilkBowl',
                icon_url: null,
                version_number: '1.7.3',
                file_path: '/plugins/Vault.jar',
                enabled: true,
                source_url: 'https://modrinth.com/plugin/vault',
                modpack_id: null,
                has_update: true,
                latest_version: {
                    provider: 'modrinth',
                    version_id: 'v2',
                    project_id: 'vault',
                    name: '1.7.4',
                    version_number: '1.7.4',
                    version_type: 'release',
                    changelog: '',
                    loaders: ['paper'],
                    game_versions: ['1.21.4'],
                    published_at: null,
                    downloads: 100,
                    file: null,
                    dependencies: [],
                    manual_download_required: false,
                },
                updated_at: null,
            },
        ];

        render(
            <InstalledManager
                serverUuid="srv-1"
                environment={mockEnv}
                items={installed}
                onItemsChange={vi.fn()}
            />
        );

        expect(screen.getByText('Vault')).toBeInTheDocument();
        expect(screen.getByText('/plugins/Vault.jar')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Update' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Disable' })).toBeInTheDocument();
    });
});

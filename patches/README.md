# Pterodactyl v1.11+ Core Integration Hooks

`scripts/install.sh` automatically injects the Laravel route hooks into `routes/api-client.php` and `routes/admin.php`.

## 1. Subuser Permissions (`app/Models/Permission.php`)

Add the `modvault` permission group to `Permission::$permissions`:

```php
'modvault' => [
    'description' => 'Manage plugins, mods, and modpacks via ModVault.',
    'keys' => [
        'read' => 'Allows viewing installed addons and browsing catalogs.',
        'install' => 'Allows installing plugins, mods, and modpacks.',
        'manage' => 'Allows updating, enabling/disabling, and removing installed addons.',
    ],
],
```

## 2. Server Router Tab (`resources/scripts/routers/routes.ts`)

Import `ModVaultContainer` and add it to `routes.server`:

```ts
import ModVaultContainer from '@/components/server/modvault/ModVaultContainer';

{
    path: '/modvault',
    permission: 'modvault.read',
    name: 'Plugins & Mods',
    component: ModVaultContainer,
},
```

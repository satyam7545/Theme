# ModVault + McNerds Aurora Theme for Pterodactyl Panel v1.11+

A production-ready **Plugin & Mod Installer (ModVault)** and **Aurora-inspired Aurora Theme** for Pterodactyl Panel v1.11+.

## Included

### 1. ModVault (Plugin, Mod & Modpack Installer)
- **Catalogs**: Search and install from **Modrinth**, **Hangar** (Paper, Velocity, Waterfall), and **Spiget** (SpigotMC).
- **Environment Detection**: Infers loader (`paper`, `purpur`, `spigot`, `velocity`, `bungeecord`, `fabric`, `forge`, `neoforge`, `quilt`) and Minecraft version from the server egg and variables, with manual override support.
- **Dependency Resolution**: Resolves required and optional dependencies before downloading and flags conflicts.
- **Installed Tracker**: Tracks installed JARs in MySQL, scans `/plugins` or `/mods` by SHA-1/SHA-512 hash to adopt manual uploads, checks for updates, toggles `.jar` ↔ `.jar.disabled`, and removes files cleanly.
- **Modpacks**: Installs Modrinth `.mrpack` and CurseForge `.zip` archives via queued jobs with an optional Clean Install backup.
- **Admin Controls**: Enable or disable providers, set per-egg loader overrides, and clear provider caches under **Admin → ModVault**.

### 2. McNerds Aurora Global Theme
- **Docked Floating Sidebar**: `248px` frosted-glass left sidebar on desktop and slide-in drawer on mobile.
- **Cosmic Aurora Palette**: Deep `#090817` canvas with layered violet, cyan, and rose radial glows, unified across Client Dashboard, Server pages, File Manager, Auth/Login, ModVault, and AdminLTE (`/admin`).

---

## Production Installation

Run on the server hosting Pterodactyl Panel (typically `/var/www/pterodactyl`):

```bash
git clone https://github.com/<your-username>/<your-repo>.git /tmp/modvault-suite
cd /tmp/modvault-suite
sudo bash install.sh --path /var/www/pterodactyl
```

### Installer Options
- `--path /var/www/pterodactyl` — Custom Pterodactyl directory.
- `--modvault-only` — Install only the ModVault plugin & mod installer.
- `--theme-only` — Install only the McNerds Aurora theme.
- `--skip-build` — Skip `yarn build:production`.

### Uninstall & Rollback

Core files are backed up automatically to `/var/www/pterodactyl/.modvault-suite-backups/<timestamp>/`. To restore them and remove ModVault + the theme:

```bash
sudo bash uninstall.sh --path /var/www/pterodactyl
```

Add `--purge-data` to also roll back the `modvault_installed_addons` and `modvault_settings` tables.

---

## Development & Tests

```bash
npm install
npm run typecheck
npm test
```

PHPUnit unit tests for the Laravel services live under `tests/Unit/` and can be run inside a Pterodactyl PHP environment with `vendor/bin/phpunit`.

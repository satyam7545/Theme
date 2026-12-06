# McNerds Aurora + ModVault

Custom dark theme, Minecraft plugin/mod installer, and `server.properties` visual editor for **Pterodactyl Panel v1.11+**.

> [!WARNING]
> **Use at your own risk.** Anyone is free to use, fork, or modify this repo, but I am a solo dev and this project was built with AI assistance. I am not responsible for broken panels, data loss, or downtime. Test on staging and back up your panel before running this on a live server.

---

## What's Inside

| Module | What it does |
| --- | --- |
| **McNerds Aurora Theme** | Docked frosted-glass sidebar (`248px` desktop, drawer on mobile), `#090817` cosmic dark palette, unified Client, File Manager, Console charts, Auth, and AdminLTE (`/admin`) styles. |
| **ModVault** | Install plugins, mods, datapacks, and `.mrpack` / `.zip` modpacks from **Modrinth**, **Hangar**, and **Spiget**. Auto-detects server loader/MC version, resolves dependencies, scans existing JARs by hash, toggles `.jar` ↔ `.jar.disabled`, and checks for updates. |
| **Server Properties GUI** | Visual editor for `server.properties` with category filters, live Minecraft `§` MOTD preview, custom key support, and an inline server restart prompt after saving. |

---

## Quick Install

Requires **Pterodactyl Panel v1.11+**, **PHP 8.1+**, **Node.js 18/20/22**, and **Yarn** on your panel host:

```bash
git clone https://github.com/satyam7545/Theme.git /tmp/modvault-suite
cd /tmp/modvault-suite
sudo bash install.sh --path /var/www/pterodactyl
```

### Installer Flags

| Flag | Effect |
| --- | --- |
| `--path <dir>` | Pterodactyl root directory (default: `/var/www/pterodactyl`) |
| `--modvault-only` | Install ModVault + `server.properties` editor only |
| `--theme-only` | Install the McNerds Aurora theme only |
| `--skip-build` | Skip `yarn build:production` |

### Rollback / Uninstall

`install.sh` backs up modified core files to `.modvault-suite-backups/<timestamp>/` before touching anything. To restore them and remove the addon:

```bash
sudo bash uninstall.sh --path /var/www/pterodactyl
```

Add `--purge-data` to also roll back the `modvault_installed_addons` and `modvault_settings` migrations.

---

## Local Checks

```bash
npm install
npm run typecheck
npm test
```

Laravel unit tests live in `tests/Unit/` and run inside a Pterodactyl PHP environment via `vendor/bin/phpunit`.

## License

[MIT](LICENSE)

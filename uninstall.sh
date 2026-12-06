#!/usr/bin/env bash
set -euo pipefail

PANEL_PATH="/var/www/pterodactyl"
PURGE_DATA=0
SKIP_BUILD=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --path)
      PANEL_PATH="$2"
      shift 2
      ;;
    --purge-data)
      PURGE_DATA=1
      shift
      ;;
    --skip-build)
      SKIP_BUILD=1
      shift
      ;;
    *)
      echo "Unknown option: $1"
      exit 1
      ;;
  esac
done

if [[ ! -f "$PANEL_PATH/artisan" ]]; then
  echo "Error: Pterodactyl panel not found at $PANEL_PATH"
  exit 1
fi

LATEST_BACKUP="$(ls -1dt "$PANEL_PATH/.modvault-suite-backups"/* 2>/dev/null | head -n1 || true)"
if [[ -n "$LATEST_BACKUP" ]]; then
  echo "==> Restoring core files from $LATEST_BACKUP"
  cp -r "$LATEST_BACKUP/." "$PANEL_PATH/"
fi

if [[ "$PURGE_DATA" -eq 1 ]]; then
  echo "==> Rolling back ModVault database migrations"
  (cd "$PANEL_PATH" && php artisan migrate:rollback --path=database/migrations/2026_12_02_000001_create_modvault_installed_addons_table.php --force || true)
  (cd "$PANEL_PATH" && php artisan migrate:rollback --path=database/migrations/2026_12_02_000002_create_modvault_settings_table.php --force || true)
fi

rm -rf \
  "$PANEL_PATH/app/Http/Controllers/Api/Client/Servers/ModVaultController.php" \
  "$PANEL_PATH/app/Http/Controllers/Admin/ModVaultController.php" \
  "$PANEL_PATH/app/Models/ModVault" \
  "$PANEL_PATH/app/Services/ModVault" \
  "$PANEL_PATH/app/Jobs/ModVault" \
  "$PANEL_PATH/resources/views/admin/modvault" \
  "$PANEL_PATH/resources/scripts/api/server/modvault" \
  "$PANEL_PATH/resources/scripts/components/server/modvault" \
  "$PANEL_PATH/resources/scripts/api/server/properties" \
  "$PANEL_PATH/resources/scripts/components/server/properties" \
  "$PANEL_PATH/resources/scripts/assets/nebula-theme.css" \
  "$PANEL_PATH/resources/scripts/components/NebulaSidebar.tsx" \
  "$PANEL_PATH/public/themes/pterodactyl/css/nebula-admin.css" \
  "$PANEL_PATH/routes/modvault-client.php" \
  "$PANEL_PATH/routes/modvault-admin.php" \
  "$PANEL_PATH/config/modvault.php"

(cd "$PANEL_PATH" && php artisan optimize:clear)

if [[ "$SKIP_BUILD" -eq 0 ]]; then
  (cd "$PANEL_PATH" && NODE_OPTIONS=--openssl-legacy-provider yarn build:production || yarn build:production)
fi

echo "==> Uninstall complete."

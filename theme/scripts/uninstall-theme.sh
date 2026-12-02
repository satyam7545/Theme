#!/usr/bin/env bash
set -euo pipefail

PANEL_PATH="/var/www/pterodactyl"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --path)
      PANEL_PATH="$2"
      shift 2
      ;;
    *)
      echo "Unknown option: $1"
      exit 1
      ;;
  esac
done

LATEST_BACKUP="$(ls -1dt "$PANEL_PATH/.nebula-theme-backups"/* 2>/dev/null | head -n1 || true)"
if [[ -n "$LATEST_BACKUP" ]]; then
  echo "Restoring core files from $LATEST_BACKUP..."
  cp -r "$LATEST_BACKUP/." "$PANEL_PATH/"
fi

rm -f \
  "$PANEL_PATH/resources/scripts/assets/nebula-theme.css" \
  "$PANEL_PATH/resources/scripts/components/NebulaSidebar.tsx" \
  "$PANEL_PATH/public/themes/pterodactyl/css/nebula-admin.css"

(cd "$PANEL_PATH" && php artisan view:clear && NODE_OPTIONS=--openssl-legacy-provider yarn build:production)
echo "Nebula theme uninstalled."

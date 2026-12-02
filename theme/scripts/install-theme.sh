#!/usr/bin/env bash
set -euo pipefail

PANEL_PATH="/var/www/pterodactyl"
SKIP_BUILD=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --path)
      PANEL_PATH="$2"
      shift 2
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

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
THEME_ROOT="$(dirname "$SCRIPT_DIR")"

if [[ ! -f "$PANEL_PATH/artisan" ]]; then
  echo "Error: Pterodactyl panel not found at $PANEL_PATH"
  exit 1
fi

BACKUP_DIR="$PANEL_PATH/.nebula-theme-backups/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

echo "Backing up modified core files to $BACKUP_DIR..."
for rel in \
  "tailwind.config.js" \
  "resources/scripts/assets/tailwind.css" \
  "resources/scripts/components/server/files/style.module.css" \
  "resources/scripts/routers/DashboardRouter.tsx" \
  "resources/scripts/routers/ServerRouter.tsx" \
  "resources/scripts/routers/AuthenticationRouter.tsx" \
  "resources/views/layouts/admin.blade.php"
do
  if [[ -f "$PANEL_PATH/$rel" ]]; then
    mkdir -p "$BACKUP_DIR/$(dirname "$rel")"
    cp "$PANEL_PATH/$rel" "$BACKUP_DIR/$rel"
  fi
done

echo "Copying Nebula theme overlay files..."
cp -r "$THEME_ROOT/overlay/." "$PANEL_PATH/"

ADMIN_LAYOUT="$PANEL_PATH/resources/views/layouts/admin.blade.php"
if ! grep -q "nebula-admin.css" "$ADMIN_LAYOUT"; then
  python3 - "$ADMIN_LAYOUT" <<'PY'
import sys
path = sys.argv[1]
content = open(path, "r", encoding="utf-8").read()
anchor = "{!! Theme::css('css/pterodactyl.css?t={cache-version}') !!}"
assert anchor in content, f"Anchor not found in {path}"
inject = anchor + '\n            <link rel="stylesheet" href="/themes/pterodactyl/css/nebula-admin.css">'
open(path, "w", encoding="utf-8").write(content.replace(anchor, inject, 1))
PY
fi

(cd "$PANEL_PATH" && php artisan view:clear)

if [[ "$SKIP_BUILD" -eq 0 ]]; then
  echo "Building Pterodactyl frontend assets..."
  (cd "$PANEL_PATH" && NODE_OPTIONS=--openssl-legacy-provider yarn build:production || yarn build:production)
fi

OWNER=$(stat -c "%U:%G" "$PANEL_PATH/storage")
chown -R "$OWNER" \
  "$PANEL_PATH/resources/scripts/assets/nebula-theme.css" \
  "$PANEL_PATH/resources/scripts/assets/tailwind.css" \
  "$PANEL_PATH/resources/scripts/components/NebulaSidebar.tsx" \
  "$PANEL_PATH/resources/scripts/routers/DashboardRouter.tsx" \
  "$PANEL_PATH/resources/scripts/routers/ServerRouter.tsx" \
  "$PANEL_PATH/resources/scripts/routers/AuthenticationRouter.tsx" \
  "$PANEL_PATH/public/themes/pterodactyl/css/nebula-admin.css" \
  "$PANEL_PATH/public/assets"

echo "Nebula theme installation complete."

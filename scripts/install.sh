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
REPO_ROOT="$(dirname "$SCRIPT_DIR")"

if [[ ! -f "$PANEL_PATH/artisan" ]]; then
  echo "Error: Pterodactyl panel not found at $PANEL_PATH"
  exit 1
fi

BACKUP_DIR="$PANEL_PATH/.modvault-backups/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

echo "Backing up modified core files to $BACKUP_DIR..."
for rel in \
  "routes/api-client.php" \
  "routes/admin.php" \
  "resources/views/layouts/admin.blade.php" \
  "resources/scripts/routers/routes.ts"
do
  if [[ -f "$PANEL_PATH/$rel" ]]; then
    mkdir -p "$BACKUP_DIR/$(dirname "$rel")"
    cp "$PANEL_PATH/$rel" "$BACKUP_DIR/$rel"
  fi
done

echo "Copying ModVault overlay files..."
cp -r "$REPO_ROOT/overlay/." "$PANEL_PATH/"

inject_after() {
  local file="$1"
  local marker="$2"
  local anchor="$3"
  local block="$4"

  if grep -q "$marker" "$file"; then
    echo "Hook already present in $file"
    return
  fi

  python3 - "$file" "$anchor" "$block" <<'PY'
import sys
path, anchor, block = sys.argv[1], sys.argv[2], sys.argv[3]
content = open(path, "r", encoding="utf-8").read()
if anchor not in content:
    sys.stderr.write(f"Anchor not found in {path}: {anchor}\n")
    sys.exit(1)
content = content.replace(anchor, anchor + "\n" + block, 1)
open(path, "w", encoding="utf-8").write(content)
PY
}

inject_before() {
  local file="$1"
  local marker="$2"
  local anchor="$3"
  local block="$4"

  if grep -q "$marker" "$file"; then
    echo "Hook already present in $file"
    return
  fi

  python3 - "$file" "$anchor" "$block" <<'PY'
import sys
path, anchor, block = sys.argv[1], sys.argv[2], sys.argv[3]
content = open(path, "r", encoding="utf-8").read()
if anchor not in content:
    sys.stderr.write(f"Anchor not found in {path}: {anchor}\n")
    sys.exit(1)
content = content.replace(anchor, block + "\n" + anchor, 1)
open(path, "w", encoding="utf-8").write(content)
PY
}

inject_after \
  "$PANEL_PATH/routes/api-client.php" \
  "MODVAULT_CLIENT_ROUTES" \
  "Route::get('/', [Client\Servers\ServerController::class, 'index'])->name('api:client:server.view');" \
  "    // MODVAULT_CLIENT_ROUTES
    require base_path('routes/modvault-client.php');"

inject_after \
  "$PANEL_PATH/routes/admin.php" \
  "MODVAULT_ADMIN_ROUTES" \
  "Route::get('/', [Admin\BaseController::class, 'index'])->name('admin.index');" \
  "
// MODVAULT_ADMIN_ROUTES
require base_path('routes/modvault-admin.php');"

inject_before \
  "$PANEL_PATH/resources/views/layouts/admin.blade.php" \
  "admin.modvault" \
  "<li class=\"header\">MANAGEMENT</li>" \
  "                        <li class=\"{{ ! starts_with(Route::currentRouteName(), 'admin.modvault') ?: 'active' }}\">
                            <a href=\"{{ route('admin.modvault') }}\">
                                <i class=\"fa fa-cubes\"></i> <span>ModVault</span>
                            </a>
                        </li>"

inject_before \
  "$PANEL_PATH/resources/scripts/routers/routes.ts" \
  "ModVaultContainer" \
  "import React" \
  "import ModVaultContainer from '@/components/server/modvault/ModVaultContainer';"

inject_before \
  "$PANEL_PATH/resources/scripts/routers/routes.ts" \
  "path: '/modvault'" \
  "        {
            path: '/databases'," \
  "        {
            path: '/modvault',
            permission: 'file.read',
            name: 'Plugins & Mods',
            component: ModVaultContainer,
        },"

echo "Running database migrations..."
(cd "$PANEL_PATH" && php artisan migrate --force)

echo "Clearing Laravel caches..."
(cd "$PANEL_PATH" && php artisan optimize:clear)

if [[ "$SKIP_BUILD" -eq 0 ]]; then
  echo "Building Pterodactyl frontend assets..."
  (cd "$PANEL_PATH" && NODE_OPTIONS=--openssl-legacy-provider yarn build:production || yarn build:production)
fi

echo "ModVault installation complete."

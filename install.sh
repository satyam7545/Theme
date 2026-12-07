#!/usr/bin/env bash
set -euo pipefail

PANEL_PATH="/var/www/pterodactyl"
INSTALL_MODVAULT=1
INSTALL_THEME=1
SKIP_BUILD=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --path)
      PANEL_PATH="$2"
      shift 2
      ;;
    --modvault-only)
      INSTALL_MODVAULT=1
      INSTALL_THEME=0
      shift
      ;;
    --theme-only)
      INSTALL_MODVAULT=0
      INSTALL_THEME=1
      shift
      ;;
    --skip-build)
      SKIP_BUILD=1
      shift
      ;;
    *)
      echo "Unknown option: $1"
      echo "Usage: sudo bash install.sh [--path /var/www/pterodactyl] [--modvault-only | --theme-only] [--skip-build]"
      exit 1
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [[ ! -f "$PANEL_PATH/artisan" ]]; then
  echo "Error: Pterodactyl panel not found at $PANEL_PATH"
  exit 1
fi

for cmd in php yarn; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "Error: Required command '$cmd' is not installed."
    exit 1
  fi
done

BACKUP_DIR="$PANEL_PATH/.modvault-suite-backups/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

echo "==> Backing up core Pterodactyl files to $BACKUP_DIR"
CORE_FILES=(
  "routes/api-client.php"
  "routes/admin.php"
  "resources/views/layouts/admin.blade.php"
  "resources/scripts/routers/routes.ts"
  "resources/scripts/routers/DashboardRouter.tsx"
  "resources/scripts/routers/ServerRouter.tsx"
  "resources/scripts/routers/AuthenticationRouter.tsx"
  "resources/scripts/assets/tailwind.css"
  "resources/scripts/components/elements/CodemirrorEditor.tsx"
  "resources/scripts/components/server/console/Console.tsx"
  "resources/scripts/components/server/console/ServerConsoleContainer.tsx"
  "resources/scripts/components/server/console/style.module.css"
  "resources/scripts/components/server/files/FileEditContainer.tsx"
  "resources/scripts/components/server/files/FileManagerBreadcrumbs.tsx"
  "resources/scripts/components/server/files/FileObjectRow.tsx"
  "resources/scripts/components/server/files/style.module.css"
  "tailwind.config.js"
)

for rel in "${CORE_FILES[@]}"; do
  if [[ -f "$PANEL_PATH/$rel" ]]; then
    mkdir -p "$BACKUP_DIR/$(dirname "$rel")"
    cp "$PANEL_PATH/$rel" "$BACKUP_DIR/$rel"
  fi
done

inject_php() {
  local mode="$1" # after | before
  local file="$2"
  local marker="$3"
  local anchor="$4"
  local block="$5"

  if grep -qF "$marker" "$file"; then
    echo "  - Hook already present in ${file#$PANEL_PATH/}"
    return
  fi

  php -r '
    [$mode, $file, $anchor, $block] = array_slice($argv, 1);
    $content = file_get_contents($file);
    if (strpos($content, $anchor) === false) {
        fwrite(STDERR, "Anchor not found in {$file}: {$anchor}\n");
        exit(1);
    }
    $replacement = $mode === "after" ? ($anchor . "\n" . $block) : ($block . "\n" . $anchor);
    $pos = strpos($content, $anchor);
    $updated = substr_replace($content, $replacement, $pos, strlen($anchor));
    file_put_contents($file, $updated);
  ' "$mode" "$file" "$anchor" "$block"
}

if [[ "$INSTALL_MODVAULT" -eq 1 ]]; then
  echo "==> Installing ModVault backend & UI overlay"
  cp -r "$SCRIPT_DIR/overlay/." "$PANEL_PATH/"

  inject_php "after" \
    "$PANEL_PATH/routes/api-client.php" \
    "MODVAULT_CLIENT_ROUTES" \
    "Route::get('/', [Client\Servers\ServerController::class, 'index'])->name('api:client:server.view');" \
    "    // MODVAULT_CLIENT_ROUTES
    require base_path('routes/modvault-client.php');"

  inject_php "after" \
    "$PANEL_PATH/routes/admin.php" \
    "MODVAULT_ADMIN_ROUTES" \
    "Route::get('/', [Admin\BaseController::class, 'index'])->name('admin.index');" \
    "
// MODVAULT_ADMIN_ROUTES
require base_path('routes/modvault-admin.php');"

  inject_php "before" \
    "$PANEL_PATH/resources/views/layouts/admin.blade.php" \
    "admin.modvault" \
    '<li class="header">MANAGEMENT</li>' \
    "                        <li class=\"{{ ! starts_with(Route::currentRouteName(), 'admin.modvault') ?: 'active' }}\">
                            <a href=\"{{ route('admin.modvault') }}\">
                                <i class=\"fa fa-cubes\"></i> <span>ModVault</span>
                            </a>
                        </li>"

  inject_php "before" \
    "$PANEL_PATH/resources/scripts/routers/routes.ts" \
    "ModVaultContainer" \
    "import React" \
    "import ModVaultContainer from '@/components/server/modvault/ModVaultContainer';"

  inject_php "before" \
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

  inject_php "before" \
    "$PANEL_PATH/resources/scripts/routers/routes.ts" \
    "ServerPropertiesContainer" \
    "import React" \
    "import ServerPropertiesContainer from '@/components/server/properties/ServerPropertiesContainer';"

  inject_php "before" \
    "$PANEL_PATH/resources/scripts/routers/routes.ts" \
    "path: '/properties'" \
    "        {
            path: '/databases'," \
    "        {
            path: '/properties',
            permission: 'file.read-content',
            name: 'Server Properties',
            component: ServerPropertiesContainer,
        },"

  inject_php "before" \
    "$PANEL_PATH/resources/scripts/components/server/files/FileEditContainer.tsx" \
    "Open Visual Editor" \
    "{hash.replace(/^#/, '').endsWith('.pteroignore') && (" \
    "            {action === 'edit' && filePath.endsWith('/server.properties') && (
                <div
                    className={'mb-4 p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3'}
                    style={{
                        backgroundColor: 'rgba(22, 19, 44, 0.78)',
                        borderColor: 'rgba(34, 211, 238, 0.45)',
                    }}
                >
                    <p className={'text-neutral-200 text-sm m-0'}>
                        Prefer toggles, dropdowns, and a live MOTD preview? Open this file in the{' '}
                        <code className={'font-mono text-cyan-300'}>server.properties</code> Visual Editor.
                    </p>
                    <button
                        type={'button'}
                        onClick={() => history.push(\`/server/\${id}/properties\`)}
                        className={'px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white border'}
                        style={{
                            background: 'linear-gradient(135deg, #7c3aed 0%, #6366f1 100%)',
                            borderColor: 'rgba(167, 139, 250, 0.45)',
                        }}
                    >
                        Open Visual Editor
                    </button>
                </div>
            )}"

  echo "==> Running database migrations"
  (cd "$PANEL_PATH" && php artisan migrate --force)
fi

if [[ "$INSTALL_THEME" -eq 1 ]]; then
  echo "==> Installing McNerds Aurora theme overlay"
  cp -r "$SCRIPT_DIR/theme/overlay/." "$PANEL_PATH/"

  inject_php "after" \
    "$PANEL_PATH/resources/views/layouts/admin.blade.php" \
    "aurora-admin.css" \
    "{!! Theme::css('css/pterodactyl.css?t={cache-version}') !!}" \
    '            <link rel="stylesheet" href="/themes/pterodactyl/css/aurora-admin.css">'
fi

echo "==> Clearing Laravel caches"
(cd "$PANEL_PATH" && php artisan optimize:clear)

ensure_node_and_yarn() {
  if ! command -v node >/dev/null 2>&1; then
    local candidate_dirs=(
      "/usr/local/bin"
      "/usr/bin"
      "/snap/bin"
    )
    local user_home=""
    if [[ -n "${SUDO_USER:-}" ]]; then
      user_home=$(eval echo "~$SUDO_USER" 2>/dev/null || true)
    fi
    for base in "$HOME" "$user_home" "/root"; do
      [[ -z "$base" ]] && continue
      for d in "$base"/.nvm/versions/node/*/bin "$base"/.volta/bin "$base"/.local/share/fnm/node-versions/*/installation/bin; do
        [[ -d "$d" ]] && candidate_dirs+=("$d")
      done
    done
    for d in "${candidate_dirs[@]}"; do
      if [[ -x "$d/node" ]]; then
        export PATH="$d:$PATH"
        break
      fi
    done
  fi

  if ! command -v node >/dev/null 2>&1; then
    echo "Error: 'node' is not installed or not in PATH (checked system & nvm/volta/fnm paths)." >&2
    echo "Install Node.js (e.g. curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt-get install -y nodejs) and Yarn, then re-run." >&2
    exit 1
  fi

  if ! command -v yarn >/dev/null 2>&1; then
    echo "Error: 'yarn' is not installed or not in PATH. Install Yarn (npm install -g yarn) and re-run." >&2
    exit 1
  fi
}

if [[ "$SKIP_BUILD" -eq 0 ]]; then
  ensure_node_and_yarn
  if [[ ! -d "$PANEL_PATH/node_modules/xterm-addon-unicode11" ]]; then
    echo "==> Syncing panel node_modules with yarn.lock"
    (cd "$PANEL_PATH" && yarn install --frozen-lockfile)
  fi

  echo "==> Building Pterodactyl production assets"
  (cd "$PANEL_PATH" && NODE_OPTIONS=--openssl-legacy-provider yarn build:production || yarn build:production)
fi

OWNER=$(stat -c "%U:%G" "$PANEL_PATH/storage")
echo "==> Setting file ownership to $OWNER"
chown -R "$OWNER" \
  "$PANEL_PATH/resources" \
  "$PANEL_PATH/routes" \
  "$PANEL_PATH/public" \
  "$PANEL_PATH/tailwind.config.js" \
  "$PANEL_PATH/app" \
  "$PANEL_PATH/config" \
  "$PANEL_PATH/database"

if command -v systemctl >/dev/null 2>&1 && systemctl is-active --quiet pteroq; then
  echo "==> Restarting pteroq queue worker"
  systemctl restart pteroq
fi

echo "==> Installation complete."

---
name: pterodactyl-panel-addon
description: >-
  Build, patch, theme, and deploy raw overlay addons and global themes for Pterodactyl Panel v1.11+.
  Use when creating or debugging Pterodactyl client/admin routes, Wings file operations,
  AdminLTE views, or Tailwind/Styled-Components themes.
---

# Pterodactyl Panel v1.11+ Addon & Theme Runbook

## Routing & Middleware Guardrails
1. **Never route-model-bind custom Eloquent models** under `/api/client/servers/{server}/...`.
   `ResourceBelongsToServer` throws `InvalidArgumentException` for any `Model` not in its hardcoded switch (`Allocation`, `Backup`, `Database`, `Schedule`, `Subuser`, `User`, `Task`).
   - Bind `int $id` instead and query `Model::where('server_id', $server->id)->findOrFail($id)`.
2. **Order greedy wildcard routes last**.
   Register `/projects/{provider}/{projectId}/versions` **before** `/projects/{provider}/{projectId}->where('projectId', '.*')`, otherwise `/versions` is captured into `projectId`.
3. **Use unique patch markers in `routes.ts`**.
   Check for `path: '/<route>'` rather than `/<route>` so the `import ... from '@/components/server/<route>/...'` line does not trigger a false positive.

## Styling & AdminLTE Guardrails
1. **Unify Styled-Components & Tailwind via `tailwind.config.js`**.
   Pterodactyl's `GreyRowBox`, `FileObjectRow`, `Button`, and `twin.macro` components read `colors.gray`, `colors.neutral`, and `colors.primary` from `tailwind.config.js`.
2. **Put `@import` before `@tailwind` in `tailwind.css`**.
   `postcss-import` requires `@import './custom-theme.css';` on line 1 before `@tailwind base;`.
3. **Use Bootstrap `btn-group` in AdminLTE views**.
   Pterodactyl's dark `pterodactyl.css` hides native `<input type="checkbox">` checkmarks; use `<div class="btn-group" data-toggle="buttons">` radio toggles instead.

## Deployment & Verification Checklist
- Sync `node_modules` with `yarn install --frozen-lockfile` before `yarn build:production` if core packages (e.g. `xterm-addon-unicode11`, `css-loader`) are missing.
- Run `NODE_OPTIONS=--openssl-legacy-provider yarn build:production` and reset ownership (`chown`) on `public/assets` and modified files.
- Verify routes through Laravel's HTTP kernel (`php artisan tinker` + `Kernel::handle` with `Auth::login`) and test `WingsFileBridge` against the live daemon.

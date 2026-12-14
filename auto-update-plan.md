# Auto-update implementation plan

Branch `auto-update`, created from `dev` at `db4c028` (version 1.1.0).

tasky checks GitHub Releases for a newer version with `electron-updater`. When one exists it shows a banner; the user can read the patch notes and update, or skip that version.

Do not implement a part that depends on an open question (section 2) until the user has answered it. Confirm any visible text, layout or styling that this plan does not spell out before writing it.

## 1. Decided

1.1. **Source.** GitHub Releases of `YolarGames/tasky`. The repository is public (checked with an anonymous `git ls-remote`), so the app needs no token to read releases.

1.2. **When.** One check on app start, and only then. No periodic checks while the app runs. No manual "Check for updates" item.

1.3. **Failed checks** (offline, GitHub not responding) are only written to `tasky.log`. The user sees nothing.

1.4. **Banner.**
  1.4.1. Appears as soon as the check finds a newer version on GitHub (nothing is downloaded yet).
  1.4.2. One line: "Want to **[Update]** or **[Skip]**", with a close button at the end of the line.
  1.4.3. Floats above the other elements, like the Undo toast (`#toast`, `src/toast.js`).
  1.4.4. Not shown in mini mode.
  1.4.5. **Update** opens the patch notes panel (1.5).
  1.4.6. **Skip** remembers the version as skipped (1.7) and hides the banner.

1.5. **Patch notes panel.**
  1.5.1. A panel inside the widget, like the task detail panel (`src/task-detail-panel.js`), opened and closed the same way.
  1.5.2. Shows the release notes of every version between the installed one and the newest (`autoUpdater.fullChangelog = true`), with GitHub formatting (the notes arrive as HTML).
  1.5.3. An **Update** button at the bottom.

1.6. **Updating.**
  1.6.1. Nothing downloads before the user clicks Update in the patch notes panel (`autoUpdater.autoDownload = false`).
  1.6.2. While downloading, the panel stays as it is; only a small animated "Downloading update" text appears at the bottom.
  1.6.3. When the download finishes, the work is saved: the focused field is accepted and pending task changes are written (`acceptFocusedField()` from `src/task-detail-panel.js` and `savePendingChangesNow()` from `src/task-store.js`, the same calls as `beforeunload` in `src/startup.js`).
  1.6.4. Then the app quits, installs and starts again (`autoUpdater.quitAndInstall(true, true)`).
  1.6.5. `autoUpdater.autoInstallOnAppQuit = false`, so nothing installs without the user clicking Update.

1.7. **Skipping.** The skipped version is stored per PC in `window.json` (`preferences.skippedUpdateVersion`). The banner does not appear for that version again; a newer version shows it again.

1.8. **Settings menu.** While a newer version exists, the ⋯ menu shows an Update item, also when that version was skipped. It opens the patch notes panel.

1.9. **Turning updates off.** A setting, on by default, stored per PC at the top level of `window.json` (`preferences.autoUpdate` in `main/preferences.js`, next to `pinned` and `autoStart`, because the main process reads it). When it is off, the app does not check on start, so no banner and no Update item appear.

1.10. **Releasing** stays manual: `npm run dist`, then attach `tasky-x.y.z.exe`, `tasky-x.y.z.exe.blockmap` and `latest.yml` from `dist/` to the GitHub release by hand. Without `latest.yml` installed apps never see the release.

1.11. **README.** Lines 18 and 68 already say the update check is the only network access. The rest is in 3.9.

1.12. **First release with the updater:** 1.2.0.

## 2. Open questions

2.1. **Banner close button.** Does closing hide the banner only until the next app start (the version is not skipped)?
2.2. **Closing the patch notes panel without updating.** Is the banner shown again afterwards?
2.3. **Download fails** (for example the connection drops after clicking Update). What does the panel show?
2.4. **"Downloading update" animation.** Which animation (for example animated dots or a pulse)?
2.5. **Settings items.** To be decided when implementation starts:
  2.5.1. label and position of the Update item in the ⋯ menu (`showSettingsMenu()` in `src/settings-menu.js`);
  2.5.2. label of the on/off setting (1.9), and whether it lives in the ⋯ menu, the tray menu or both.

## 3. Implementation

3.1. **Dependency.** `npm install electron-updater`. It must be in `dependencies`, not `devDependencies`: electron-builder packages runtime dependencies automatically, so the `files` list in `package.json` does not change.

3.2. **Publish config.** Add to the `build` section of `package.json`:
```json
"publish": { "provider": "github", "owner": "YolarGames", "repo": "tasky" }
```
Every `npm run dist` then also writes `dist/latest.yml`, and the packaged app gets `resources/app-update.yml`, which tells `electron-updater` where to look. `npm run dist` does not upload anything.

3.3. **New module `main/app-updater.js`.**
  3.3.1. Imports `autoUpdater` from `electron-updater`, `log` from `main/activity-log.js`, and `preferences` / `savePreferences` from `main/preferences.js`.
  3.3.2. `startUpdateCheck()`: returns without checking when `app.isPackaged` is false (so `npm start` never checks) or when `preferences.autoUpdate` is `false`; otherwise sets `autoDownload = false`, `autoInstallOnAppQuit = false`, `fullChangelog = true` and calls `autoUpdater.checkForUpdates()` once.
  3.3.3. On `update-available`, keeps the version and release notes in module state (the renderer may ask after the check finished) and sends `app:update-found` to the renderer.
  3.3.4. Logs `update-available`, `update-not-available`, `update-downloaded` (each with the version) and `error` to `tasky.log`. Check errors are not shown to the user (1.3).
  3.3.5. `skipVersion(version)`: stores `preferences.skippedUpdateVersion` and saves.
  3.3.6. `downloadUpdate()`: calls `autoUpdater.downloadUpdate()`; on `update-downloaded` sends `app:update-downloaded` to the renderer.
  3.3.7. `installUpdate()`: `autoUpdater.quitAndInstall(true, true)` (silent install, then start tasky again).
  3.3.8. Numbers are named constants, not literals.

3.4. **Startup.** In `main.js`, call `startUpdateCheck()` inside `app.whenReady()` after `createTray()`.

3.5. **IPC**, following the existing `app:*` handlers:
  3.5.1. `app:get-update` (invoke): `{ version, releaseNotes, skipped }`, or `null` when there is no newer version.
  3.5.2. `app:update-found` and `app:update-downloaded` (main → renderer, sent to `getMainWindow().webContents`).
  3.5.3. `app:skip-update`, `app:download-update`, `app:install-update` (invoke).
  3.5.4. `app:get-auto-update` / `app:set-auto-update` (invoke), like `app:get-autostart` / `app:set-autostart`.
  3.5.5. `preload.js` exposes these on `window.tasky`, like `onPinChanged` and `setAutoStart`.
  3.5.6. `src/desktop-bridge.js` gets stand-ins for the browser preview (no update found).

3.6. **Renderer.**
  3.6.1. *Banner:* new module (for example `src/update-banner.js`) and stylesheet in `src/styles/`. On start it asks `app:get-update` and listens for `app:update-found`; it shows the banner unless the version is skipped or the widget is in mini mode.
  3.6.2. *Patch notes panel:* built like the task detail panel (`src/task-detail-panel.js`, `src/styles/task-detail-panel.css`), using the same expand/collapse of the window (`api.setExpanded`) and the same close behaviour. The notes HTML from GitHub is sanitized before inserting it, and links open in the default browser. The page's Content Security Policy (`src/index.html`) allows only local resources, so images inside the notes do not load.
  3.6.3. *Update button:* calls `app:download-update`, shows the "Downloading update" text; on `app:update-downloaded` runs `acceptFocusedField()` and `savePendingChangesNow()`, then calls `app:install-update`.
  3.6.4. *Settings menu:* the Update item and the on/off setting in `src/settings-menu.js`, as decided in 2.5. "Start with Windows" is the pattern for a main-process setting: read with `api.getAutoStart()` before the menu opens, toggled through `api.setAutoStart()`, followed by a toast.

3.7. **Quitting for the update.** `quitAndInstall` calls `app.quit()`, which fires `before-quit` (sets `app.isQuitting` in `main.js`), so the window's `close` handler in `main/widget-window.js` lets it close. The explicit save in 3.6.3 runs before that; `beforeunload` saving again is harmless.

3.8. **README.**
  3.8.1. Line 68: add that update checks can be turned off.
  3.8.2. *Install* section: describe the update flow from section 1: tasky checks GitHub once on start; a banner offers Update or Skip; Update shows the patch notes and installs after another click; skipped versions are not offered again; the ⋯ menu always offers a waiting update; checks can be turned off. Also: 1.0.0 and 1.1.0 must be updated by hand once (section 5).
  3.8.3. *Running from source* section (the `npm run dist` block): the release steps from 1.10.
  3.8.4. *Project structure* table: the new files. *Tech stack* table: `electron-updater`.

## 4. Testing

The updater only runs in an installed build and only sees published (not draft) GitHub releases.

4.1. Set the version to 1.2.0, run `npm run dist` and install `dist/tasky-1.2.0.exe`.
4.2. Set the version to 1.2.1, build it, and publish a GitHub release `v1.2.1` with its three files. Anyone running tasky with the updater also receives it; afterwards keep it as a real release or delete it.
4.3. Start the installed 1.2.0: the banner appears, nothing is downloaded yet, and `tasky.log` shows the check.
4.4. Switch to mini mode and back: the banner hides and returns.
4.5. Skip: the banner disappears and does not return after a restart; the ⋯ menu still shows Update.
4.6. Update from the patch notes panel while a task title is being edited: the "Downloading update" text shows, then tasky restarts as 1.2.1 and
  4.6.1. tasks are intact, including the edited title;
  4.6.2. `window.json` settings, the window position and the chosen tasks folder are kept;
  4.6.3. "Start with Windows" is still on (`main/auto-start.js` compares the stored exe path with `process.execPath`, which stays the same because the installer reinstalls to the same folder).
4.7. Turn the setting off and restart: `tasky.log` shows no check.
4.8. Start offline: the failed check is only logged and the app works normally.

## 5. Older versions

1.0.0 and 1.1.0 do not contain the updater, so they cannot update themselves: users on those versions install 1.2.0 by hand once. From 1.2.0 on, updates are offered in the app.

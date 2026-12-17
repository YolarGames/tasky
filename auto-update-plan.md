# Auto-update implementation plan

Branch `auto-update`, created from `dev` at `db4c028` (version 1.1.0).

tasky checks GitHub Releases for a newer version with `electron-updater`. When one exists, a red dot appears on the ⋯ settings button and the menu offers the update; the user reads the patch notes and installs it.

Do not implement a part that depends on an open question (section 2) until the user has answered it. Confirm any visible text, layout or styling that this plan does not spell out before writing it.

## 1. Decided

1.1. **Source.** GitHub Releases of `YolarGames/tasky`. The repository is public (checked with an anonymous `git ls-remote`), so the app needs no token to read releases.

1.2. **When.** One check on app start, and only then. No periodic checks while the app runs. No manual "Check for updates" item.

1.3. **Failed checks** (offline, GitHub not responding) are only written to `tasky.log`. The user sees nothing.

1.4. **Red dot.**
  1.4.1. Appears on the ⋯ settings button (`#menuButton`) as soon as the check finds a newer version (nothing is downloaded yet).
  1.4.2. 7px, colour `--pink`, on the top-right corner of the button.
  1.4.3. Shown in normal and mini mode.
  1.4.4. Opening the ⋯ menu hides it. It stays hidden for that version, also after restarts, until a newer version is found. The seen version is stored per PC in `window.json` (`preferences.seenUpdateVersion`).
  1.4.5. There is no banner and no Skip.

1.5. **Settings menu, top item.**
  1.5.1. While a newer version exists: a row "New version **[Update]**". **Update** opens the patch notes panel (1.6).
  1.5.2. Otherwise: a checkmark item "Receive updates" (1.8), in the same top position.

1.6. **Patch notes panel.**
  1.6.1. A panel inside the widget, like the task detail panel (`src/task-detail-panel.js`), opened and closed the same way.
  1.6.2. Title "What's new in x.y.z", where x.y.z is the version being installed.
  1.6.3. Shows the release notes of every version after the installed one up to that version (`autoUpdater.fullChangelog = true`), each under its own version heading.
  1.6.4. GitHub sends the notes as HTML. They are cleaned by a small allowlist cleaner written in tasky (no new dependency) that keeps only formatting tags (headings, paragraphs, lists, bold, italic, code). Links are shown as plain text, not clickable, so no link handler is needed.
  1.6.5. An **Update** button at the bottom.

1.7. **Updating.**
  1.7.1. Nothing downloads before the user clicks Update in the patch notes panel (`autoUpdater.autoDownload = false`).
  1.7.2. While downloading, the panel stays as it is; the Update button is replaced by an animated download icon followed by the text "Downloading update".
  1.7.3. The icon is an arrow above a tray. Only the arrow moves: it goes down and fades out, then appears again at the top and goes down again, looping until the download finishes. The tray stays still.
  1.7.4. If the download fails, it is tried one more time after a 3-second wait (named constant), so a briefly dropped connection can come back.
  1.7.5. If the second try fails too, the download icon and text are replaced by the message "Couldn't download the update" and the Update button comes back, so the user can try again by hand.
  1.7.6. When the download finishes, the work is saved: the focused field is accepted and pending task changes are written (`acceptFocusedField()` from `src/task-detail-panel.js` and `savePendingChangesNow()` from `src/task-store.js`, the same calls as `beforeunload` in `src/startup.js`).
  1.7.7. Then the app quits, installs and starts again (`autoUpdater.quitAndInstall(true, true)`).
  1.7.8. `autoUpdater.autoInstallOnAppQuit = false`, so nothing installs without the user clicking Update.

1.8. **Turning updates off.** The "Receive updates" checkmark item, on by default, stored per PC at the top level of `window.json` (`preferences.autoUpdate`, next to `autoStart`, because the main process reads it). It works like "Start with Windows". When it is off, the app does not check on start, so no dot and no "New version" row appear.

1.9. **Releasing** stays manual: `npm run dist`, then attach `tasky-x.y.z.exe`, `tasky-x.y.z.exe.blockmap` and `latest.yml` from `dist/` to the GitHub release by hand. Without `latest.yml` installed apps never see the release.

1.10. **README.** Lines 18 and 68 already say the update check is the only network access. The rest is in 3.8.

1.11. **First release with the updater:** 1.2.0.

## 2. Open questions

None.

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
  3.3.5. `markUpdateSeen(version)`: stores `preferences.seenUpdateVersion` and saves.
  3.3.6. `downloadUpdate()`: calls `autoUpdater.downloadUpdate()`; on `update-downloaded` sends `app:update-downloaded` to the renderer; on failure waits and tries once more, and if that fails sends `app:update-download-failed` to the renderer (1.7.4, 1.7.5).
  3.3.7. `installUpdate()`: `autoUpdater.quitAndInstall(true, true)` (silent install, then start tasky again).
  3.3.8. Numbers are named constants, not literals.

3.4. **Startup.** In `main.js`, call `startUpdateCheck()` inside `app.whenReady()` after `createTray()`.

3.5. **IPC**, following the existing `app:*` handlers:
  3.5.1. `app:get-update` (invoke): `{ version, releaseNotes, seen }`, or `null` when there is no newer version.
  3.5.2. `app:update-found`, `app:update-downloaded` and `app:update-download-failed` (main → renderer, sent to `getMainWindow().webContents`).
  3.5.3. `app:mark-update-seen`, `app:download-update`, `app:install-update` (invoke).
  3.5.4. `app:get-auto-update` / `app:set-auto-update` (invoke), like `app:get-autostart` / `app:set-autostart`.
  3.5.5. `preload.js` exposes these on `window.tasky`, like `onPinChanged` and `setAutoStart`.
  3.5.6. `src/desktop-bridge.js` gets stand-ins for the browser preview (no update found).

3.6. **Renderer.**
  3.6.1. *Red dot:* new module (for example `src/app-update.js`) and stylesheet in `src/styles/`. On start it asks `app:get-update` and listens for `app:update-found`; it shows the dot unless the version is already seen.
  3.6.2. *Settings menu* (`showSettingsMenu()` in `src/settings-menu.js`): opening it calls `app:mark-update-seen` and hides the dot. The top item is the "New version [Update]" row or the "Receive updates" checkmark (1.5). "Start with Windows" is the pattern for the checkmark: read with `api.getAutoUpdate()` before the menu opens, toggled through `api.setAutoUpdate()`, followed by a toast.
  3.6.3. *Patch notes panel:* built like the task detail panel (`src/task-detail-panel.js`, `src/styles/task-detail-panel.css`), using the same expand/collapse of the window (`api.setExpanded`) and the same close behaviour. The notes go through the allowlist cleaner (1.6.4) before they are inserted.
  3.6.4. *Download icon:* an SVG in `src/icons.js`, with the arrow and the tray as separate parts so only the arrow is animated in CSS (1.7.3).
  3.6.5. *Update button:* calls `app:download-update` and swaps itself for the download icon and text; on `app:update-downloaded` runs `acceptFocusedField()` and `savePendingChangesNow()`, then calls `app:install-update`; on `app:update-download-failed` shows "Couldn't download the update" and the Update button again.

3.7. **Quitting for the update.** `quitAndInstall` calls `app.quit()`, which fires `before-quit` (sets `app.isQuitting` in `main.js`), so the window's `close` handler in `main/widget-window.js` lets it close. The explicit save in 3.6.5 runs before that; `beforeunload` saving again is harmless.

3.8. **README.** Only what users need, nothing for developers.
  3.8.1. Line 68: add that update checks can be turned off.
  3.8.2. *Install* section: describe the update flow from section 1: tasky checks GitHub once on start; a red dot on the ⋯ button means a new version; the menu's Update shows the patch notes and installs after another click; checks can be turned off with "Receive updates". Also: 1.0.0 and 1.1.0 must be updated by hand once (section 5).
  3.8.3. No release steps, project structure or tech stack changes.

## 4. Testing

The updater only runs in an installed build and only sees published (not draft) GitHub releases.

4.1. Set the version to 1.2.0, run `npm run dist` and install `dist/tasky-1.2.0.exe`.
4.2. Set the version to 1.2.1, build it, and publish a GitHub release `v1.2.1` with its three files. Anyone running tasky with the updater also receives it; afterwards keep it as a real release or delete it.
4.3. Start the installed 1.2.0: the red dot appears, nothing is downloaded yet, and `tasky.log` shows the check.
4.4. Switch to mini mode: the dot is still shown.
4.5. Open the ⋯ menu: the dot disappears, the top item is "New version [Update]". Restart: the dot stays hidden, the row is still there.
4.6. Update from the patch notes panel while a task title is being edited: the download icon and "Downloading update" show, then tasky restarts as 1.2.1 and
  4.6.1. tasks are intact, including the edited title;
  4.6.2. `window.json` settings, the window position and the chosen tasks folder are kept;
  4.6.3. "Start with Windows" is still on (`main/auto-start.js` compares the stored exe path with `process.execPath`, which stays the same because the installer reinstalls to the same folder).
4.7. Untick "Receive updates" and restart: `tasky.log` shows no check, the menu shows "Receive updates" unticked.
4.8. Start offline: the failed check is only logged and the app works normally.
4.9. Drop the connection during a download: it is tried once more, then "Couldn't download the update" and the Update button show.

## 5. Older versions

1.0.0 and 1.1.0 do not contain the updater, so they cannot update themselves: users on those versions install 1.2.0 by hand once. From 1.2.0 on, updates are offered in the app.

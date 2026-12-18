<div align="center">

# tasky

**A free, self-hosted, Notion-style task manager that lives as a cute little widget on your desktop.**
No account. No subscription. No server. Just your tasks, on your machine.

[![Download](https://img.shields.io/github/v/release/YolarGames/tasky?label=Download&style=for-the-badge&color=5DA271)](../../releases/latest)
[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue?style=for-the-badge)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows-informational?style=for-the-badge)](#%EF%B8%8F-install)

</div>

---

Most to-do apps live in a browser tab you forget about, or a mobile app you never open. **tasky sits right on your desktop like a sticky note**: a small, always-there widget with lists, task statuses, priorities and a Notion-style detail view, without the sign-ups, sync fees or bloat.

It's a **free and open-source alternative** to paid task widgets and desktop sticky-note apps, built for people who want a simple task manager that keeps their data local. It is a single Electron app of plain HTML, CSS and JavaScript (no framework, no build step to run it), and the only network request it makes is checking GitHub for app updates.

## Contents

- [Features](#-features)
- [Install](#%EF%B8%8F-install)
- [Using it](#%EF%B8%8F-using-it)
- [Your data, your machine](#-your-data-your-machine)
- [How it works](#-how-it-works)
- [Running from source](#%EF%B8%8F-running-from-source)
- [Project structure](#-project-structure)
- [Configuration](#%EF%B8%8F-configuration)
- [Roadmap](#%EF%B8%8F-roadmap)
- [License](#license)

## ✨ Features

**A widget, not a window**
- Frameless, transparent widget that docks to the top-right of your screen and hides from the taskbar
- Opens with Windows (on by default from the first launch; toggle it from the **⋯** menu or the tray)
- **Mini mode**: collapse to just the header bar (button or double-click the header), showing how many tasks are left
- **Pin** to keep it above other apps, or leave it unpinned so other windows can cover it (the default)
- Global shortcut **Alt + Shift + T** and a tray icon to show or hide it
- Remembers its position, and only restores it if that spot is still on a connected screen
- The detail panel opens to whichever side of the widget has room

**Notion-style tasks**
- Every task has a **status** (To do, In progress, Completed), due **date** and **time**, **priority** (High, Medium, Low, None), **subtasks**, a description and **notes**
- Built-in date and time pickers; overdue dates are highlighted
- **Notifications**: a Windows notification when a task's time comes; click it to open the task (turn off from the **⋯** menu)
- Quick add understands times, dates and priorities: `Gym 6pm`, `Standup at 9:30am`, `Review 17:00`, `Dentist 02.05`, `Trip 02.05.27 9am`, `Pay rent !high`, `Call mom !m`, `Email Sam !l`
- Dates follow your system's order (day first or month first); without a year, the next time that date comes round is used
- Right-click a task to change status or priority, duplicate it, move it to another list, or delete it
- Deleting a task or clearing completed tasks shows an **Undo** toast

**Smart, automatic sorting**
- To do first, then In progress; inside each, High → Medium → Low → none; then the order you added them
- Completed tasks collapse into a **Completed** section at the bottom of each list
- A small celebration when you complete a task, and a "You bloomed today" message when a list is done

**Lists you control**
- Add, rename, delete and re-icon lists (18 emoji icons)
- Drag tabs to reorder them, or right-click → Move left / right
- Starts with Work, Personal, Study and Home lists plus a few example tasks

**Little touches**
- A greeting that follows the time of day
- **7 animated footer scenes** (sprout, sun, coffee, night, cactus, peaks, tulip), one per day, each with its own motivational line
- Keyboard: **Ctrl + N** focuses the add box, **Esc** closes menus and the detail panel

**Your data stays yours**
- Saved locally to a plain JSON file, with automatic backups
- No account, no sign-up, no telemetry, and no network access except checking GitHub for app updates, which you can turn off (the page's Content Security Policy only allows local resources)

## ⬇️ Install

**[Download the latest installer](../../releases/latest)** → run `tasky-x.x.x.exe` → done.

- Installs for your user account (no admin rights needed)
- Adds a Desktop and Start Menu shortcut, and launches when setup finishes
- Starts automatically when Windows starts (toggle any time from the **⋯** menu)
- Keeps itself up to date: tasky checks GitHub for a new version once when it starts. A red dot on the **⋯** button means one is out: open the menu, click **Update** to read what's new, then **Update** again to download and install it. tasky restarts on the new version with your tasks as they were
- Don't want update checks? Untick **Receive updates** in the **⋯** menu
- On 1.2.0 or earlier? Those versions can't update themselves: install the latest version by hand once, and it keeps itself up to date from then on
- Windows SmartScreen may warn you because the app isn't code-signed yet: click **More info → Run anyway**

Currently Windows only (x64). macOS/Linux builds are welcome as a PR: the app is plain Electron, so it should package with minimal changes.

## 🖱️ Using it

| Action | How |
|---|---|
| Switch lists | Click a tab |
| Reorder lists | Drag a tab, or right-click → Move left/right |
| Rename, re-icon or delete a list | Right-click the tab |
| Add a list | Click **+** next to the tabs |
| Add a task | Type in the box and press Enter (or **Ctrl + N** to jump there) |
| Set a time while adding | End the title with `6pm`, `at 9:30am` or `17:00` |
| Set a priority while adding | Add `!high`, `!med`, `!medium` or `!low` |
| Open task details | Click a task |
| Change status | Click the status pill, on the task or in its details |
| More task actions | Right-click a task (duplicate, move to list, priority, delete) |
| Reorder tasks | They sort themselves: To do first, then In progress, high priority on top |
| See completed tasks | Click **Completed** at the bottom of a list |
| Clear completed tasks | Hover **Completed** at the bottom of a list and click the broom |
| Collapse to the header | Click **–** or double-click the top bar |
| Move the widget | Drag the top bar |
| Keep it on top of other windows | Click the pin 📌 |
| Show / hide | **Alt + Shift + T**, or click the tray icon |
| Put it back in the corner | Tray menu → Reset position |
| Quit | **⋯** menu → Quit, or tray menu → Quit (closing the window only hides it) |

## 🔒 Your data, your machine

Every change is saved to `tasky.json` in your tasks folder as you make it. Typed text is saved when you leave the field (or press Enter in the title and subtasks, Ctrl+Enter in the description and notes). The tasks folder is `%APPDATA%\tasky\` unless you choose another one. Nothing leaves your machine.

- A rolling backup (`tasky.bak.json`) is made every time the app starts, plus one dated backup per day for the last 7 days in the `backups\` folder next to it
- **⋯** menu or tray → **Change tasks folder…** picks another folder. If it already has a `tasky.json`, tasky loads it; otherwise your current tasks are written there. The old file is left untouched.
- If a chosen folder isn't there yet at start-up (e.g. a Google Drive or OneDrive folder whose app hasn't started), tasky shows "Loading your tasks..." and waits up to 2 minutes for it. It never saves until your tasks have loaded, so it can't overwrite them with an empty list.
- **⋯** menu → **Open data & backups folder** takes you straight there
- Several PCs can share one tasks folder (e.g. Google Drive or OneDrive). A save reads `tasky.json`, applies only the changes made on this PC since the last save, and writes the result, so changes made on another PC are kept. If both PCs changed the same field, the change saved last wins. tasky re-reads the file when its window gets focus, when the PC wakes, and every 60 seconds while it is in the background.
- Display settings (theme, daily progress, 24-hour time, show completed and the current list) belong to each PC and are not stored in the tasks folder
- Uninstalling does **not** delete your tasks
- If the data file exists but can't be read, tasky tries the temp file and the rolling backup, and if all fail it shows an error instead of overwriting your file with a fresh one

## 🧠 How it works

tasky is a standard three-part Electron app.

```
 ┌────────────────────── main.js + main/ (main process) ──────────────────────┐
 │  BrowserWindow (frameless, transparent)   Tray + menu   Alt+Shift+T hotkey │
 │  Window sizing: collapsed 400px / expanded 780px / mini 78px tall          │
 │  Persistence: tasky.json, backups/ (tasks folder); window.json, tasky.log  │
 │  Auto-start: app.setLoginItemSettings   Single-instance lock               │
 └──────────────▲───────────────────────────────────────────────┬─────────────┘
                │ ipcMain handlers (data:*, win:*, app:*)        │ 'pinned-changed', 'data:refresh-requested'
 ┌──────────────┴──────────── preload.js ───────────────────────▼─────────────┐
 │  contextBridge exposes window.tasky = { load, applyChanges, setExpanded,   │
 │  setMini, togglePin, loadSettings, saveSettings, openDataFolder, ...}      │
 └──────────────▲─────────────────────────────────────────────────────────────┘
                │
 ┌──────────────┴─────── src/ (renderer: index.html, ES modules, styles/) ────┐
 │  state { version, categories[], tasks[] }   settings (per PC)              │
 │  Tabs, task list, detail panel, menus, pickers, toasts, footer scenes      │
 │  recordChange() → window.tasky.applyChanges(changes) → merged tasks        │
 └────────────────────────────────────────────────────────────────────────────┘
```

**Main process (`main.js` and `main/`)** — `main.js` only runs the start-up sequence; each concern lives in its own module under `main/`.
- Creates the widget window with `contextIsolation: true` and `nodeIntegration: false`, and resizes it as the detail panel opens (to the right if it fits on that screen, otherwise to the left) and in mini mode.
- Owns all file access. Writes go to a `.tmp` file and are renamed into place; every file operation is retried with backoff because antivirus or indexing can briefly lock files right after Windows sign-in. If the rename stays blocked it falls back to writing in place.
- Saves by applying the changes sent by the UI to the `tasky.json` currently on disk, so it never writes an older copy over a newer one. Loading, quitting and Windows sign-out don't write the file.
- Validates data before writing it (it must contain `categories` and `tasks` arrays) and rejects anything else.
- Keeps a small log (`tasky.log`, rotated at 256 KB) for diagnosing start-up problems.
- Reloads the renderer if the preload bridge is missing or the renderer process dies, so the UI never runs without the ability to save.
- On first launch enables "Start with Windows"; if you move from a dev copy to the installed app it re-points start-up to the installed exe.

**Preload (`preload.js`)** exposes a minimal `window.tasky` API over IPC; the renderer has no Node access.

**Renderer (`src/`)** is split into ES modules, one per feature; `startup.js` loads the data and initialises them. `task-store.js` holds the whole app state in one object; the views render it with template strings. Every edit goes through `recordChange()`, which applies a change (task, subtask or list added, updated, moved or deleted, from `task-changes.js`) and sends it to be applied to the file; the merged result from the file is shown afterwards. Task rows animate into their new sorted positions. When opened in a normal browser (outside Electron) it falls back to `localStorage`, which is handy for previewing UI changes: run `npm run preview`.

**Data model** (`tasky.json`):

```json
{
  "categories": [{ "id": "…", "name": "Work", "icon": "💼" }],
  "tasks": [{
    "id": "…", "categoryId": "…", "title": "Finish project proposal",
    "status": "todo | progress | done", "doneAt": null,
    "date": "2026-09-24", "time": "11:00", "priority": "high | medium | low | none",
    "description": "", "notes": "",
    "subtasks": [{ "id": "…", "text": "Outline key points", "done": true }],
    "createdAt": 1727170000000
  }]
}
```

## 🛠️ Running from source

**Requirements:** [Node.js](https://nodejs.org/) (with npm) and Windows for the installer build. No environment variables, API keys or accounts are needed.

```bash
git clone https://github.com/YolarGames/tasky.git
cd tasky
npm install
npm start           # runs the app with Electron
npm run preview     # opens the UI in your browser (saves to localStorage)
```

Build your own installer:

```bash
npm run dist        # → dist/tasky-x.x.x.exe  (electron-builder, NSIS, x64)
```

Make it your own: the code is short and readable on purpose. Fork it, re-theme it (colours live in `src/styles/theme.css`), add your own footer scenes (the `SCENES` array in `src/daily-scenes.js`), or strip out anything you don't need.

### Tech stack

| Part | Choice |
|---|---|
| Shell | [Electron](https://www.electronjs.org/) 44 |
| UI | Vanilla HTML, CSS and JavaScript (no framework, inline SVG art) |
| Storage | Local JSON files in Electron's `userData` folder |
| Packaging | [electron-builder](https://www.electron.build/) 26, NSIS one-click per-user installer |

## 📁 Project structure

| Path | What it is |
|---|---|
| `main.js` | Main process start-up: single-instance lock, IPC registration, window, tray, global shortcut |
| `main/widget-window.js` | The widget window: position, expand/collapse, mini mode, resizing, pinning, `win:*` IPC |
| `main/task-storage.js` | Loading, saving, backups and changing the tasks folder, `data:*` IPC |
| `main/tray-menu.js` | Tray icon and its menu |
| `main/auto-start.js` | Start with Windows |
| `main/preferences.js` | Window and app preferences (`window.json`) |
| `main/file-writing.js` | Retried, atomic file writes |
| `main/activity-log.js` | `tasky.log` |
| `main/app-icon.js`, `main/project-root.js`, `main/user-data-folder.js` | Shared paths and the icon loader |
| `preload.js` | Context bridge exposing the `window.tasky` API to the UI |
| `src/index.html` | Widget markup: header, tabs, task list, add box, detail panel, footer |
| `src/startup.js` | Loads the tasks (or waits for the tasks folder) and starts every feature |
| `src/task-store.js` | App state, ids, statuses, priorities, and saving changes to the tasks file |
| `src/task-changes.js` | The changes an edit can make and how each is applied, shared by the UI and the main process |
| `src/machine-settings.js` | Display settings kept per PC |
| `src/task-list-view.js`, `src/task-actions.js`, `src/task-menus.js` | Task rows and sorting, what you can do to a task, and its menus |
| `src/task-detail-panel.js`, `src/subtask-list.js` | The detail panel and its subtasks |
| `src/category-tabs.js` | The list tabs |
| `src/pickers/` | Date and time pickers |
| `src/window-controls.js`, `src/settings-menu.js`, `src/keyboard-shortcuts.js`, `src/theme.js` | Header buttons, the ⋯ menu, shortcuts and light/dark theme |
| `src/greeting.js`, `src/progress-summary.js`, `src/daily-scenes.js`, `src/celebration-effects.js` | Daily progress, footer scenes and completion effects |
| `src/desktop-bridge.js` | `window.tasky`, or a `localStorage` stand-in in the browser preview |
| Other `src/*.js` | Small shared helpers: dates and times, quick-add parsing, popup menu, toast, list reordering, animation timing, HTML escaping |
| `src/styles/` | `theme.css` (colours), `base.css`, and one stylesheet per feature |
| `scripts/preview-server.js` | Local server behind `npm run preview` |
| `build/icon.png` | App, tray and installer icon |
| `package.json` | Scripts, dev dependencies and electron-builder config |
| `LICENSE` | GPL-3.0 licence text |
| `NOTICE` | Copyright notice and the original Task Nest MIT notice |

## ⚙️ Configuration

There is no config file to edit; everything is set from the UI. Tasks and backups are stored in the tasks folder (`%APPDATA%\tasky\` by default, changeable from the ⋯ menu or tray):

| File | Contents |
|---|---|
| `tasky.json` | Your lists and tasks |
| `tasky.bak.json` | Backup taken at each app start |
| `backups/tasky-YYYY-MM-DD.json` | Daily backups, last 7 kept |

App settings always stay in the app's data folder (`%APPDATA%\tasky\`):

| File | Contents |
|---|---|
| `window.json` | Widget position, pin state, auto-start preference, the chosen tasks folder and display settings |
| `tasky.log` | Start-up and save diagnostics |

Build settings live in the `build` section of `package.json` (app ID `com.tasky.widget`, NSIS one-click, per-user, app data kept on uninstall, installer name `tasky-${version}.exe`). Window sizes are constants at the top of `main/widget-window.js` (`COLLAPSED_WIDTH`, `EXPANDED_WIDTH`, `MINI_HEIGHT`, `SCREEN_MARGIN`).

## 🗺️ Roadmap

- [ ] Mobile app (Android first)
- [ ] Optional cross-device sync
- [ ] An MCP server, so AI assistants (Claude, ChatGPT, etc.) can read and manage your tasks
- [ ] macOS / Linux builds

Have an idea or found a bug? [Open an issue](../../issues).

## 📝 Notes and limitations

- Windows x64 only for now; the installer isn't code-signed, so SmartScreen will warn on first run.
- No built-in sync. To use tasky on several PCs, point them all at the same synced folder (Google Drive, OneDrive, Dropbox).
- Text you are typing is saved when you leave the field, so typing that is interrupted by a power cut or a crash is lost.
- Only one copy of the app runs at a time; launching it again just shows the existing widget.

## 💛 Support

If tasky earns a spot on your desktop, a ⭐ on the repo goes a long way: it's the easiest way to help others find it.

## License

[GPL-3.0](LICENSE): you are free to use, study, share and change tasky. If you distribute it, changed or not, you must make the source available under the same licence.

tasky is based on Task Nest by Govindu Sasanka, released under the MIT License; see [NOTICE](NOTICE).

<div align="center">
<sub>Built with 🔥 by <a href="https://github.com/YolarGames">Mykyta Ivanin</a>, based on Task Nest by <a href="https://github.com/GovinduSasanka">Govindu Sasanka</a></sub>
</div>

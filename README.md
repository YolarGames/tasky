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

## Contents

- [Install](#%EF%B8%8F-install)
- [Features](#-features)
- [Using it](#%EF%B8%8F-using-it)
- [Your data](#-your-data)
- [Roadmap](#%EF%B8%8F-roadmap)
- [Notes and limitations](#-notes-and-limitations)
- [Support](#-support)
- [For developers](#-for-developers)
  - [Running from source](#running-from-source)
  - [How it works](#how-it-works)
  - [Project structure](#project-structure)
  - [Build settings](#build-settings)
- [License](#license)

## ⬇️ Install

**[Download the latest installer](../../releases/latest)** → run `tasky-x.x.x.exe` → done.

- Installs for your user account (no admin rights needed) and adds a Desktop and Start Menu shortcut
- Windows SmartScreen may warn you because the app isn't code-signed yet: click **More info → Run anyway**
- Keeps itself up to date: a red dot on the **⋯** button means a new version is out. Open the menu, click **Update** to read what's new, then **Update** again to install it. Untick **Receive updates** in the same menu to stop the checks
- On 1.2.0 or earlier? Those versions can't update themselves: install the latest version by hand once

## ✨ Features

**A widget, not a window**
- Frameless widget that docks to the top-right of your screen and hides from the taskbar
- Opens with Windows (toggle it from the **⋯** menu or the tray)
- **Mini mode**: collapse to just the header bar, showing how many tasks are left
- **Pin** it to keep it above other apps
- **Alt + Shift + T** or the tray icon shows or hides it

**Notion-style tasks**
- Every task has a **status** (To do, Doing, Done), due **date** and **time**, **priority**, **subtasks**, a description and **notes**
- **Notifications** when a task with a date and time is due; click one to open the task
- Quick add understands times, dates and priorities: `Gym 6pm`, `Dentist 02.05`, `Trip 02.05.27 9am`, `Pay rent !high`, `Call mom !m`
- Dates follow your system's order (day first or month first); without a year, the next time that date comes round is used. A task added without a date gets today's date
- Right-click a task to change status or priority, duplicate it, move it to another list, or delete it, with **Undo** on delete

**Automatic sorting**
- Tasks sort themselves as you work: Doing first, then To do; inside each, by priority (High → Medium → Low → none), then by date and time
- Switch any of the three off in **⋯** → **Sorting**
- Drag a task to put it somewhere else, as long as that keeps the sorting
- Done tasks collapse into a **Completed** section at the bottom of each list

**Lists you control**
- Add, rename, delete, re-icon and reorder lists

**Little touches**
- A greeting that follows the time of day, a small celebration when you complete a task
- Light and dark theme, 24-hour time, daily progress and notifications, each switchable from the **⋯** menu
- **7 animated footer scenes**, one per day, each with its own motivational line

## 🖱️ Using it

| Action | How |
|---|---|
| Switch lists | Click a tab |
| Reorder lists | Drag a tab, or right-click → Move left/right |
| Rename, re-icon or delete a list | Right-click the tab |
| Add a list | Click **+** next to the tabs |
| Add a task | Type in the box and press Enter (or **Ctrl + N** to jump there) |
| Set a time while adding | End the title with `6pm`, `at 9:30am` or `17:00` |
| Set a priority while adding | Add `!high`, `!med`, `!low` or `!h`, `!m`, `!l` |
| Open task details | Click a task |
| Change status | Click the status pill, on the task or in its details |
| More task actions | Right-click a task (duplicate, move to list, priority, delete) |
| Move a task to another list | Drag it onto the list's tab |
| See completed tasks | Click **Completed** at the bottom of a list |
| Clear completed tasks | Hover **Completed** at the bottom of a list and click the broom |
| Collapse to the header | Click **–** or double-click the top bar |
| Move the widget | Drag the top bar |
| Change the widget's height | Drag its bottom edge |
| Keep it on top of other windows | Click the pin 📌 |
| Show / hide | **Alt + Shift + T**, or click the tray icon |
| Put it back in the corner | Tray menu → Reset position |
| Close menus and the detail panel | **Esc** |
| Quit | **⋯** menu → Quit, or tray menu → Quit (closing the window only hides it) |

## 🔒 Your data

Your tasks are saved as you work to `tasky.json` in your tasks folder, `%APPDATA%\tasky\` unless you choose another one. Typed text is saved when you leave the field. Nothing leaves your machine; the only network request tasky makes is the update check.

| File | Contents |
|---|---|
| `tasky.json` | Your lists and tasks |
| `tasky.bak.json` | Copy made when tasky starts; opened automatically if `tasky.json` is damaged |
| `backups/tasky-YYYY-MM-DD.json` | One copy a day for the last 7 days, to restore by hand |

- **⋯** menu → **Open data & backups folder** takes you straight there
- **⋯** menu or tray → **Change tasks folder…** picks another folder. If it already has a `tasky.json`, tasky loads it; otherwise your current tasks are written there
- **Several PCs** can share one tasks folder in Google Drive, OneDrive or Dropbox. Changes from each PC are merged; if two PCs changed the same field, the one saved last wins. If the synced folder isn't ready at start-up, tasky waits up to 2 minutes for it instead of starting empty
- Settings belong to each PC and stay in `%APPDATA%\tasky\window.json`
- Uninstalling does **not** delete your tasks
- If `tasky.json` is damaged, tasky opens `tasky.bak.json` instead. If that's damaged too, it shows an error and changes nothing. To go back to an earlier day, quit tasky and copy a file from `backups\` over `tasky.json`

## 🗺️ Roadmap

- [ ] Mobile app (Android first)
- [ ] Optional cross-device sync
- [ ] macOS / Linux builds

Have an idea or found a bug? [Open an issue](../../issues).

## 📝 Notes and limitations

- Windows x64 only for now; the installer isn't code-signed, so SmartScreen will warn on first run.
- No built-in sync. To use tasky on several PCs, point them all at the same synced folder.
- Text you are typing is saved when you leave the field, so typing that is interrupted by a power cut or a crash is lost.

## 💛 Support

If tasky earns a spot on your desktop, a ⭐ on the repo goes a long way: it's the easiest way to help others find it.

## 🔧 For developers

tasky is a single Electron app of plain HTML, CSS and JavaScript: no framework, and no build step to run it.

### Running from source

**Requirements:** [Node.js](https://nodejs.org/) (with npm), and Windows for the installer build. No environment variables, API keys or accounts are needed.

```bash
git clone https://github.com/YolarGames/tasky.git
cd tasky
npm install
npm start           # runs the app with Electron
npm run preview     # opens the UI in your browser (saves to localStorage)
npm run dist        # builds dist/tasky-x.x.x.exe (electron-builder, NSIS, x64)
```

The code is short and readable on purpose. Colours live in `src/styles/theme.css`, footer scenes in the `SCENES` array in `src/daily-scenes.js`.

| Part | Choice |
|---|---|
| Shell | [Electron](https://www.electronjs.org/) 44 |
| UI | Vanilla HTML, CSS and JavaScript, inline SVG art |
| Storage | Local JSON files |
| Packaging | [electron-builder](https://www.electron.build/) 26, NSIS one-click per-user installer |

### How it works

```
 Renderer (src/)                    Main process (main.js + main/)          Disk
┌──────────────────────────┐       ┌──────────────────────────────┐
│ tabs, task list,         │       │ widget-window   tray-menu    │
│ detail panel, menus      │       │ auto-start      app-updater  │
│          │ edit          │       │ task-reminders               │
│          ▼               │       │                              │
│ task-store ─ task-changes│       │ task-storage ─ task-changes ─┼──► tasky.json, backups/
│          │               │ IPC   │ preferences ─────────────────┼──► window.json
│ desktop-bridge ──────────┼──────►│ activity-log ────────────────┼──► tasky.log
│                          │◄──────┼── refresh requests           │
└──────────────────────────┘       └──────────────────────────────┘
         preload.js exposes window.tasky between the two
```

**Renderer (`src/`)**: ES modules, one per feature; `startup.js` loads the data and starts them. `task-store.js` holds the app state. Every edit goes through `recordChange()`, which turns it into a change from `task-changes.js` (task, subtask or list added, updated, moved or deleted) and sends it to the main process. Outside Electron, `desktop-bridge.js` stands in with `localStorage`, which is what `npm run preview` uses.

**Preload (`preload.js`)**: exposes a minimal `window.tasky` API over IPC; the renderer has no Node access (`contextIsolation: true`, `nodeIntegration: false`).

**Main process (`main.js` and `main/`)**: `main.js` runs the start-up sequence; each concern has its own module.
- `task-storage.js` saves by reading `tasky.json`, applying the changes with the same `task-changes.js`, and writing the result, so it never writes an older copy over a newer one. It re-reads `tasky.json` when the widget gets focus and when the PC wakes. With a tasks folder you chose yourself (usually a synced one), it also re-reads every 60 seconds while the widget is in the background, so changes from other PCs show up.
- Writes go to a `.tmp` file and are renamed into place, retried with backoff because antivirus or indexing can briefly lock files after sign-in.
- Data is validated before writing (it must contain `categories` and `tasks` arrays).
- The renderer is reloaded if the preload bridge is missing or the renderer process dies, so the UI never runs without the ability to save.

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

### Project structure

| Path | What it is |
|---|---|
| `main.js`, `main/` | Main process: window, tray, storage, auto-start, updates, reminders, preferences, log |
| `preload.js` | Context bridge exposing `window.tasky` to the UI |
| `src/` | The UI: `index.html` and one ES module per feature |
| `src/pickers/` | Date and time pickers |
| `src/styles/` | `theme.css` (colours), `base.css`, and one stylesheet per feature |
| `scripts/` | Local server behind `npm run preview` |
| `build/` | App, tray and installer icon |

### Build settings

Build settings live in the `build` section of `package.json` (app ID `com.tasky.widget`, NSIS one-click, per-user, app data kept on uninstall). Window sizes are constants at the top of `main/widget-window.js` (`COLLAPSED_WIDTH`, `EXPANDED_WIDTH`, `MINI_HEIGHT`, `SCREEN_MARGIN`). Start-up and save diagnostics go to `%APPDATA%\tasky\tasky.log`.

## License

[GPL-3.0](LICENSE): you are free to use, study, share and change tasky. If you distribute it, changed or not, you must make the source available under the same licence.

tasky is based on Task Nest by Govindu Sasanka, released under the MIT License; see [NOTICE](NOTICE).

<div align="center">
<sub>Built with 🔥 by <a href="https://github.com/YolarGames">Mykyta Ivanin</a>, based on Task Nest by <a href="https://github.com/GovinduSasanka">Govindu Sasanka</a></sub>
</div>

# Hafez

Hafez is an offline-first desktop study companion for school and university students.
It combines a focus timer, a task manager, a visual note workspace, a floating mini-note
window and a progress record — all stored locally, with no account, cloud or AI.

**Version 1.0.0 · Creator: Ghost**

---

## Run it

Requirements: Node.js 20+ on Windows (also runs on macOS/Linux for development).

```bash
npm install          # install dependencies (lockfile is committed)
npm run dev          # web renderer on http://localhost:3000 (browser preview)
npm run desktop      # build renderer + Electron main, then launch the desktop app
npm run typecheck    # TypeScript checks for the renderer and the Electron shell
npm test             # deterministic Feynman comparison tests
npm run build        # production renderer build
npm run package      # Windows package (electron-builder, see below)
```

`npm run package` builds a Windows x64 package into `release/`. On Windows (or any host with
Wine) it produces `Hafez Setup 1.0.0.exe` (NSIS installer) and `Hafez 1.0.0.exe` (single-file
portable). electron-builder needs Wine on Linux/macOS because it runs a generated Windows
stub to emit the uninstaller, so without Wine the script builds `release/win-unpacked/` and a
portable `release/Hafez-1.0.0-win.zip` instead and prints a notice. Running `Hafez.exe` from
the unpacked folder is the portable fallback; it just has no embedded icon/version stamp.
The packaging script is `scripts/package.mjs`.

The desktop app is the product target. `npm run dev` serves the exact same renderer in a
browser so the interface can be reviewed without a Windows machine; native features
(system notifications, always-on-top MiniNote, PDF printing, save dialogs, tray) are
available in the Electron build and degrade gracefully in the browser.

---

## What is implemented

### Application shell
- Frameless Electron window with custom title bar, minimize / maximize / restore / close.
- System tray with "Open Hafez", "Toggle MiniNote", "Focus mode", "New task" and "Quit".
- Close-to-tray behaviour so timers keep running; global `Ctrl+Shift+M` toggles MiniNote.
- Single-instance lock, window size/state persistence by the OS, fullscreen via `F11`.
- Persistent collapsible sidebar, active-state feedback, keyboard navigation, saved state.

### Themes
- Complete Light and Dark themes: warm paper grey and charcoal surfaces, no pure white or
  black, controlled contrast, three accent choices (sage, slate, clay) and interface scaling.
- Theme modes: Light, Dark, System (follows the OS, live).
- Reduced-motion support (preference and explicit setting).

### Home
Greeting, today's study time, tasks done today, study streak, weekly goal, today's and
upcoming tasks, running focus state, weekly bar chart, recent notes and quick actions.

### Study
- **Pomodoro**: custom study/short-break/long-break lengths, cycles, automatic transitions,
  sound, system notifications, session name and subject. Runs in the background across
  navigation and survives restarts (paused and recoverable if the app was closed mid-phase).
- **Break mode**: break timer, break guidance, next block preview; the computer stays usable.
- **Focus session**: fullscreen distraction-free timer linked to a task/subject/duration,
  with a confirmation before leaving, and interrupted sessions recorded honestly.
- **Session history**: every block, grouped by day, with kind and duration.

### Feynman mode
Import material from text, a file or a VSnote page. Split into sections, timed reading,
hidden source, written recall, then a deterministic local comparison:
sentence coverage, TF-IDF cosine similarity, key-term coverage and bigram Dice.
Shows the score, missing key terms and the weakest source sentences, supports retries,
attempt history, a 90% default target and per-section progression.
Persian/Arabic script is normalised (letter forms, ZWNJ, diacritics, digits) and RTL is respected.
The score is explicitly labelled as textual similarity, not understanding.

### Tasks
Title, description, subject, category, priority, status, deadline, start date, estimated
duration, tags, notes, subtasks, reminder with sound, recurring schedules (daily/weekly/
monthly with automatic next occurrence), attachments by reference, and task → study session.
Views: Today / Upcoming / Overdue / All / Completed, list and Kanban board, drag-and-drop
reordering and status moves, search, subject/priority filters, sorting and grouping by due
date, priority, subject or status.

### Reminders and alarms
Local scheduler fires real system notifications (Electron Notification / Web Notifications)
with a generated chime; reminders are marked as fired and never repeat silently.

### VSnote — visual study canvas
- Every document holds boards, and every board is an infinite canvas: pan, wheel/ctrl-wheel
  zoom, fit to content, reset zoom and an optional minimap.
- Free-position cards: text, headings, note cards, sticky notes, definition / important /
  example / question cards, formulas, checklists, images and shapes. Move, resize, lock,
  change type, layer, group and ungroup; snapping to an 8px grid and to neighbouring cards.
- Image cards can be framed, cropped (drag the picture or right-click → Crop / frame image,
  with a zoom control) and rotated in 90° steps or by a free angle; aspect-ratio locking is on
  by default so a card keeps the picture's proportions when resized.
- The zoom range reaches 2% so very large boards still fit in the window.
- Connectors: straight, elbow and curved routes, arrowheads at either end, labels, dashed
  lines, and endpoints that re-attach to other cards and follow them as they move.
- Mind map helpers: create a central topic, add child (Tab) / sibling (Enter) / parent cards,
  connect two selected cards (Ctrl+K), and an optional auto-arrange tree layout that only
  runs when asked.
- Multi-selection with Shift, marquee selection, copy/paste/duplicate, undo/redo, board search
  with next/previous, and context menus for cards and empty canvas.
- Per-card typography and colour (font, size, weight, alignment, text colour, fill, border,
  radius, shape), RTL-aware editing and a Persian-capable font stack.
- Eleven visual templates: blank canvas, mind map, chapter summary, lesson notes, exam
  revision, concept map, Cornell board, problem solving, research project, formula sheet and
  comparison board. Templates are starting points — every card stays movable.

### Export (real files, no placeholders)
PDF (Electron print engine), PNG and JPG (rendered from the actual board — card positions,
connectors, labels, images, crop and rotation preserved; the image follows the active light or
dark theme), HTML, Markdown and plain text (cards in reading order plus a connections list).
Image exports of very large boards are scaled down to stay inside browser canvas limits. DOCX and PPTX are marked **unavailable** in the export menu
rather than faked; the exporter is format-registry based, so they can be added later.

### MiniNote and Familiarity mode
A separate Electron window that is always on top, resizable, movable, with adjustable
opacity, zoom, page selection, pin/unpin, position lock, auto-scroll and hide/show shortcut.
Canvas pages are shown as a clean readable view (cards in reading order plus a connections
list) instead of the whole infinite board.
Familiarity mode strips the chrome to leave only the selected section visible. In the browser
preview MiniNote appears as a floating panel with the same controls.

### Calendar
Day, week and month views combining task deadlines, exams/events, planned study and
completed sessions. Create or edit entries, schedule study time, and see a day agenda.

### Progress
Study time for 7/30/90 days with bar and line charts, streak, task completion rate,
subject distribution, session-type breakdown, overdue count and a 12-week activity heatmap.
No gamification, points or streak pressure.

### Files
Local library with folders, search, grid/list views, image/PDF preview, download, delete,
storage usage, one copy per file with references from tasks and notes. Exports are
registered in the library.

### Settings
Appearance, study defaults, MiniNote defaults, notifications with permission check and test,
local storage usage, JSON backup export/restore, full data reset, keyboard shortcut reference,
and the **About / Creator** section (Ghost, Telegram handle, version, credits, copyright,
privacy statement).

### Data and recovery
Everything is persisted in IndexedDB (one record per collection, blobs separate), debounced
after every change, flushed on window blur/close, and repaired on launch: interrupted study
sessions are closed at their planned length rather than lost, and a Pomodoro that was cut off
is paused instead of silently skipped.

---

## Architecture

```
electron/            main process (window, tray, MiniNote window, notifications, PDF, IPC)
  main.cts           CommonJS-compiled Electron entry (dist-electron/main.cjs)
  preload.cts        contextBridge API exposed as window.hafez
src/
  lib/types.ts       complete local data model
  lib/db.ts          IndexedDB persistence + blob store
  lib/store.tsx      single store, mutations, autosave, recovery, backup/restore
  lib/export.ts      export registry and real exporters
  lib/feynman/       deterministic comparison + Persian normalisation
  lib/stats.ts       progress selectors
  lib/desktop.ts     desktop bridge with browser fallbacks
  components/        shell, UI primitives, editor, MiniNote, dialogs
  pages/             Home, Study, Tasks, Vsnote, Calendar, Progress, Files, Settings
  styles/            design tokens, primitives and module styles
tests/               Vitest tests for the comparison engine
```

- React 18 + TypeScript + Vite renderer; Electron 33 main process; no UI framework, no
  chart library, no AI SDK, no network calls at runtime.
- All dates are stored as ISO strings; all identifiers are UUIDs.
- The Feynman engine is pure and unit-tested (normalisation, empty answers, paraphrase vs
  unrelated text, Persian material, section splitting).

---

## Privacy

No account, no telemetry, no analytics, no automatic uploads. Study material stays on the
device until the user exports it. There is no network code in the application.

---

## Known limitations (1.0.0)

- DOCX and PPTX export are not implemented; they are labelled unavailable in the UI.
- VSnote has no freehand drawing or table card yet. HTML and PDF exports use the light
  palette; PNG/JPG follow the active theme.
- PDF export of a very large board is scaled to page width; extremely tall boards can still
  span multiple printed pages.
- Keyboard shortcuts are fixed (the settings model stores them for future customisation).
- The Windows NSIS installer and single-file portable EXE cannot be produced in a Linux
  host without Wine; the unpacked app and portable ZIP are produced there instead.
- The packaged Windows build has not been launched in this Linux cloud workspace (no
  Windows host, no Wine); notifications, tray, always-on-top and PDF printing still need a
  Windows run to confirm.
- Auto-backup to a folder is manual (JSON export); attachments are not inside the JSON.

---

## Collaboration

This repository is continued by multiple Claude accounts. Read `PROJECT_STATUS.txt` before
starting work and update it — including the change log and the recommended next step — after
every meaningful task.

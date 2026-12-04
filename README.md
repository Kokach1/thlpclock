# tlpclock

Lightweight dual-window Electron countdown timer for presentations, featuring a compact control panel and a transparent, non-intrusive, click-through overlay display synchronized to local system time.

**Current Version:** `2.4.1`

## Features

- **Target-Time Countdown (`24h`)**: Set a target hour and minute (`HH:MM`) via typing, arrow keys, or mouse wheel, and toggle the countdown with a single Start/Pause button; if the target time has already passed today, it automatically targets the next day.
- **System-Time Synchronized**: Reads local device time on every update and aligns ticks to actual second boundaries to eliminate cumulative drift.
- **Separate Current Time Display**: Shows live local `HH:MM:SS` time in its own dedicated card above the countdown editor.
- **Inline Right-Click Preset Editing**:
  - Left-click any of the 5 saved target presets to apply it immediately.
  - Right-click any preset button to edit its numeric `24h` value inline (supports shorthand such as `1254` → `12:54`, `532` → `05:32`, `51` → `05:01`, `5` → `05:00`, or `HH:MM`; press `Enter` or click outside to save, `Escape` to cancel, or clear to `--:--`). Saved automatically in `localStorage`.
- **Transparent Click-Through Overlay**:
  - Opens fullscreen and borderless (`frame: false`) on an external monitor when detected (falling back to the primary display).
  - Stays always-on-top (`screen-saver` level with periodic `moveTop()` Z-order reinforcement for the clock overlay only, while keeping the control panel normal), `focusable: false`, `showInactive()`, and click-through (`setIgnoreMouseEvents(true)`) so it never steals focus or blocks underlying applications.
- **Clean Control Window**: Native menu bar removed (`Menu.setApplicationMenu(null)`), custom app icon, and a header GitHub button that opens the repository in your default browser.

## Project Structure

- `main.js` — Electron main process managing the control and overlay windows, monitor detection, and IPC.
- `preload.js` — Context-isolated IPC bridge (`window.electronAPI`).
- `control-panel.html` / `control-panel.css` / `control-panel.js` — Control panel UI, live clock, countdown logic, and inline preset editing.
- `display.html` / `display.css` / `display.js` — Transparent overlay renderer and responsive typography scaling.
- `icon.png` — Application logo and Windows executable icon.

## Development & Build

### Prerequisites
- Node.js & npm

### Run Locally
```bash
npm install
npm start
```

### Build Portable Windows Executable
```bash
npm run dist
```
Outputs the portable executable to `dist/tlpclock 2.4.1.exe`.

## Repository

https://github.com/Kokach1/thlpclock

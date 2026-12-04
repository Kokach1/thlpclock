// DOM Elements
const targetHoursInput = document.getElementById('target-hours');
const targetMinutesInput = document.getElementById('target-minutes');
const timerInputWrapper = document.getElementById('timer-input-wrapper');
const countdownPreview = document.getElementById('countdown-preview');
const currentTimeVal = document.getElementById('current-time');
const timerStatusLabel = document.getElementById('timer-status-label');

const btnToggleTimer = document.getElementById('btn-toggle-timer');
const toggleTimerIcon = document.getElementById('toggle-timer-icon');
const toggleTimerText = document.getElementById('toggle-timer-text');

const btnToggleDisplay = document.getElementById('btn-toggle-display');
const toggleDisplayText = document.getElementById('toggle-display-text');
const displayBadge = document.getElementById('display-status-badge');

const btnGithub = document.getElementById('btn-github');
const presetButtons = document.querySelectorAll('.btn-preset');

// Timer State
let totalSeconds = 0;
let initialSeconds = 0;
let isRunning = false;
let timerInterval = null;
let targetTimestamp = null;

let targetHours = 12;
let targetMinutes = 0;

// Presets defaults
let savedTargets = ["10:30", "12:00", "14:00", "15:30", "17:00"];

// Load Settings from LocalStorage
function loadSettings() {
  const stored = localStorage.getItem('savedTargets');
  if (stored) {
    try {
      savedTargets = JSON.parse(stored);
    } catch (e) {
      console.error("Failed to parse saved targets", e);
    }
  }
  updatePresetButtonsUI();
}

function updatePresetButtonsUI() {
  presetButtons.forEach((btn, idx) => {
    const val = savedTargets[idx];
    btn.textContent = val && val.trim() !== "" ? val : "--:--";
    btn.setAttribute('data-time', val || "");
  });
}

loadSettings();

// Live Current Time display (synchronized to system second boundaries)
function updateCurrentTime() {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  currentTimeVal.textContent = `${h}:${m}:${s}`;
  setTimeout(updateCurrentTime, 1000 - now.getMilliseconds());
}
updateCurrentTime();

// Sync display status on startup
if (window.electronAPI) {
  window.electronAPI.getDisplayStatus().then(visible => {
    updateDisplayBadge(visible);
  });

  window.electronAPI.onDisplayStatus((status) => {
    updateDisplayBadge(status.visible);
  });
}

// Open GitHub repository in default browser
btnGithub.addEventListener('click', () => {
  if (window.electronAPI && window.electronAPI.openRepo) {
    window.electronAPI.openRepo();
  }
});

// Input Handlers for hours and minutes target
[targetHoursInput, targetMinutesInput].forEach(input => {
  input.addEventListener('blur', (e) => {
    let val = parseInt(e.target.value, 10) || 0;
    const max = e.target.id === 'target-hours' ? 23 : 59;
    if (val < 0) val = 0;
    if (val > max) val = max;
    e.target.value = String(val).padStart(2, '0');
    updateTargetTimeFromInputs();
  });

  input.addEventListener('input', (e) => {
    let val = e.target.value.replace(/\D/g, '');
    if (val.length > 2) val = val.slice(0, 2);
    e.target.value = val;

    if (val.length === 2 && e.target.id === 'target-hours') {
      targetMinutesInput.focus();
      targetMinutesInput.select();
    }
    updateTargetTimeFromInputs();
  });

  input.addEventListener('click', (e) => {
    if (!isRunning) e.target.select();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (isRunning) return;

      let val = parseInt(e.target.value, 10) || 0;
      const max = e.target.id === 'target-hours' ? 23 : 59;

      if (e.key === 'ArrowUp') {
        val = (val + 1 > max) ? 0 : val + 1;
      } else {
        val = (val - 1 < 0) ? max : val - 1;
      }

      e.target.value = String(val).padStart(2, '0');
      updateTargetTimeFromInputs();
    }
  });

  input.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (isRunning) return;

    let val = parseInt(e.target.value, 10) || 0;
    const max = e.target.id === 'target-hours' ? 23 : 59;
    const isUp = e.deltaY < 0;

    if (isUp) {
      val = (val + 1 > max) ? 0 : val + 1;
    } else {
      val = (val - 1 < 0) ? max : val - 1;
    }

    e.target.value = String(val).padStart(2, '0');
    updateTargetTimeFromInputs();
  }, { passive: false });
});

function updateTargetTimeFromInputs() {
  targetHours = parseInt(targetHoursInput.value, 10) || 0;
  targetMinutes = parseInt(targetMinutesInput.value, 10) || 0;

  if (!isRunning && timerInterval === null) {
    const diff = calculateSecondsToTarget();
    totalSeconds = diff;
    initialSeconds = diff;
    syncToDisplay();
  }
}

// Get target timestamp for the next occurrence of targetHours:targetMinutes:00
function getTargetTimestamp() {
  const now = new Date();
  const target = new Date(now.getTime());

  target.setHours(targetHours, targetMinutes, 0, 0);

  // If target time is <= now, assume it's for the next day
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }

  return target.getTime();
}

// Calculate remaining seconds from current system time to target time
function calculateSecondsToTarget() {
  const nowMs = Date.now();
  const targetMs = getTargetTimestamp();
  return Math.max(0, Math.floor(targetMs / 1000) - Math.floor(nowMs / 1000));
}

// Helper to format duration to HH:MM:SS
function formatDuration(secs) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// Actions
btnToggleTimer.addEventListener('click', () => {
  if (isRunning) {
    pauseTimer();
  } else {
    startTimer();
  }
});

function startTimer() {
  if (isRunning) return;

  // Capture target timestamp and compute remaining seconds from system time
  targetTimestamp = getTargetTimestamp();
  const nowMs = Date.now();
  totalSeconds = Math.max(0, Math.floor(targetTimestamp / 1000) - Math.floor(nowMs / 1000));
  if (totalSeconds <= 0) return;

  initialSeconds = totalSeconds;
  isRunning = true;

  // UI Changes
  timerInputWrapper.classList.add('hidden');
  countdownPreview.classList.remove('hidden');
  countdownPreview.textContent = formatDuration(totalSeconds);

  const formattedTarget = `${String(targetHours).padStart(2, '0')}:${String(targetMinutes).padStart(2, '0')}:00`;
  timerStatusLabel.textContent = `COUNTDOWN TO ${formattedTarget}`;

  updateControlButtons();

  timerInterval = setTimeout(tick, 1000 - (nowMs % 1000));

  syncToDisplay();
}

function pauseTimer() {
  if (!isRunning) return;

  isRunning = false;
  clearTimeout(timerInterval);
  timerInterval = null;
  updateControlButtons();
  syncToDisplay();
}

function tick() {
  if (!isRunning) return;

  const nowMs = Date.now();
  totalSeconds = Math.max(0, Math.floor(targetTimestamp / 1000) - Math.floor(nowMs / 1000));
  countdownPreview.textContent = formatDuration(totalSeconds);
  syncToDisplay();

  if (totalSeconds === 0) {
    isRunning = false;
    timerInterval = null;
    updateControlButtons();
    syncToDisplay();
  } else {
    timerInterval = setTimeout(tick, 1000 - (nowMs % 1000));
  }
}

function updateControlButtons() {
  if (isRunning) {
    btnToggleTimer.classList.remove('btn-success');
    btnToggleTimer.classList.add('btn-warning');
    toggleTimerText.textContent = 'Pause';
    toggleTimerIcon.innerHTML = '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>';
  } else {
    btnToggleTimer.classList.remove('btn-warning');
    btnToggleTimer.classList.add('btn-success');
    toggleTimerText.textContent = 'Start';
    toggleTimerIcon.innerHTML = '<path d="M8 5v14l11-7z"/>';
  }
}

// Validate and normalize 24h preset input (e.g. 1254 -> 12:54, 532 -> 05:32, 51 -> 05:01, 5 -> 05:00)
function normalizePresetTime(raw) {
  const val = raw.trim();
  if (val === "") return "";

  if (!/^[\d:]+$/.test(val)) return null;

  if (val.includes(':')) {
    const parts = val.split(':');
    if (parts.length !== 2 || parts[0] === "" || parts[1] === "") return null;
    const hr = parseInt(parts[0], 10);
    const min = parseInt(parts[1], 10);
    if (hr >= 0 && hr <= 23 && min >= 0 && min <= 59) {
      return `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    }
    return null;
  }

  if (val.length === 1) {
    return `${val.padStart(2, '0')}:00`;
  }
  if (val.length === 2) {
    return `${val[0].padStart(2, '0')}:${val[1].padStart(2, '0')}`;
  }
  if (val.length === 3) {
    const hr = parseInt(val[0], 10);
    const min = parseInt(val.slice(1), 10);
    if (min <= 59) {
      return `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    }
    return null;
  }
  if (val.length === 4) {
    const hr = parseInt(val.slice(0, 2), 10);
    const min = parseInt(val.slice(2), 10);
    if (hr <= 23 && min <= 59) {
      return `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    }
    return null;
  }

  return null;
}

// Preset Clicks & Inline Right-Click Editing
presetButtons.forEach((btn, idx) => {
  btn.addEventListener('click', () => {
    const timeStr = btn.getAttribute('data-time');
    if (!timeStr) return;

    const parts = timeStr.split(':');
    if (parts.length !== 2) return;

    if (isRunning || timerInterval !== null || !countdownPreview.classList.contains('hidden')) {
      isRunning = false;
      clearTimeout(timerInterval);
      timerInterval = null;
      targetTimestamp = null;
      timerInputWrapper.classList.remove('hidden');
      countdownPreview.classList.add('hidden');
      timerStatusLabel.textContent = 'SET TARGET TIME (24h)';
      updateControlButtons();
    }

    targetHoursInput.value = parts[0].padStart(2, '0');
    targetMinutesInput.value = parts[1].padStart(2, '0');

    updateTargetTimeFromInputs();
  });

  btn.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (btn.classList.contains('hidden')) return;

    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.className = 'preset-edit-input';
    input.maxLength = 5;
    input.placeholder = 'HH:MM';
    input.value = savedTargets[idx] || '';

    btn.classList.add('hidden');
    btn.parentNode.insertBefore(input, btn);
    input.focus();
    input.select();

    let finished = false;
    const finishEdit = (save, revertOnInvalid) => {
      if (finished) return;
      if (save) {
        const normalized = normalizePresetTime(input.value);
        if (normalized === null) {
          if (!revertOnInvalid) {
            input.classList.add('invalid');
            input.focus();
            input.select();
            return;
          }
        } else {
          savedTargets[idx] = normalized;
          localStorage.setItem('savedTargets', JSON.stringify(savedTargets));
          updatePresetButtonsUI();
        }
      }
      finished = true;
      input.remove();
      btn.classList.remove('hidden');
    };

    input.addEventListener('input', () => {
      input.value = input.value.replace(/[^\d:]/g, '');
      input.classList.remove('invalid');
    });

    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        finishEdit(true, false);
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        finishEdit(false, true);
      }
    });

    input.addEventListener('blur', () => {
      finishEdit(true, true);
    });
  });
});

// Display Sync Handler
function syncToDisplay() {
  if (window.electronAPI) {
    window.electronAPI.syncTimer({
      totalSeconds: totalSeconds,
      initialSeconds: initialSeconds,
      isRunning: isRunning,
      isOver: (totalSeconds === 0 && initialSeconds > 0)
    });
  }
}

// Display toggle button logic
btnToggleDisplay.addEventListener('click', () => {
  if (window.electronAPI) {
    window.electronAPI.getDisplayStatus().then(visible => {
      if (visible) {
        window.electronAPI.hideDisplay();
      } else {
        window.electronAPI.showDisplay();
      }
    });
  }
});

function updateDisplayBadge(visible) {
  if (visible) {
    displayBadge.classList.remove('disconnected');
    displayBadge.classList.add('connected');
    displayBadge.querySelector('.status-text').textContent = 'Display On';
    toggleDisplayText.textContent = 'Hide Display';
  } else {
    displayBadge.classList.remove('connected');
    displayBadge.classList.add('disconnected');
    displayBadge.querySelector('.status-text').textContent = 'Display Off';
    toggleDisplayText.textContent = 'Show Display';
  }
}

// Initial setup from target inputs
const now = new Date();
targetHoursInput.value = String(now.getHours()).padStart(2, '0');
targetMinutesInput.value = String(now.getMinutes()).padStart(2, '0');

updateTargetTimeFromInputs();
updateControlButtons();

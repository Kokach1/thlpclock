// DOM Elements
const targetHoursInput = document.getElementById('target-hours');
const targetMinutesInput = document.getElementById('target-minutes');
const timerInputWrapper = document.getElementById('timer-input-wrapper');
const countdownPreview = document.getElementById('countdown-preview');
const currentTimeVal = document.getElementById('current-time');
const timerStatusLabel = document.getElementById('timer-status-label');

const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const btnReset = document.getElementById('btn-reset');

const btnToggleDisplay = document.getElementById('btn-toggle-display');
const toggleDisplayText = document.getElementById('toggle-display-text');
const displayBadge = document.getElementById('display-status-badge');

const btnSettings = document.getElementById('btn-settings');
const settingsModal = document.getElementById('settings-modal');
const btnCloseSettings = document.getElementById('btn-close-settings');
const btnSaveSettings = document.getElementById('btn-save-settings');
const btnCancelSettings = document.getElementById('btn-cancel-settings');
const settingsTimeInputs = document.querySelectorAll('.settings-time-input');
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

// Live Current Time display synchronized to system second boundaries
function updateCurrentTime() {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  currentTimeVal.textContent = `${h}:${m}:${s}`;

  const msUntilNextSecond = 1000 - now.getMilliseconds();
  setTimeout(updateCurrentTime, msUntilNextSecond);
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

// Resolve the next occurrence of targetHours:targetMinutes in local system time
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
function calculateSecondsToTarget(targetMs = getTargetTimestamp(), nowMs = Date.now()) {
  const targetSec = Math.floor(targetMs / 1000);
  const nowSec = Math.floor(nowMs / 1000);
  return Math.max(0, targetSec - nowSec);
}

// Helper to format duration to HH:MM:SS
function formatDuration(secs) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// Actions
btnStart.addEventListener('click', startTimer);
btnPause.addEventListener('click', pauseTimer);
btnReset.addEventListener('click', resetTimer);

function startTimer() {
  if (isRunning) return;

  // Recalculate target seconds right as we start
  totalSeconds = calculateSecondsToTarget();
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

  expectedTime = Date.now() + 1000;
  timerInterval = setTimeout(tick, 1000);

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

function resetTimer() {
  isRunning = false;
  clearTimeout(timerInterval);
  timerInterval = null;

  // UI Restore
  timerInputWrapper.classList.remove('hidden');
  countdownPreview.classList.add('hidden');
  timerStatusLabel.textContent = 'SET TARGET TIME (24h)';

  // Recalculate from target inputs
  updateTargetTimeFromInputs();
  updateControlButtons();
  syncToDisplay();
}

function tick() {
  if (!isRunning) return;

  const drift = Date.now() - expectedTime;

  if (totalSeconds > 0) {
    totalSeconds--;
    countdownPreview.textContent = formatDuration(totalSeconds);
    syncToDisplay();

    if (totalSeconds === 0) {
      isRunning = false;
      timerInterval = null;
      updateControlButtons();
      syncToDisplay();
    } else {
      expectedTime += 1000;
      timerInterval = setTimeout(tick, Math.max(0, 1000 - drift));
    }
  }
}

function updateControlButtons() {
  if (isRunning) {
    btnStart.disabled = true;
    btnPause.disabled = false;
  } else {
    btnStart.disabled = false;
    btnPause.disabled = true;
  }
}

// Preset Clicks
presetButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    const timeStr = btn.getAttribute('data-time');
    if (!timeStr) return;

    const parts = timeStr.split(':');
    if (parts.length !== 2) return;

    // Reset timer state if running
    if (isRunning || timerInterval !== null) {
      resetTimer();
    }

    targetHoursInput.value = parts[0].padStart(2, '0');
    targetMinutesInput.value = parts[1].padStart(2, '0');

    updateTargetTimeFromInputs();
  });
});

// Settings Modal interactions
btnSettings.addEventListener('click', () => {
  // Populate settings modal with current values
  settingsTimeInputs.forEach((input, idx) => {
    input.value = savedTargets[idx] || "";
  });
  settingsModal.classList.remove('hidden');
});

btnCloseSettings.addEventListener('click', closeSettings);
btnCancelSettings.addEventListener('click', closeSettings);

function closeSettings() {
  settingsModal.classList.add('hidden');
}

btnSaveSettings.addEventListener('click', () => {
  const newTargets = [];
  let hasError = false;

  settingsTimeInputs.forEach(input => {
    let val = input.value.trim();
    if (val === "") {
      newTargets.push("");
      return;
    }

    // Basic HH:MM regex validation
    const regex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (!regex.test(val)) {
      // Try to auto-correct e.g. "9:30" to "09:30" or "10" to "10:00"
      if (/^\d{1,2}$/.test(val)) {
        let hr = parseInt(val, 10);
        if (hr >= 0 && hr <= 23) {
          val = String(hr).padStart(2, '0') + ":00";
        } else {
          hasError = true;
        }
      } else if (/^\d{1,2}:\d{1,2}$/.test(val)) {
        const parts = val.split(':');
        let hr = parseInt(parts[0], 10);
        let min = parseInt(parts[1], 10);
        if (hr >= 0 && hr <= 23 && min >= 0 && min <= 59) {
          val = `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
        } else {
          hasError = true;
        }
      } else {
        hasError = true;
      }
    }

    if (!hasError) {
      newTargets.push(val);
    }
  });

  if (hasError) {
    alert("Please enter target times in standard 24h format (HH:MM), e.g., 14:30.");
    return;
  }

  savedTargets = newTargets;
  localStorage.setItem('savedTargets', JSON.stringify(savedTargets));
  updatePresetButtonsUI();
  closeSettings();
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

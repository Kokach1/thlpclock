// DOM Elements
const hoursInput = document.getElementById('hours');
const minutesInput = document.getElementById('minutes');
const secondsInput = document.getElementById('seconds');

const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const btnReset = document.getElementById('btn-reset');

const btnShowDisplay = document.getElementById('btn-show-display');
const btnHideDisplay = document.getElementById('btn-hide-display');
const displayBadge = document.getElementById('display-status-badge');

const presetButtons = document.querySelectorAll('.btn-preset');

// Timer State
let totalSeconds = 0;
let initialSeconds = 0;
let isRunning = false;
let timerInterval = null;
let expectedTime = null;

// Initial state updates
updateTimeFromInputs();
syncDisplayStatus();

// Check initial window status
if (window.electronAPI) {
  window.electronAPI.getDisplayStatus().then(visible => {
    updateDisplayBadge(visible);
  });

  window.electronAPI.onDisplayStatus((status) => {
    updateDisplayBadge(status.visible);
  });
}

// Focus / Keypress / Wheel Input Event Listeners
[hoursInput, minutesInput, secondsInput].forEach(input => {
  // Pad with zeroes on blur
  input.addEventListener('blur', (e) => {
    let val = parseInt(e.target.value, 10) || 0;
    const max = e.target.id === 'hours' ? 99 : 59;
    if (val < 0) val = 0;
    if (val > max) val = max;
    e.target.value = String(val).padStart(2, '0');
    updateTimeFromInputs();
  });

  // Numeric input formatting and auto-tabbing
  input.addEventListener('input', (e) => {
    let val = e.target.value.replace(/\D/g, ''); // Digits only
    if (val.length > 2) {
      val = val.slice(0, 2);
    }
    e.target.value = val;

    // Auto-advance cursor
    if (val.length === 2) {
      if (e.target.id === 'hours') {
        minutesInput.focus();
        minutesInput.select();
      } else if (e.target.id === 'minutes') {
        secondsInput.focus();
        secondsInput.select();
      }
    }
    updateTimeFromInputs();
  });

  // Backspace navigation & Select-all click
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && e.target.value.length === 0) {
      if (e.target.id === 'seconds') {
        minutesInput.focus();
        minutesInput.select();
      } else if (e.target.id === 'minutes') {
        hoursInput.focus();
        hoursInput.select();
      }
    }
  });

  input.addEventListener('click', (e) => {
    if (!isRunning) {
      e.target.select();
    }
  });

  // Arrow Keys Navigation
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (isRunning) return;

      let val = parseInt(e.target.value, 10) || 0;
      const max = e.target.id === 'hours' ? 99 : 59;

      if (e.key === 'ArrowUp') {
        val = (val + 1 > max) ? 0 : val + 1;
      } else {
        val = (val - 1 < 0) ? max : val - 1;
      }

      e.target.value = String(val).padStart(2, '0');
      updateTimeFromInputs();
    }
  });

  // Mouse Scroll support
  input.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (isRunning) return;

    let val = parseInt(e.target.value, 10) || 0;
    const max = e.target.id === 'hours' ? 99 : 59;
    const isUp = e.deltaY < 0;

    if (isUp) {
      val = (val + 1 > max) ? 0 : val + 1;
    } else {
      val = (val - 1 < 0) ? max : val - 1;
    }

    e.target.value = String(val).padStart(2, '0');
    updateTimeFromInputs();
  }, { passive: false });
});

// Calculate current duration from fields
function updateTimeFromInputs() {
  const h = parseInt(hoursInput.value, 10) || 0;
  const m = parseInt(minutesInput.value, 10) || 0;
  const s = parseInt(secondsInput.value, 10) || 0;

  totalSeconds = (h * 3600) + (m * 60) + s;
  
  if (!isRunning && timerInterval === null) {
    initialSeconds = totalSeconds;
  }
  syncToDisplay();
}

// Convert seconds back into HTML inputs
function updateInputsFromTime() {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;

  hoursInput.value = String(h).padStart(2, '0');
  minutesInput.value = String(m).padStart(2, '0');
  secondsInput.value = String(s).padStart(2, '0');
}

// Control Actions
btnStart.addEventListener('click', startTimer);
btnPause.addEventListener('click', pauseTimer);
btnReset.addEventListener('click', resetTimer);

function startTimer() {
  if (isRunning) return;
  if (totalSeconds <= 0) return; // Cannot start empty timer

  isRunning = true;
  setInputEditing(false);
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

  totalSeconds = initialSeconds;
  updateInputsFromTime();
  setInputEditing(true);
  updateControlButtons();
  syncToDisplay();
}

// Core tick calculation with time drift correction
function tick() {
  if (!isRunning) return;

  const drift = Date.now() - expectedTime;
  
  if (totalSeconds > 0) {
    totalSeconds--;
    updateInputsFromTime();
    syncToDisplay();

    if (totalSeconds === 0) {
      // Finished
      isRunning = false;
      timerInterval = null;
      updateControlButtons();
      syncToDisplay(); // Updates screen overlay / flashing indicator
    } else {
      // Adjust standard 1000ms delay to correct execution drift
      expectedTime += 1000;
      timerInterval = setTimeout(tick, Math.max(0, 1000 - drift));
    }
  }
}

// Lock/Unlock editing
function setInputEditing(allow) {
  hoursInput.disabled = !allow;
  minutesInput.disabled = !allow;
  secondsInput.disabled = !allow;
}

// Disable/Enable appropriate control buttons
function updateControlButtons() {
  if (isRunning) {
    btnStart.disabled = true;
    btnPause.disabled = false;
  } else {
    btnStart.disabled = (totalSeconds <= 0);
    btnPause.disabled = true;
  }
}

// Preset Handlers
presetButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    const secs = parseInt(btn.getAttribute('data-seconds'), 10);
    
    // Stop running timer before applying preset
    if (isRunning || timerInterval !== null) {
      resetTimer();
    }

    totalSeconds = secs;
    initialSeconds = secs;
    updateInputsFromTime();
    updateControlButtons();
    syncToDisplay();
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

// Secondary display actions
btnShowDisplay.addEventListener('click', () => {
  if (window.electronAPI) {
    window.electronAPI.showDisplay();
  }
});

btnHideDisplay.addEventListener('click', () => {
  if (window.electronAPI) {
    window.electronAPI.hideDisplay();
  }
});

function updateDisplayBadge(visible) {
  if (visible) {
    displayBadge.classList.remove('disconnected');
    displayBadge.classList.add('connected');
    displayBadge.querySelector('.status-text').textContent = 'Display On';
    btnShowDisplay.disabled = true;
    btnHideDisplay.disabled = false;
  } else {
    displayBadge.classList.remove('connected');
    displayBadge.classList.add('disconnected');
    displayBadge.querySelector('.status-text').textContent = 'Display Off';
    btnShowDisplay.disabled = false;
    btnHideDisplay.disabled = true;
  }
}

function syncDisplayStatus() {
  if (window.electronAPI) {
    window.electronAPI.getDisplayStatus().then(updateDisplayBadge);
  }
}

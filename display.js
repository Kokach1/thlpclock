const textEl = document.getElementById('countdown-text');

// Auto-scale typography to fit the top zone of the screen
// The clock sits in the top ~28% of the screen above the image text.
// We limit both width and height fraction to keep it contained.
function scaleText() {
  const width = window.innerWidth;
  const height = window.innerHeight;

  // Horizontal: 17% of width is safe for 8-char HH:MM:SS
  // Vertical: 22% of height keeps it in the top safe zone
  const fontWidthScale = width * 0.165;
  const fontHeightScale = height * 0.22;
  
  const idealSize = Math.min(fontWidthScale, fontHeightScale);
  textEl.style.fontSize = `${idealSize}px`;
}

// Format seconds into HH:MM:SS
function formatTime(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;

  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// Listen for updates from Control Panel
if (window.electronAPI) {
  window.electronAPI.onTimerSync((data) => {
    // Update text
    textEl.textContent = formatTime(data.totalSeconds);

    // Toggle styling if timer is over
    if (data.isOver) {
      textEl.classList.add('time-up');
    } else {
      textEl.classList.remove('time-up');
    }
  });
}

// Window Event Listeners
window.addEventListener('resize', scaleText);
window.addEventListener('DOMContentLoaded', scaleText);

// Close fullscreen display with Escape key
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (window.electronAPI) {
      window.electronAPI.hideDisplay();
    }
  }
});

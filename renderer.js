const api = window.tomatoApi;

const clockEl = document.getElementById('clock');
const tomatoEl = document.getElementById('tomato');
const countdownEl = document.getElementById('countdown');
const settingsEl = document.getElementById('settings');
const durationEl = document.getElementById('duration');
const startBtn = document.getElementById('startBtn');
const cancelBtn = document.getElementById('cancelBtn');

let tickTimer = null;
let alertTimeout = null;
let endTime = 0;
let totalMs = 0;
let running = false;
let alerting = false;
let audioContext = null;

function pad(value) {
  return String(value).padStart(2, '0');
}

function updateClock() {
  const now = new Date();
  clockEl.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

function colorForProgress(progress) {
  const clamped = Math.max(0, Math.min(1, progress));
  const hue = Math.round(160 * (1 - clamped));
  return `hsl(${hue} 62% 52%)`;
}

function renderIdle() {
  tomatoEl.style.setProperty('--tomato-color', colorForProgress(0));
  countdownEl.textContent = '';
  tomatoEl.classList.add('idle');
}

function renderRunning() {
  const remaining = Math.max(0, endTime - Date.now());
  const progress = totalMs > 0 ? 1 - remaining / totalMs : 0;
  tomatoEl.style.setProperty('--tomato-color', colorForProgress(progress));
  countdownEl.textContent = `${pad(Math.floor(remaining / 60000))}:${pad(Math.floor((remaining % 60000) / 1000))}`;
  if (remaining <= 0) finishTimer();
}

function ensureAudio() {
  try {
    if (!audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioContext = new AudioContextClass();
    }
    if (audioContext && audioContext.state === 'suspended') audioContext.resume();
  } catch (error) {
    audioContext = null;
  }
}

function playDing() {
  ensureAudio();
  if (!audioContext) return;
  try {
    const now = audioContext.currentTime;
    [
      { frequency: 880, volume: 0.13 },
      { frequency: 1320, volume: 0.06 }
    ].forEach((tone) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = tone.frequency;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(tone.volume, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + 1);
    });
  } catch (error) {
    // A missing audio device must not break the timer.
  }
}

function finishTimer() {
  clearInterval(tickTimer);
  tickTimer = null;
  running = false;
  alerting = true;

  tomatoEl.style.setProperty('--tomato-color', 'hsl(0 75% 52%)');
  countdownEl.textContent = '时间到';

  api.timerFinished();
  playDing();

  clearTimeout(alertTimeout);
  alertTimeout = setTimeout(() => {
    alerting = false;
    renderIdle();
    api.alertDone();
  }, 2200);
}

function startTimer(minutes) {
  clearInterval(tickTimer);
  clearTimeout(alertTimeout);
  if (alerting) {
    alerting = false;
    api.alertDone();
  }

  ensureAudio();
  totalMs = minutes * 60 * 1000;
  endTime = Date.now() + totalMs;
  running = true;
  settingsEl.classList.add('hidden');
  tomatoEl.classList.remove('idle');
  renderRunning();
  tickTimer = setInterval(renderRunning, 200);
}

function openSettings() {
  settingsEl.classList.remove('hidden');
  durationEl.focus();
}

function closeSettings() {
  settingsEl.classList.add('hidden');
}

document.addEventListener('dblclick', (event) => {
  if (event.target.closest('button, select, #settings')) return;
  openSettings();
});

document.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  api.showContextMenu();
});

let dragging = false;
let startMouse = { x: 0, y: 0 };
let startWindow = { x: 0, y: 0 };

document.addEventListener('mousedown', async (event) => {
  if (event.button !== 0) return;
  if (event.target.closest('button, select, #settings')) return;
  const position = await api.getPosition();
  dragging = true;
  startMouse = { x: event.screenX, y: event.screenY };
  startWindow = { x: position[0], y: position[1] };
});

window.addEventListener('mousemove', (event) => {
  if (!dragging) return;
  const x = startWindow.x + (event.screenX - startMouse.x);
  const y = startWindow.y + (event.screenY - startMouse.y);
  api.setPosition(Math.round(x), Math.round(y));
});

window.addEventListener('mouseup', () => {
  dragging = false;
});

startBtn.addEventListener('click', () => startTimer(Number(durationEl.value)));
cancelBtn.addEventListener('click', closeSettings);
api.onOpenSettings(openSettings);

updateClock();
setInterval(updateClock, 250);
renderIdle();

// ============================================================
//  Утилиты
// ============================================================
const prefersReducedMotion =
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const isMobile = () => window.innerWidth < 600;

// ============================================================
//  Звук: SFX + фоновая музыка (Web Audio API)
// ============================================================
let audioCtx = null;
let sfxOn = true;
let musicOn = false;
let musicTimer = null;
let musicOscillators = [];

function ensureAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function playTone(freq, duration = 0.25, type = 'sine', volume = 0.08) {
  if (!sfxOn) return;
  const ctx = ensureAudio();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

function playDing() {
  playTone(880, 0.2, 'sine', 0.07);
}

function playJingleSfx() {
  if (!sfxOn) return;
  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
  notes.forEach((f, i) =>
    setTimeout(() => playTone(f, 0.55, 'triangle', 0.14), i * 150)
  );
}

// --- Фоновая музыка: Jingle Bells (зациклено) ---
function stopMusic() {
  musicOn = false;
  if (musicTimer) {
    clearTimeout(musicTimer);
    musicTimer = null;
  }
  musicOscillators.forEach(osc => {
    try { osc.stop(0); } catch (e) { /* уже остановлен */ }
  });
  musicOscillators = [];
}

function startMusic() {
  musicOn = true;
  playJingleBells();
}

function playJingleBells() {
  if (!musicOn) return;
  const ctx = ensureAudio();
  if (!ctx) return;

  const beat = 0.32;
  let t = ctx.currentTime + 0.1;

  const notes = {
    C: 261.63, D: 293.66, E: 329.63, F: 349.23, G: 392.00
  };

  // Jingle Bells: [нота, долей]
  const sequence = [
    ['E', 1], ['E', 1], ['E', 2],
    ['E', 1], ['E', 1], ['E', 2],
    ['E', 1], ['G', 1], ['C', 1], ['D', 1], ['E', 4],
    ['F', 1], ['F', 1], ['F', 1], ['F', 1],
    ['F', 1], ['E', 1], ['E', 1], ['E', 1],
    ['E', 1], ['D', 1], ['D', 1], ['E', 1],
    ['D', 2], ['G', 2],
    // Вторая строчка (вариация)
    ['E', 1], ['E', 1], ['E', 2],
    ['E', 1], ['E', 1], ['E', 2],
    ['E', 1], ['G', 1], ['C', 1], ['D', 1], ['E', 4],
    ['F', 1], ['F', 1], ['F', 1], ['F', 1],
    ['F', 1], ['E', 1], ['E', 1], ['E', 1],
    ['G', 1], ['G', 1], ['F', 1], ['D', 1],
    ['C', 4]
  ];

  for (const [note, beats] of sequence) {
    const freq = notes[note];
    const dur = beats * beat * 0.9;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;

    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.09, t + 0.02);
    gain.gain.setValueAtTime(0.09, t + dur * 0.5);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);

    musicOscillators.push(osc);
    t += dur + 0.02;
  }

  // Чистим массив от отработавших осцилляторов
  musicOscillators = musicOscillators.filter(osc => {
    try { osc.stop(0); } catch (e) { /* ok */ }
    return false;
  });

  // Повторяем мелодию через паузу
  const totalDuration = (t - ctx.currentTime) * 1000 + 1500;
  musicTimer = setTimeout(() => {
    if (musicOn) playJingleBells();
  }, totalDuration);
}

// ============================================================
//  Кнопки звука
// ============================================================
const sfxToggle = document.getElementById('sfxToggle');
const musicToggle = document.getElementById('musicToggle');

sfxToggle.addEventListener('click', () => {
  sfxOn = !sfxOn;
  sfxToggle.textContent = sfxOn ? '🔔' : '🔕';
  sfxToggle.classList.toggle('off', !sfxOn);
  if (sfxOn) playDing();
});

musicToggle.addEventListener('click', () => {
  const ctx = ensureAudio();
  if (!ctx) return;

  if (musicOn) {
    stopMusic();
    musicToggle.textContent = '🎵';
    musicToggle.classList.add('off');
  } else {
    startMusic();
    musicToggle.textContent = '🎶';
    musicToggle.classList.remove('off');
  }
});

// ============================================================
//  Canvas: снег + мерцающие звёзды
// ============================================================
const snowCanvas = document.getElementById('snow');
const snowCtx = snowCanvas.getContext('2d');
let flakes = [];
let stars = [];

function createFlake() {
  return {
    x: Math.random() * snowCanvas.width,
    y: Math.random() * snowCanvas.height,
    r: Math.random() * 2.6 + 0.8,
    speed: Math.random() * 1.4 + 0.4,
    drift: Math.random() * 0.8 - 0.4,
    opacity: Math.random() * 0.55 + 0.45,
  };
}

function createStar() {
  return {
    x: Math.random() * snowCanvas.width,
    y: Math.random() * snowCanvas.height * 0.55,
    r: Math.random() * 1.3 + 0.4,
    phase: Math.random() * Math.PI * 2,
    speed: Math.random() * 0.025 + 0.008,
  };
}

function resizeSnowCanvas() {
  snowCanvas.width = window.innerWidth;
  snowCanvas.height = window.innerHeight;

  const flakeCount = isMobile()
    ? Math.min(55, Math.max(25, Math.floor(window.innerWidth / 14)))
    : Math.min(140, Math.max(45, Math.floor(window.innerWidth / 11)));

  flakes = [];
  for (let i = 0; i < flakeCount; i++) flakes.push(createFlake());

  stars = [];
  const starCount = isMobile()
    ? 15
    : Math.min(40, Math.floor(window.innerWidth / 35));
  for (let i = 0; i < starCount; i++) stars.push(createStar());
}

function drawSnowScene() {
  snowCtx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);

  const radiusScale = isMobile() ? 0.75 : 1;

  // Звёзды
  for (const s of stars) {
    s.phase += s.speed;
    const alpha = 0.35 + Math.sin(s.phase) * 0.45;
    snowCtx.beginPath();
    snowCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    snowCtx.fillStyle = `rgba(255, 240, 180, ${Math.max(0, alpha)})`;
    snowCtx.fill();
  }

  // Снег
  for (const f of flakes) {
    snowCtx.beginPath();
    snowCtx.arc(f.x, f.y, f.r * radiusScale, 0, Math.PI * 2);
    snowCtx.fillStyle = `rgba(255, 255, 255, ${f.opacity})`;
    snowCtx.fill();

    f.y += f.speed;
    f.x += f.drift;

    if (f.y > snowCanvas.height + 5) {
      f.y = -5;
      f.x = Math.random() * snowCanvas.width;
    }
    if (f.x > snowCanvas.width + 5) f.x = -5;
    if (f.x < -5) f.x = snowCanvas.width + 5;
  }

  requestAnimationFrame(drawSnowScene);
}

// ============================================================
//  Canvas: фейерверки
// ============================================================
const fwCanvas = document.getElementById('fireworks');
const fwCtx = fwCanvas.getContext('2d');
let particles = [];

function resizeFwCanvas() {
  fwCanvas.width = window.innerWidth;
  fwCanvas.height = window.innerHeight;
}

const FW_COLORS = [
  '#c1121f', '#e63946', '#ffd700', '#ffed4e',
  '#2a9d8f', '#4ade80', '#f8f9ff'
];

function spawnFirework(x, y) {
  const color = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
  const count = isMobile() ? 30 : 55;
  const baseSpeed = 3.5;

  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
    const speed = baseSpeed * (0.4 + Math.random() * 0.8);

    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      decay: 0.012 + Math.random() * 0.01,
      color,
      size: 1.5 + Math.random() * 2,
      gravity: 0.04,
    });
  }
}

function drawFireworks() {
  fwCtx.clearRect(0, 0, fwCanvas.width, fwCanvas.height);

  // След от частиц (лёгкое затемнение)
  fwCtx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  fwCtx.fillRect(0, 0, fwCanvas.width, fwCanvas.height);

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += p.gravity;
    p.vx *= 0.99;
    p.vy *= 0.99;
    p.life -= p.decay;

    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }

    fwCtx.globalAlpha = p.life;
    fwCtx.fillStyle = p.color;
    fwCtx.beginPath();
    fwCtx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
    fwCtx.fill();
  }

  fwCtx.globalAlpha = 1;
  requestAnimationFrame(drawFireworks);
}

// Автоматический запуск фейерверков
let autoFireworksTimer = null;

function startAutoFireworks() {
  if (prefersReducedMotion) return;
  if (autoFireworksTimer) return;

  const launch = () => {
    const x = Math.random() * fwCanvas.width;
    const y = fwCanvas.height * (0.15 + Math.random() * 0.35);
    spawnFirework(x, y);
  };

  // Первый запуск быстро, потом случайные интервалы
  const tick = () => {
    launch();
    autoFireworksTimer = setTimeout(tick, 1800 + Math.random() * 2500);
  };
  tick();
}

// ============================================================
//  Гирлянда
// ============================================================
const garland = document.getElementById('garland');
const lightColors = ['#c1121f', '#ffd700', '#2a9d8f', '#f8f9ff', '#e63946', '#4ade80'];

function buildGarland() {
  garland.innerHTML = '';
  const count = Math.min(18, Math.max(8, Math.floor(window.innerWidth / 60)));
  for (let i = 0; i < count; i++) {
    const color = lightColors[i % lightColors.length];
    const light = document.createElement('div');
    light.className = 'light';
    light.style.color = color;
    light.style.background = color;
    light.style.animationDelay = (i * 0.14) + 's';
    garland.appendChild(light);
  }
}

// ============================================================
//  Дед Мороз — запуск полёта
// ============================================================
const santaEl = document.getElementById('santa');

function launchSanta() {
  if (prefersReducedMotion) return;
  santaEl.classList.remove('fly');
  // Принудительный reflow, чтобы анимация перезапустилась
  void santaEl.offsetWidth;
  santaEl.classList.add('fly');
}

// Полёт Деда Мороза каждые ~35 секунд
function scheduleSanta() {
  if (prefersReducedMotion) return;
  setTimeout(() => {
    launchSanta();
    scheduleSanta();
  }, 35000);
}

// ============================================================
//  Сборка снеговика
// ============================================================
const TOTAL_PARTS = 9;
const placed = new Set();

const buttons        = document.querySelectorAll('.part-btn');
const hint           = document.getElementById('hint');
const progressFill   = document.getElementById('progressFill');
const progressCount  = document.getElementById('progressCount');
const snowmanSvg     = document.getElementById('snowmanSvg');
const modal          = document.getElementById('modal');
const closeModalBtn  = document.getElementById('closeModal');
const moreCongratsBtn = document.getElementById('moreCongrats');
const resetBtn       = document.getElementById('resetBtn');
const confetti       = document.getElementById('confetti');

const modalEmoji = document.getElementById('congratsEmoji');
const modalTitle = document.getElementById('modalTitle');
const modalText  = document.getElementById('congratsText');

const DEFAULT_HINT = 'Нажимай на детали — они появятся на снеговике';
let modalTimeout = null;

// --- 8 поздравлений ---
const greetings = [
  {
    emoji: '🎄✨🎁',
    title: 'С Новым годом!',
    text: 'Пусть новый год принесёт счастье, здоровье и исполнение самых заветных желаний!'
  },
  {
    emoji: '⭐🎄⭐',
    title: 'Светлого Рождества!',
    text: 'Пусть в вашем доме всегда будут мир, добро и тепло близких людей.'
  },
  {
    emoji: '🎅🔔🎄',
    title: 'Счастливого Нового года!',
    text: 'Пусть каждый день нового года будет наполнен радостью, смехом и яркими событиями!'
  },
  {
    emoji: '❄️🎁❄️',
    title: 'С Рождеством Христовым!',
    text: 'Волшебства, чудес и светлых мгновений рядом с самыми близкими!'
  },
  {
    emoji: '🌟🎄🌟',
    title: 'С Новым годом и Рождеством!',
    text: 'Пусть всё задуманное сбудется, а новый год принесёт только лучшее!'
  },
  {
    emoji: '⛄❤️🎄',
    title: 'Волшебного Нового года!',
    text: 'Пусть снежинки кружатся в танце, а сердце наполняется теплом и радостью!'
  },
  {
    emoji: '🕯️🎄🕯️',
    title: 'Тёплого Рождества!',
    text: 'Семейного уюта, добрых встреч и светлых надежд в новом году!'
  },
  {
    emoji: '✨🎅✨',
    title: 'С праздником!',
    text: 'Пусть Дед Мороз исполнит все желания, а новый год станет самым счастливым!'
  },
];

let lastGreetingIndex = -1;

function pickGreeting() {
  let idx;
  do {
    idx = Math.floor(Math.random() * greetings.length);
  } while (idx === lastGreetingIndex && greetings.length > 1);
  lastGreetingIndex = idx;
  return greetings[idx];
}

function renderGreeting() {
  const g = pickGreeting();
  modalEmoji.textContent = g.emoji;
  modalTitle.textContent = g.title;
  modalText.textContent  = g.text;
}

// --- Клики по палитре ---
buttons.forEach(btn => {
  btn.addEventListener('click', () => {
    const part = btn.dataset.add;
    if (placed.has(part)) return;

    placed.add(part);
    btn.disabled = true;

    document.querySelectorAll(`[data-part="${part}"]`).forEach(el => {
      el.classList.add('visible');
    });

    playDing();
    updateProgress();

    if (placed.size === TOTAL_PARTS) {
      hint.textContent = 'Снеговик готов! 🎉';
      snowmanSvg.classList.add('complete');
      clearTimeout(modalTimeout);
      modalTimeout = setTimeout(() => {
        playJingleSfx();
        // Фейерверк в честь сборки — 5 залпов
        if (!prefersReducedMotion) {
          for (let i = 0; i < 5; i++) {
            setTimeout(() => {
              const x = fwCanvas.width * (0.2 + Math.random() * 0.6);
              const y = fwCanvas.height * (0.2 + Math.random() * 0.3);
              spawnFirework(x, y);
            }, i * 280);
          }
        }
        openModal();
      }, 1000);
    }
  });
});

function updateProgress() {
  const pct = (placed.size / TOTAL_PARTS) * 100;
  progressFill.style.width = pct + '%';
  progressCount.textContent = placed.size;

  if (placed.size < TOTAL_PARTS) {
    hint.textContent = `Собрано ${placed.size} из ${TOTAL_PARTS} деталей`;
  }
}

// --- Модальное окно ---
function openModal() {
  if (placed.size < TOTAL_PARTS) return;
  renderGreeting();
  modal.classList.remove('hidden');
  spawnConfetti();
}

function closeModal() {
  modal.classList.add('hidden');
  setTimeout(() => { confetti.innerHTML = ''; }, 450);
}

closeModalBtn.addEventListener('click', closeModal);

modal.addEventListener('click', e => {
  if (e.target === modal) closeModal();
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeModal();
});

moreCongratsBtn.addEventListener('click', () => {
  renderGreeting();
  playDing();
  spawnConfetti();
  modalText.animate(
    [
      { opacity: 0, transform: 'translateY(8px)' },
      { opacity: 1, transform: 'translateY(0)' }
    ],
    { duration: 350, easing: 'ease-out' }
  );
});

// --- Конфетти ---
function spawnConfetti() {
  confetti.innerHTML = '';

  const colors = ['#c1121f', '#e63946', '#ffd700', '#2a9d8f', '#4ade80', '#f8f9ff', '#8b0f13'];
  const count = isMobile() ? 50 : 80;

  for (let i = 0; i < count; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = Math.random() * 100 + '%';
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDuration = (Math.random() * 2 + 2.2) + 's';
    piece.style.animationDelay = (Math.random() * 1.2) + 's';
    piece.style.width  = (Math.random() * 7 + 5) + 'px';
    piece.style.height = (Math.random() * 9 + 8) + 'px';
    piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
    confetti.appendChild(piece);
  }
}

// --- Сброс ---
resetBtn.addEventListener('click', () => {
  placed.clear();
  buttons.forEach(b => { b.disabled = false; });
  document.querySelectorAll('.snowman-svg .part').forEach(el => {
    el.classList.remove('visible');
  });
  snowmanSvg.classList.remove('complete');

  progressFill.style.width = '0%';
  progressCount.textContent = 0;
  hint.textContent = DEFAULT_HINT;

  modal.classList.add('hidden');
  confetti.innerHTML = '';
  clearTimeout(modalTimeout);
});

// ============================================================
//  Инициализация + resize
// ============================================================
function handleResize() {
  resizeSnowCanvas();
  resizeFwCanvas();
  buildGarland();
}

window.addEventListener('resize', handleResize);

function init() {
  handleResize();

  drawSnowScene();
  drawFireworks();

  startAutoFireworks();
  scheduleSanta();

  // Первый пролёт Деда Мороза — через 2 секунды после загрузки
  setTimeout(launchSanta, 2000);
}

init();
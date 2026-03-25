/**
 * CPR-Training Mini-Game
 * Levels: 3
 * Parameter: Tiefe (Haltedauer) + Tempo (BPM)
 */

const Game = (() => {

  // ── Level-Definitionen ──────────────────────────────────────────
  const LEVELS = [
    {
      id: 0,
      tag: 'Level 1',
      name: 'Takt finden',
      duration: 20,
      targetBpm: 100,
      bpmTol: 20,
      depthRequired: false,
      minHoldMs: 0,
      maxHoldMs: 99999,
      desc: 'Finde den richtigen Rhythmus. Drücke die Leertaste gleichmäßig im Takt — 100 Mal pro Minute. Die Tiefe spielt hier noch keine Rolle.',
      goal: '<strong>Ziel:</strong> 80–120 BPM &nbsp;·&nbsp; Dauer: 20 Sek.',
      feedback: {
        good: 'Perfekter Rhythmus — genau 100 BPM ist das Ziel bei realer CPR.',
        ok:   'Solider Ansatz! Versuche den Takt noch gleichmäßiger zu halten.',
        bad:  'Der Rhythmus war unregelmäßig. Stell dir einen Metronom-Beat vor.'
      }
    },
    {
      id: 1,
      tag: 'Level 2',
      name: 'Tiefe üben',
      duration: 20,
      targetBpm: 100,
      bpmTol: 30,
      depthRequired: true,
      minHoldMs: 700,
      maxHoldMs: 1400,
      desc: 'Jetzt kommt es auf die Tiefe an. Halte die Taste lange genug gedrückt — das simuliert eine Kompression von 5–6 cm. Das Tempo ist noch frei.',
      goal: '<strong>Ziel:</strong> Tiefe 5–6 cm (Taste 0,7–1,4 Sek. halten) &nbsp;·&nbsp; Tempo frei',
      feedback: {
        good: 'Ausgezeichnete Tiefe! 5–6 cm sind klinisch entscheidend für die Blutversorgung.',
        ok:   'Meistens gut — achte darauf, nie zu flach zu drücken.',
        bad:  'Zu flach! In der Realität würde das Herz nicht ausreichend Blut pumpen.'
      }
    },
    {
      id: 2,
      tag: 'Level 3',
      name: 'Kombination',
      duration: 25,
      targetBpm: 100,
      bpmTol: 15,
      depthRequired: true,
      minHoldMs: 700,
      maxHoldMs: 1400,
      desc: 'Jetzt kommt beides zusammen: richtiges Tempo UND richtige Tiefe gleichzeitig. Genau das ist echte Herzdruckmassage.',
      goal: '<strong>Ziel:</strong> 85–115 BPM + Tiefe 5–6 cm &nbsp;·&nbsp; Dauer: 25 Sek.',
      feedback: {
        good: 'Klinikqualität! Du beherrschst Rhythmus und Tiefe gleichzeitig.',
        ok:   'Fast perfekt — entweder Tempo oder Tiefe braucht noch etwas Feinschliff.',
        bad:  'Fokussiere dich auf beides gleichzeitig. Rhythmus + Kraft ist die Herausforderung.'
      }
    }
  ];

  // ── State ───────────────────────────────────────────────────────
  let unlocked   = [true, false, false];
  let stars      = [0, 0, 0];
  let currentLvl = 0;

  let gameActive   = false;
  let isDown       = false;
  let pressStart   = null;
  let lastRelease  = null;

  let score        = 0;
  let pressCount   = 0;
  let goodDepth    = 0;
  let goodBpm      = 0;
  let bpmHistory   = [];

  let timerInt     = null;
  let ekgInt       = null;
  let depthInt     = null;
  let timeLeft     = 30;

  let ekgPoints    = [];
  let dotIdx       = 0;

  // ── Screens ─────────────────────────────────────────────────────
  function setScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
  }

  function showMap() {
    clearAll();
    renderMap();
    setScreen('s-map');
  }

  function renderMap() {
    const done = stars.filter(s => s > 0).length;
    document.getElementById('prog-txt').textContent = done + ' / ' + LEVELS.length + ' Level';
    document.getElementById('prog-fill').style.width = (done / LEVELS.length * 100) + '%';

    document.getElementById('lvl-grid').innerHTML = LEVELS.map((l, i) => `
      <div class="lvl-card${!unlocked[i] ? ' locked' : ''}${stars[i] > 0 ? ' done' : ''}"
           onclick="Game.selectLevel(${i})">
        <div class="lvl-num">${l.tag}</div>
        <div class="lvl-name">${l.name}</div>
        <div class="lvl-desc">${l.desc.split('.')[0]}.</div>
        <div class="lvl-stars">
          ${[0, 1, 2].map(s => `<div class="star${stars[i] > s ? ' lit' : ''}"></div>`).join('')}
        </div>
      </div>`).join('');
  }

  function selectLevel(i) {
    if (!unlocked[i]) return;
    currentLvl = i;
    const l = LEVELS[i];
    document.getElementById('intro-tag').textContent  = l.tag;
    document.getElementById('intro-title').textContent = l.name;
    document.getElementById('intro-text').textContent  = l.desc;
    document.getElementById('intro-goal').innerHTML    = l.goal;
    setScreen('s-intro');
  }

  // ── Start / Stop ────────────────────────────────────────────────
  function startLevel() {
    const l = LEVELS[currentLvl];

    // Header
    document.getElementById('g-title').textContent = l.name;
    document.getElementById('g-sub').textContent   = l.tag + ' · Ziel: ' + l.targetBpm + ' BPM';
    timeLeft = l.duration;
    document.getElementById('g-timer').textContent = timeLeft;
    document.getElementById('g-timer').classList.remove('urgent');

    // Reset state
    score = 0; pressCount = 0; goodDepth = 0; goodBpm = 0;
    bpmHistory = []; pressStart = null; lastRelease = null;
    isDown = false; dotIdx = 0; gameActive = true;

    // UI reset
    document.getElementById('g-score').textContent   = '0';
    document.getElementById('g-bpm').textContent     = '–';
    document.getElementById('g-depth-s').textContent = '–';
    ['g-score','g-bpm','g-depth-s'].forEach(id =>
      document.getElementById(id).className = 'stat-v');
    document.getElementById('g-fb').textContent      = 'Los geht\'s!';
    document.getElementById('g-fb').style.color      = '';
    document.getElementById('press-btn').classList.remove('down');

    buildDots();
    initEKG();
    setScreen('s-game');
    document.body.focus();

    // Timer
    timerInt = setInterval(() => {
      timeLeft--;
      const el = document.getElementById('g-timer');
      el.textContent = timeLeft;
      if (timeLeft <= 5) el.classList.add('urgent');
      if (timeLeft <= 0) endLevel();
    }, 1000);

    // EKG idle animation
    ekgInt = setInterval(() => {
      ekgPoints.push(0.5 + (Math.random() * 0.04 - 0.02));
      if (ekgPoints.length > 180) ekgPoints.shift();
      drawEKG();
    }, 40);
  }

  function confirmQuit() {
    clearAll();
    showMap();
  }

  function clearAll() {
    clearInterval(timerInt);
    clearInterval(ekgInt);
    clearInterval(depthInt);
    gameActive = false;
    isDown = false;
    pressStart = null;
    const btn = document.getElementById('press-btn');
    if (btn) btn.classList.remove('down');
  }

  // ── Input ────────────────────────────────────────────────────────
  function onDown(e) {
    if (e) e.preventDefault();
    if (!gameActive || isDown) return;
    isDown = true;
    pressStart = Date.now();
    document.getElementById('press-btn').classList.add('down');

    depthInt = setInterval(() => {
      if (pressStart) updateDepthBar(Date.now() - pressStart);
    }, 50);
  }

  function onUp(e) {
    if (e) e.preventDefault();
    if (!isDown || !gameActive) return;
    isDown = false;
    clearInterval(depthInt);
    document.getElementById('press-btn').classList.remove('down');

    const duration = Date.now() - pressStart;
    processPress(duration);
    pressStart = null;
    updateDepthBar(0);
  }

  // ── Press processing ─────────────────────────────────────────────
  function processPress(dur) {
    const l = LEVELS[currentLvl];
    const now = Date.now();
    pressCount++;

    // ── Tiefe bewerten ──
    let depthCm, depthClass, dScore;
    const threshold = l.minHoldMs;

    if (!l.depthRequired) {
      depthCm = '–'; depthClass = 'ok'; dScore = 50;
    } else if (dur < threshold * 0.55) {
      depthCm = (dur / (threshold * 0.55) * 3.5).toFixed(1);
      depthClass = 'bad'; dScore = 0;
    } else if (dur < threshold) {
      depthCm = (3.5 + (dur - threshold * 0.55) / (threshold * 0.45) * 1.5).toFixed(1);
      depthClass = 'warn'; dScore = 20;
    } else if (dur <= l.maxHoldMs) {
      depthCm = (5 + Math.min(1, (dur - threshold) / (l.maxHoldMs - threshold))).toFixed(1);
      depthClass = 'ok'; dScore = 50; goodDepth++;
    } else {
      depthCm = '6.5+'; depthClass = 'warn'; dScore = 20;
    }

    if (depthCm !== '–') {
      document.getElementById('g-depth-s').textContent = depthCm + ' cm';
    }
    document.getElementById('g-depth-s').className = 'stat-v ' + depthClass;

    // ── Tempo bewerten ──
    let bScore = 0, bClass = 'bad';
    if (lastRelease) {
      const interval = (now - lastRelease) / 1000;
      const bpm = Math.round(60 / interval);
      bpmHistory.push(bpm);
      document.getElementById('g-bpm').textContent = bpm;
      const diff = Math.abs(bpm - l.targetBpm);
      if (diff <= 5)          { bScore = 50; bClass = 'ok';   goodBpm++; }
      else if (diff <= l.bpmTol) { bScore = 25; bClass = 'warn'; goodBpm++; }
      else                    { bScore = 0;  bClass = 'bad'; }
      document.getElementById('g-bpm').className = 'stat-v ' + bClass;
    } else {
      bScore = 25; bClass = 'warn';
    }

    // ── Score ──
    const pts = dScore + bScore;
    score += pts;
    document.getElementById('g-score').textContent = score;

    // ── EKG Puls ──
    addEKGPulse(pts / 100);

    // ── Feedback ──
    const qual = pts >= 80 ? 'good' : pts >= 40 ? 'ok' : 'bad';
    const msgs = {
      good: ['Perfekt!', 'Super!', 'Genau richtig!', 'Stark!'],
      ok:   ['Fast!', 'Noch etwas anpassen', 'Gut versucht'],
      bad:  ['Tiefer drücken!', 'Rhythmus halten!', 'Kräftiger!']
    };
    const msg = msgs[qual][Math.floor(Math.random() * msgs[qual].length)];
    const fb = document.getElementById('g-fb');
    fb.textContent = msg + ' +' + pts;
    fb.style.color = qual === 'good' ? 'var(--green)' : qual === 'ok' ? 'var(--amber)' : 'var(--red)';

    // ── Rhythmus-Dot ──
    flashDot(qual === 'good' ? 'hit' : qual === 'ok' ? 'late' : 'missed');

    lastRelease = now;
  }

  // ── Depth bar ────────────────────────────────────────────────────
  function updateDepthBar(ms) {
    const l = LEVELS[currentLvl];
    const ref = l.maxHoldMs === 99999 ? 1400 : l.maxHoldMs;
    const pct = Math.min(100, (ms / ref) * 100);
    const cm  = (pct / 100 * 6.5).toFixed(1);
    const fill = document.getElementById('d-fill');
    const val  = document.getElementById('d-val');
    if (!fill || !val) return;
    fill.style.width = pct + '%';
    fill.style.background = pct < 40 ? 'var(--red)' : pct < 65 ? 'var(--amber)' : 'var(--green)';
    val.textContent = cm + ' cm';
  }

  // ── Rhythm dots ──────────────────────────────────────────────────
  function buildDots() {
    dotIdx = 0;
    document.getElementById('rhythm-dots').innerHTML =
      Array(8).fill(0).map((_, i) => `<div class="beat-dot" id="dot-${i}"></div>`).join('');
  }

  function flashDot(state) {
    const d = document.getElementById('dot-' + (dotIdx % 8));
    if (d) {
      d.className = 'beat-dot ' + state;
      setTimeout(() => { if (d) d.className = 'beat-dot'; }, 600);
    }
    dotIdx++;
  }

  // ── EKG ──────────────────────────────────────────────────────────
  function initEKG() {
    ekgPoints = new Array(180).fill(0.5);
    resizeCanvas();
  }

  function resizeCanvas() {
    const c = document.getElementById('ekgc');
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width  = c.offsetWidth  * dpr;
    c.height = c.offsetHeight * dpr;
  }

  function drawEKG() {
    const c = document.getElementById('ekgc');
    if (!c) return;
    const ctx = c.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const w = c.offsetWidth, h = c.offsetHeight;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.scale(dpr, dpr);

    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const lineColor = dark ? '#5DCAA5' : '#1D9E75';
    const gridColor = dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';

    // Grid
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 0.5;
    for (let x = 0; x < w; x += 20) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += 20) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // EKG line
    ctx.beginPath();
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1.5;
    const step = w / ekgPoints.length;
    ekgPoints.forEach((v, i) => {
      const x = i * step;
      const y = h * (1 - v) * 0.8 + h * 0.1;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.restore();
  }

  function addEKGPulse(quality) {
    const spike = [0.5, 0.5, 0.25, 0.5 + quality * 0.45, 0.5 + quality * 0.35, 0.62, 0.5, 0.47, 0.5];
    ekgPoints.push(...spike);
    ekgPoints.splice(0, spike.length);
    const pulse = document.getElementById('beat-pulse');
    if (pulse) {
      pulse.classList.add('flash');
      setTimeout(() => pulse.classList.remove('flash'), 130);
    }
  }

  // ── Level end ────────────────────────────────────────────────────
  function endLevel() {
    clearAll();
    const l = LEVELS[currentLvl];

    const avgBpm  = bpmHistory.length
      ? Math.round(bpmHistory.reduce((a, b) => a + b, 0) / bpmHistory.length)
      : 0;
    const dPct    = pressCount > 0 ? Math.round((goodDepth / pressCount) * 100) : 0;
    const bPct    = pressCount > 0 ? Math.round((goodBpm   / pressCount) * 100) : 0;
    const combined = l.depthRequired ? (dPct + bPct) / 2 : bPct;

    const earned = combined >= 80 ? 3 : combined >= 55 ? 2 : combined >= 25 ? 1 : 0;
    if (earned > stars[currentLvl]) stars[currentLvl] = earned;
    if (currentLvl < LEVELS.length - 1) unlocked[currentLvl + 1] = true;

    // Result screen
    document.getElementById('r-title').textContent  = l.name + ' · Abgeschlossen';
    document.getElementById('r-score').textContent  = score;
    document.getElementById('r-bpm').textContent    = avgBpm ? avgBpm + ' BPM' : '–';
    document.getElementById('r-dpct').textContent   = dPct + '%';
    document.getElementById('r-count').textContent  = pressCount;

    // Stars animation
    const starsEl = document.getElementById('r-stars');
    starsEl.innerHTML = [0, 1, 2].map(i =>
      `<div class="big-star" id="rs-${i}"></div>`).join('');
    for (let i = 0; i < earned; i++) {
      setTimeout(() => {
        const el = document.getElementById('rs-' + i);
        if (el) el.classList.add('lit');
      }, 200 + i * 180);
    }

    // Feedback
    const q = combined >= 80 ? 'good' : combined >= 50 ? 'ok' : 'bad';
    document.getElementById('r-feedback').textContent = l.feedback[q];

    // Buttons
    document.getElementById('r-retry').onclick = () => startLevel();
    const nxtBtn = document.getElementById('r-next');
    if (currentLvl < LEVELS.length - 1) {
      nxtBtn.style.display = '';
      nxtBtn.onclick = () => selectLevel(currentLvl + 1);
    } else {
      nxtBtn.style.display = 'none';
    }

    setScreen('s-result');
  }

  // ── Keyboard ─────────────────────────────────────────────────────
  document.addEventListener('keydown', e => {
    if (e.code === 'Space' && !e.repeat) { e.preventDefault(); onDown(); }
  });
  document.addEventListener('keyup', e => {
    if (e.code === 'Space') { e.preventDefault(); onUp(); }
  });
  window.addEventListener('resize', () => {
    if (gameActive) resizeCanvas();
  });

  // ── Init ─────────────────────────────────────────────────────────
  showMap();

  // Public API
  return { showMap, selectLevel, startLevel, confirmQuit, onDown, onUp };

})();

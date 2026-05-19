/**
 * ═══════════════════════════════════════════════════════════════
 *  NEON MEMORY — Retro Card Match
 *  script.js
 *  Vanilla JS, OOP architecture, no dependencies
 * ═══════════════════════════════════════════════════════════════
 */

'use strict';

/* ── CONSTANTS ───────────────────────────────────────────────── */
const DIFFICULTY_CONFIG = {
  easy:   { cols: 4, rows: 4, pairs: 8,  label: '4×4' },
  medium: { cols: 5, rows: 4, pairs: 10, label: '5×4' },
  hard:   { cols: 6, rows: 6, pairs: 18, label: '6×6' },
};

const CARD_SYMBOLS = [
  '🎮','🕹️','👾','🚀','⭐','🌙','💎','🔮',
  '🎲','🃏','🦄','⚡','🍄','🎯','🏆','🔥',
  '💀','🤖','🌀','🎸','🎃','🧩','🦊','🐉',
  '🌈','🍕','🎵','🏄','🦋','🌺','🎭','🦁',
  '🐸','🦂','🧿','🎪',
];

const THEMES = ['cyan', 'magenta', 'green'];
const THEME_CLASSES = { cyan: '', magenta: 'theme-magenta', green: 'theme-green' };

const RATING_THRESHOLDS = [
  { max: 1.2, stars: '★★★★★', msg: 'LEGENDARY! PERFECT RUN!' },
  { max: 1.5, stars: '★★★★☆', msg: 'EXCELLENT MEMORY!' },
  { max: 2.0, stars: '★★★☆☆', msg: 'GOOD EFFORT!' },
  { max: 3.0, stars: '★★☆☆☆', msg: 'KEEP PRACTICING!' },
  { max: Infinity, stars: '★☆☆☆☆', msg: 'BETTER LUCK NEXT TIME!' },
];

const LS_KEYS = {
  bestTimes: 'neonmemory_best_times',
  streak:    'neonmemory_streak',
  theme:     'neonmemory_theme',
  sound:     'neonmemory_sound',
};

/* ══════════════════════════════════════════════════════════════
   AUDIO ENGINE
══════════════════════════════════════════════════════════════ */
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = this._loadSetting();
  }

  _loadSetting() {
    const s = localStorage.getItem(LS_KEYS.sound);
    return s === null ? true : s === 'true';
  }

  _init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      this.enabled = false;
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    localStorage.setItem(LS_KEYS.sound, this.enabled);
    return this.enabled;
  }

  _play(freq, type, duration, volume = 0.18, delay = 0) {
    if (!this.enabled) return;
    this._init();
    if (!this.ctx) return;
    try {
      const osc  = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.type      = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime + delay);
      gain.gain.setValueAtTime(0, this.ctx.currentTime + delay);
      gain.gain.linearRampToValueAtTime(volume, this.ctx.currentTime + delay + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + delay + duration);
      osc.start(this.ctx.currentTime + delay);
      osc.stop(this.ctx.currentTime + delay + duration + 0.05);
    } catch (e) { /* silent fail */ }
  }

  flip()    { this._play(440,  'sine',     0.12, 0.12); }
  noMatch() { this._play(200,  'sawtooth', 0.2,  0.1); }

  match() {
    this._play(523, 'sine', 0.1, 0.15, 0);
    this._play(659, 'sine', 0.1, 0.15, 0.08);
    this._play(784, 'sine', 0.15, 0.15, 0.16);
  }

  victory() {
    const notes = [523, 659, 784, 1047, 1047, 1047];
    const delays = [0, 0.1, 0.2, 0.3, 0.5, 0.7];
    notes.forEach((n, i) => this._play(n, 'sine', 0.22, 0.18, delays[i]));
  }
}

/* ══════════════════════════════════════════════════════════════
   CONFETTI ENGINE
══════════════════════════════════════════════════════════════ */
class ConfettiEngine {
  constructor(container) {
    this.container = container;
    this.colors = [
      '#00f5ff','#ff00c8','#39ff14','#ffcc00',
      '#ff6b35','#ffffff','#a855f7','#f97316',
    ];
  }

  launch(count = 90) {
    this.container.innerHTML = '';
    for (let i = 0; i < count; i++) {
      setTimeout(() => this._spawnPiece(), i * 22);
    }
  }

  _spawnPiece() {
    const el = document.createElement('div');
    el.className = 'confetti-piece';
    const color = this.colors[Math.floor(Math.random() * this.colors.length)];
    const left  = Math.random() * 100;
    const size  = 5 + Math.random() * 8;
    const dur   = 2.5 + Math.random() * 2;
    const rot   = Math.random() > 0.5 ? 1 : -1;
    el.style.cssText = `
      left: ${left}%;
      width: ${size}px;
      height: ${size * (0.4 + Math.random() * 0.8)}px;
      background: ${color};
      animation-duration: ${dur}s;
      border-radius: ${Math.random() > 0.5 ? '50%' : '2px'};
      box-shadow: 0 0 4px ${color};
    `;
    this.container.appendChild(el);
    setTimeout(() => el.remove(), dur * 1000 + 500);
  }
}

/* ══════════════════════════════════════════════════════════════
   TIMER
══════════════════════════════════════════════════════════════ */
class Timer {
  constructor(onTick) {
    this.onTick   = onTick;
    this.elapsed  = 0;    // seconds
    this._id      = null;
    this._start   = null;
    this.running  = false;
    this.paused   = false;
    this._pauseAt = 0;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.paused  = false;
    this._start  = Date.now() - this.elapsed * 1000;
    this._tick();
  }

  pause() {
    if (!this.running || this.paused) return;
    clearTimeout(this._id);
    this.elapsed = (Date.now() - this._start) / 1000;
    this.paused  = true;
    this.running = false;
  }

  resume() {
    if (!this.paused) return;
    this.start();
  }

  stop() {
    clearTimeout(this._id);
    if (this._start) {
      this.elapsed = (Date.now() - this._start) / 1000;
    }
    this.running = false;
    this.paused  = false;
    this._start  = null;
  }

  reset() {
    this.stop();
    this.elapsed = 0;
    this.onTick(0);
  }

  _tick() {
    this._id = setTimeout(() => {
      if (!this.running) return;
      const elapsed = (Date.now() - this._start) / 1000;
      this.elapsed  = elapsed;
      this.onTick(elapsed);
      this._tick();
    }, 250);
  }

  static format(seconds) {
    const s = Math.floor(seconds);
    const m = Math.floor(s / 60);
    return `${String(m).padStart(2,'0')}:${String(s % 60).padStart(2,'0')}`;
  }
}

/* ══════════════════════════════════════════════════════════════
   CARD MODEL
══════════════════════════════════════════════════════════════ */
class Card {
  constructor(id, symbol, pairId) {
    this.id      = id;
    this.symbol  = symbol;
    this.pairId  = pairId;
    this.flipped = false;
    this.matched = false;
  }
}

/* ══════════════════════════════════════════════════════════════
   GAME STATE
══════════════════════════════════════════════════════════════ */
class GameState {
  constructor(difficulty) {
    const cfg        = DIFFICULTY_CONFIG[difficulty];
    this.difficulty  = difficulty;
    this.pairs       = cfg.pairs;
    this.cols        = cfg.cols;
    this.rows        = cfg.rows;
    this.cards       = this._generateCards(cfg.pairs);
    this.selected    = [];   // up to 2 Card references
    this.moves       = 0;
    this.matchCount  = 0;
    this.locked      = false;
    this.started     = false;
    this.finished    = false;
  }

  _generateCards(pairs) {
    const symbols = [...CARD_SYMBOLS].sort(() => Math.random() - 0.5).slice(0, pairs);
    const deck    = [];
    symbols.forEach((sym, idx) => {
      deck.push(new Card(idx * 2,     sym, idx));
      deck.push(new Card(idx * 2 + 1, sym, idx));
    });
    // Fisher-Yates shuffle
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  canFlip(card) {
    return !this.locked && !card.flipped && !card.matched && this.selected.length < 2;
  }

  flipCard(card) {
    card.flipped = true;
    this.selected.push(card);
    if (!this.started) {
      this.started = true;
    }
  }

  checkMatch() {
    if (this.selected.length !== 2) return null;
    this.moves++;
    const [a, b] = this.selected;
    const match  = a.pairId === b.pairId;
    if (match) {
      a.matched = true;
      b.matched = true;
      this.matchCount++;
      if (this.matchCount === this.pairs) this.finished = true;
    }
    return match;
  }

  resetSelected() {
    this.selected.forEach(c => { c.flipped = false; });
    this.selected = [];
  }

  clearSelected() {
    this.selected = [];
  }

  getRating(elapsed) {
    const ratio = this.moves / this.pairs;
    for (const r of RATING_THRESHOLDS) {
      if (ratio < r.max) return r;
    }
    return RATING_THRESHOLDS[RATING_THRESHOLDS.length - 1];
  }
}

/* ══════════════════════════════════════════════════════════════
   UI RENDERER
══════════════════════════════════════════════════════════════ */
class UIRenderer {
  constructor() {
    this.board      = document.getElementById('game-board');
    this.movesEl    = document.getElementById('moves-val');
    this.matchesEl  = document.getElementById('matches-val');
    this.timerEl    = document.getElementById('timer-val');
    this.bestEl     = document.getElementById('best-val');
    this.streakEl   = document.getElementById('streak-val');
    this.timerStat  = document.getElementById('stat-timer');
    this.pauseOverlay = document.getElementById('pause-overlay');
  }

  renderBoard(state) {
    const { cards, cols } = state;
    this.board.className = `game-board grid-${state.difficulty}`;
    this.board.innerHTML = '';

    cards.forEach((card, index) => {
      const el = this._createCardEl(card, index);
      this.board.appendChild(el);
    });
  }

  _createCardEl(card, index) {
    const el = document.createElement('div');
    el.className    = 'card';
    el.dataset.id   = card.id;
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', `Card ${index + 1}, hidden`);
    el.setAttribute('aria-pressed', 'false');
    el.style.animationDelay = `${index * 35}ms`;

    el.innerHTML = `
      <div class="card-inner">
        <div class="card-face card-back" aria-hidden="true">
          <span class="card-back-symbol">?</span>
        </div>
        <div class="card-face card-front" aria-hidden="true">
          <span class="card-emoji">${card.symbol}</span>
        </div>
      </div>
    `;
    return el;
  }

  getCardEl(cardId) {
    return this.board.querySelector(`[data-id="${cardId}"]`);
  }

  flipCard(card) {
    const el = this.getCardEl(card.id);
    if (!el) return;
    el.classList.add('flipped');
    el.setAttribute('aria-pressed', 'true');
    el.setAttribute('aria-label', `Card revealed: ${card.symbol}`);
  }

  unflipCards(cards) {
    cards.forEach(card => {
      const el = this.getCardEl(card.id);
      if (!el) return;
      el.classList.remove('flipped');
      el.classList.add('wrong');
      setTimeout(() => el.classList.remove('wrong'), 500);
      el.setAttribute('aria-pressed', 'false');
      el.setAttribute('aria-label', `Card hidden`);
    });
  }

  matchCards(cards) {
    cards.forEach(card => {
      const el = this.getCardEl(card.id);
      if (!el) return;
      el.classList.add('matched');
      el.setAttribute('aria-label', `Card matched: ${card.symbol}`);
      el.setAttribute('tabindex', '-1');
    });
  }

  updateStats(moves, matchCount, pairs) {
    this.movesEl.textContent   = moves;
    this.matchesEl.textContent = `${matchCount}/${pairs}`;
    this._pulse(this.movesEl);
    if (matchCount > 0) this._pulse(this.matchesEl);
  }

  updateTimer(elapsed) {
    this.timerEl.textContent = Timer.format(elapsed);
    // Warn when time > 5min
    if (elapsed > 300) {
      this.timerStat.classList.add('warning');
    } else {
      this.timerStat.classList.remove('warning');
    }
  }

  updateBest(best) {
    this.bestEl.textContent = best ? Timer.format(best) : '--:--';
  }

  updateStreak(streak) {
    this.streakEl.textContent = streak;
  }

  showPause() {
    this.pauseOverlay.classList.remove('hidden');
    this.pauseOverlay.removeAttribute('aria-hidden');
  }

  hidePause() {
    this.pauseOverlay.classList.add('hidden');
    this.pauseOverlay.setAttribute('aria-hidden', 'true');
  }

  _pulse(el) {
    el.classList.remove('pulse');
    void el.offsetWidth; // reflow
    el.classList.add('pulse');
  }
}

/* ══════════════════════════════════════════════════════════════
   STORAGE MANAGER
══════════════════════════════════════════════════════════════ */
class StorageManager {
  getBestTime(difficulty) {
    try {
      const data = JSON.parse(localStorage.getItem(LS_KEYS.bestTimes) || '{}');
      return data[difficulty] || null;
    } catch { return null; }
  }

  setBestTime(difficulty, seconds) {
    try {
      const data = JSON.parse(localStorage.getItem(LS_KEYS.bestTimes) || '{}');
      if (!data[difficulty] || seconds < data[difficulty]) {
        data[difficulty] = seconds;
        localStorage.setItem(LS_KEYS.bestTimes, JSON.stringify(data));
        return true; // new record
      }
      return false;
    } catch { return false; }
  }

  getStreak() {
    try { return parseInt(localStorage.getItem(LS_KEYS.streak) || '0', 10); }
    catch { return 0; }
  }

  incrementStreak() {
    const s = this.getStreak() + 1;
    localStorage.setItem(LS_KEYS.streak, s);
    return s;
  }

  getTheme() {
    return localStorage.getItem(LS_KEYS.theme) || 'cyan';
  }

  setTheme(t) { localStorage.setItem(LS_KEYS.theme, t); }
}

/* ══════════════════════════════════════════════════════════════
   MODAL MANAGER
══════════════════════════════════════════════════════════════ */
class ModalManager {
  constructor() {
    this.overlay     = document.getElementById('gameover-overlay');
    this.resultMoves = document.getElementById('result-moves');
    this.resultTime  = document.getElementById('result-time');
    this.resultRating= document.getElementById('result-rating');
    this.resultStreak= document.getElementById('result-streak');
    this.resultMsg   = document.getElementById('result-msg');
    this.subtitle    = document.getElementById('modal-subtitle');
  }

  show({ moves, elapsed, rating, streak, isNewRecord }) {
    this.resultMoves.textContent  = moves;
    this.resultTime.textContent   = Timer.format(elapsed);
    this.resultRating.textContent = rating.stars;
    this.resultStreak.textContent = `×${streak}`;
    this.resultMsg.textContent    = isNewRecord
      ? '🏆 NEW BEST TIME! ' + rating.msg
      : rating.msg;
    this.subtitle.textContent     = isNewRecord ? '★ NEW RECORD ★' : 'MEMORY CLEARED';

    this.overlay.classList.remove('hidden');
    this.overlay.removeAttribute('aria-hidden');
    document.getElementById('play-again-btn').focus();
  }

  hide() {
    this.overlay.classList.add('hidden');
    this.overlay.setAttribute('aria-hidden', 'true');
  }
}

/* ══════════════════════════════════════════════════════════════
   THEME MANAGER
══════════════════════════════════════════════════════════════ */
class ThemeManager {
  constructor(storage) {
    this.storage     = storage;
    this.themes      = THEMES;
    this.currentIdx  = 0;
    this.themeBtn    = document.getElementById('theme-toggle');
    this.themeLabel  = document.getElementById('theme-label');
    this._load();
  }

  _load() {
    const saved = this.storage.getTheme();
    const idx   = this.themes.indexOf(saved);
    this.currentIdx = idx >= 0 ? idx : 0;
    this._apply();
  }

  cycle() {
    this.currentIdx = (this.currentIdx + 1) % this.themes.length;
    this._apply();
    this.storage.setTheme(this.themes[this.currentIdx]);
  }

  _apply() {
    const t = this.themes[this.currentIdx];
    // Remove all theme classes
    Object.values(THEME_CLASSES).forEach(c => { if (c) document.body.classList.remove(c); });
    if (THEME_CLASSES[t]) document.body.classList.add(THEME_CLASSES[t]);
    this.themeLabel.textContent = t.toUpperCase();
  }
}

/* ══════════════════════════════════════════════════════════════
   GAME CONTROLLER — main orchestrator
══════════════════════════════════════════════════════════════ */
class GameController {
  constructor() {
    this.audio    = new AudioEngine();
    this.confetti = new ConfettiEngine(document.getElementById('confetti-container'));
    this.ui       = new UIRenderer();
    this.storage  = new StorageManager();
    this.modal    = new ModalManager();
    this.theme    = new ThemeManager(this.storage);
    this.timer    = new Timer(elapsed => this._onTimerTick(elapsed));

    this.state    = null;
    this.difficulty = 'medium';
    this._flipTimeout = null;
    this._paused  = false;
    this.streak   = this.storage.getStreak();

    this._bindUI();
    this._initGame();
  }

  /* ── UI Bindings ── */
  _bindUI() {
    // Difficulty
    document.getElementById('difficulty').addEventListener('change', e => {
      this.difficulty = e.target.value;
      this._initGame();
    });

    // New game
    document.getElementById('restart-btn').addEventListener('click', () => this._initGame());

    // Pause / Resume
    document.getElementById('pause-btn').addEventListener('click', () => this._togglePause());
    document.getElementById('resume-btn').addEventListener('click', () => this._togglePause());

    // Theme
    document.getElementById('theme-toggle').addEventListener('click', () => this.theme.cycle());

    // Sound
    document.getElementById('sound-toggle').addEventListener('click', () => this._toggleSound());

    // Modal buttons
    document.getElementById('play-again-btn').addEventListener('click', () => {
      this.modal.hide();
      this._initGame();
    });
    document.getElementById('modal-close-btn').addEventListener('click', () => this.modal.hide());

    // Keyboard — card navigation
    document.getElementById('game-board').addEventListener('keydown', e => this._onBoardKeydown(e));

    // Click delegation on board
    document.getElementById('game-board').addEventListener('click', e => {
      const cardEl = e.target.closest('.card');
      if (cardEl) this._onCardClick(parseInt(cardEl.dataset.id, 10));
    });

    // Close modal on overlay click
    document.getElementById('gameover-overlay').addEventListener('click', e => {
      if (e.target === e.currentTarget) this.modal.hide();
    });

    // ESC to close modal / pause
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (!document.getElementById('gameover-overlay').classList.contains('hidden')) {
          this.modal.hide();
        } else if (this.state?.started && !this.state?.finished) {
          this._togglePause();
        }
      }
    });
  }

  /* ── Init / New Game ── */
  _initGame() {
    // Clear running state
    clearTimeout(this._flipTimeout);
    this.timer.reset();
    this._paused = false;
    this.ui.hidePause();

    this.state = new GameState(this.difficulty);
    this.ui.renderBoard(this.state);
    this.ui.updateStats(0, 0, this.state.pairs);
    this.ui.updateTimer(0);
    this.ui.updateBest(this.storage.getBestTime(this.difficulty));
    this.ui.updateStreak(this.streak);

    // Pause btn state
    document.getElementById('pause-btn').disabled = true;
  }

  /* ── Timer tick ── */
  _onTimerTick(elapsed) {
    this.ui.updateTimer(elapsed);
  }

  /* ── Card click / keyboard ── */
  _onCardClick(cardId) {
    if (this._paused) return;
    const card = this.state.cards.find(c => c.id === cardId);
    if (!card || !this.state.canFlip(card)) return;
    this._handleFlip(card);
  }

  _onBoardKeydown(e) {
    const cardEl = e.target.closest('.card');
    if (!cardEl) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this._onCardClick(parseInt(cardEl.dataset.id, 10));
    }
  }

  _handleFlip(card) {
    // Start timer on first flip
    if (!this.state.started) {
      this.timer.start();
      document.getElementById('pause-btn').disabled = false;
    }

    this.state.flipCard(card);
    this.ui.flipCard(card);
    this.audio.flip();

    if (this.state.selected.length === 2) {
      this.state.locked = true;
      this._checkMatch();
    }
  }

  _checkMatch() {
    const isMatch = this.state.checkMatch();
    this.ui.updateStats(this.state.moves, this.state.matchCount, this.state.pairs);

    if (isMatch) {
      const [a, b] = this.state.selected;
      this.state.clearSelected();
      this.state.locked = false;
      this.ui.matchCards([a, b]);
      this.audio.match();

      if (this.state.finished) {
        this._onGameFinished();
      }
    } else {
      const [a, b] = [...this.state.selected];
      this._flipTimeout = setTimeout(() => {
        this.state.resetSelected();
        this.state.locked = false;
        this.ui.unflipCards([a, b]);
        this.audio.noMatch();
      }, 950);
    }
  }

  /* ── Game finished ── */
  _onGameFinished() {
    this.timer.stop();
    document.getElementById('pause-btn').disabled = true;
    const elapsed   = this.timer.elapsed;
    const isNewRec  = this.storage.setBestTime(this.difficulty, elapsed);
    this.streak     = this.storage.incrementStreak();
    const rating    = this.state.getRating(elapsed);

    this.ui.updateBest(this.storage.getBestTime(this.difficulty));
    this.ui.updateStreak(this.streak);

    this.audio.victory();
    this.confetti.launch(100);

    setTimeout(() => {
      this.modal.show({
        moves:       this.state.moves,
        elapsed,
        rating,
        streak:      this.streak,
        isNewRecord: isNewRec,
      });
    }, 700);
  }

  /* ── Pause / Resume ── */
  _togglePause() {
    if (!this.state?.started || this.state?.finished) return;
    this._paused = !this._paused;
    const pauseBtn = document.getElementById('pause-btn');

    if (this._paused) {
      this.timer.pause();
      this.ui.showPause();
      pauseBtn.innerHTML = '<span aria-hidden="true">▶</span> RESUME';
      pauseBtn.setAttribute('aria-label', 'Resume game');
    } else {
      this.timer.resume();
      this.ui.hidePause();
      pauseBtn.innerHTML = '<span aria-hidden="true">⏸</span> PAUSE';
      pauseBtn.setAttribute('aria-label', 'Pause game');
    }
  }

  /* ── Sound toggle ── */
  _toggleSound() {
    const on = this.audio.toggle();
    document.getElementById('sound-icon').textContent  = on ? '♪' : '♪̶';
    document.getElementById('sound-label').textContent = on ? 'ON' : 'OFF';
    document.getElementById('sound-toggle').setAttribute('aria-pressed', on);
  }
}

/* ══════════════════════════════════════════════════════════════
   BOOT
══════════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  // Restore sound toggle UI
  const soundOn = localStorage.getItem(LS_KEYS.sound) !== 'false';
  document.getElementById('sound-icon').textContent  = soundOn ? '♪' : '♪̶';
  document.getElementById('sound-label').textContent = soundOn ? 'ON' : 'OFF';
  document.getElementById('sound-toggle').setAttribute('aria-pressed', soundOn);

  // Restore difficulty selector
  const savedDifficulty = null; // don't persist difficulty — fresh each load
  const diffSelect = document.getElementById('difficulty');
  diffSelect.value = savedDifficulty || 'medium';

  // Boot game
  window._game = new GameController();
});

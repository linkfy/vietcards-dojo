/* VietCards Dojo — Core Game Engine, Battle System, Fusion Lab & LocalStorage Save */
(function () {
  const DATA = window.VIET_DATA;
  const SAVE_KEY = 'vietcards_save_v1';

  const CARDS_MAP = Object.fromEntries(DATA.CARDS.map((c) => [c.id, c]));
  const RECIPES_MAP = Object.fromEntries(DATA.RECIPES.map((r) => [r.id, r]));
  const GYMS_MAP = Object.fromEntries(DATA.GYMS.map((g) => [g.id, g]));
  const UPGRADES_MAP = Object.fromEntries(DATA.DOJO_UPGRADES.map((u) => [u.id, u]));

  // ---------------- STATE & LOCALSTORAGE PERSISTENCE ----------------
  function createDefaultSave() {
    const owned = {};
    const cardStars = {};
    const cardCopies = {};
    DATA.CARDS.forEach((c) => {
      if (c.starter) {
        owned[c.id] = 1;
        cardStars[c.id] = 1;
        cardCopies[c.id] = 0;
      }
    });
    const upgrades = {};
    DATA.DOJO_UPGRADES.forEach((u) => {
      upgrades[u.id] = 0;
    });
    const relics = {};
    (DATA.RELICS || []).forEach((r) => {
      relics[r.id] = 0;
    });
    return {
      version: 3,
      wisdom: 45,
      dong: 120,
      essence: 15,
      cards: owned,
      cardStars,
      cardCopies,
      gymWins: {},
      gymStars: {},
      starMilestonesClaimed: [],
      favCardId: null,
      items: { coffee: 1, freeze: 1, chili: 1, lantern: 1 },
      relics,
      discoveredRecipes: [],
      badges: [],
      upgrades,
      difficulty: 'desafio',
      sfxMuted: false,
      bgmMuted: false,
      fastFlow: true,
      dailyStreak: { count: 0, lastDate: '' },
      daily: { date: '', quests: [], claimed: [] },
      achievements: [],
      chestCharge: 0,
      freeSpinDate: '',
      endless: { bestWave: 0, bestCombo: 0, runs: 0 },
      stats: {
        battlesWon: 0,
        battlesLost: 0,
        correctHits: 0,
        mistakes: 0,
        packsOpened: 0,
        practiceClicks: 0,
        mergesDone: 0,
        trapsHit: 0,
        parryCount: 0,
        fastHits: 0,
        perfectWins: 0,
        dragonUnleashed: 0,
        rouletteSpins: 0,
        endlessWaves: 0,
      },
      lastSaved: Date.now(),
    };
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw);
      const base = createDefaultSave();
      const cards = { ...base.cards, ...(parsed.cards || {}) };
      const cardStars = { ...base.cardStars, ...(parsed.cardStars || {}) };
      const cardCopies = { ...base.cardCopies, ...(parsed.cardCopies || {}) };
      Object.keys(cards).forEach((cid) => {
        if (!cardStars[cid]) cardStars[cid] = 1;
        if (cardCopies[cid] == null) cardCopies[cid] = 0;
      });
      const gymWins = { ...(parsed.gymWins || {}) };
      const gymStars = { ...(parsed.gymStars || {}) };
      const badges = Array.isArray(parsed.badges) ? parsed.badges : [];
      badges.forEach((gid) => {
        if (!gymWins[gid]) gymWins[gid] = 1;
        if (!gymStars[gid]) gymStars[gid] = 1;
      });
      return {
        ...base,
        ...parsed,
        version: 3,
        cards,
        cardStars,
        cardCopies,
        gymWins,
        gymStars,
        starMilestonesClaimed: Array.isArray(parsed.starMilestonesClaimed) ? parsed.starMilestonesClaimed : [],
        favCardId: parsed.favCardId && cards[parsed.favCardId] ? parsed.favCardId : null,
        items: parsed.items ? { coffee: 0, freeze: 0, chili: 0, lantern: 0, ...parsed.items } : { coffee: 1, freeze: 1, chili: 1, lantern: 1 },
        relics: { ...base.relics, ...(parsed.relics || {}) },
        upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
        stats: { ...base.stats, ...(parsed.stats || {}) },
        discoveredRecipes: Array.isArray(parsed.discoveredRecipes) ? parsed.discoveredRecipes : [],
        badges,
        difficulty: DATA.DIFFICULTIES[parsed.difficulty] ? parsed.difficulty : 'desafio',
        sfxMuted: !!parsed.sfxMuted,
        bgmMuted: !!parsed.bgmMuted,
        fastFlow: parsed.fastFlow !== false,
        dailyStreak: parsed.dailyStreak && typeof parsed.dailyStreak === 'object'
          ? { count: parsed.dailyStreak.count || 0, lastDate: parsed.dailyStreak.lastDate || '' }
          : base.dailyStreak,
        daily: parsed.daily && typeof parsed.daily === 'object'
          ? { date: parsed.daily.date || '', quests: Array.isArray(parsed.daily.quests) ? parsed.daily.quests : [], claimed: Array.isArray(parsed.daily.claimed) ? parsed.daily.claimed : [] }
          : base.daily,
        achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
        chestCharge: Number(parsed.chestCharge || 0),
        freeSpinDate: parsed.freeSpinDate || '',
        endless: { ...base.endless, ...(parsed.endless || {}) },
      };
    } catch (_err) {
      return createDefaultSave();
    }
  }

  let state = loadSave();

  function persist() {
    state.lastSaved = Date.now();
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (_err) {
      // Ignore storage quota errors gracefully
    }
  }

  // Offline incremental earnings calculation (Dojo generators + owned Card Stars passive ₫/s)
  function computeRates() {
    let wisdomPerSec = 0.2;
    let dongPerSec = 0.2;
    let maxHpBonus = 0;
    let atkBonus = 0;
    for (const upg of DATA.DOJO_UPGRADES) {
      const lvl = state.upgrades[upg.id] || 0;
      wisdomPerSec += upg.wisdomPerSec * lvl;
      dongPerSec += upg.dongPerSec * lvl;
      maxHpBonus += upg.maxHpBonus * lvl;
      atkBonus += upg.atkBonus * lvl;
    }
    // Star-merged cards generate passive Đồng every second!
    Object.keys(state.cards).forEach((cid) => {
      const star = state.cardStars[cid] || 1;
      if (star > 1) {
        dongPerSec += (star - 1) * 0.45;
        wisdomPerSec += (star - 1) * 0.2;
      }
    });
    const coinRelicMult = 1 + (state.relics.luckyCoin || 0) * 0.25;
    dongPerSec *= coinRelicMult;
    return { wisdomPerSec, dongPerSec, maxHpBonus, atkBonus };
  }

  function applyOfflineProgress() {
    const now = Date.now();
    const elapsedSec = Math.min(28800, Math.max(0, Math.floor((now - (state.lastSaved || now)) / 1000)));
    if (elapsedSec >= 30) {
      const rates = computeRates();
      const gainW = Math.floor(rates.wisdomPerSec * elapsedSec * 0.5);
      const gainD = Math.floor(rates.dongPerSec * elapsedSec * 0.5);
      if (gainW > 0 || gainD > 0) {
        state.wisdom += gainW;
        state.dong += gainD;
        persist();
        setTimeout(() => {
          toast(`Dojo offline: +${gainW} ✦ Sabiduría y +${gainD} ₫`);
        }, 450);
      }
    }
  }

  // ---------------- AUDIO ENGINE (iPhone Safari Safe + Neural MP3 + RPG SFX) ----------------
  let currentAudio = null;
  let audioCtx = null;
  let activeAudioBtn = null;

  let bgmDuckUntil = 0;
  let bgmTimer = null;
  let bgmStep = 0;
  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  function haptic(pattern = 12) {
    try {
      if (navigator && typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
    } catch (_e) {}
  }

  function unlockAudioContext() {
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      ensureBgmLoop();
    } catch (_e) {}
  }
  document.addEventListener('pointerdown', unlockAudioContext, { passive: true, once: false });

  function playTone(freq, endFreq, type, startOffset, dur, vol) {
    if (!audioCtx || audioCtx.state !== 'running') return;
    const t = audioCtx.currentTime + startOffset;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    }
    gain.gain.setValueAtTime(Math.max(0.001, vol), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function playNoiseBurst(centerFreq, q, dur, vol) {
    if (!audioCtx || audioCtx.state !== 'running') return;
    const bufferSize = Math.max(1, Math.floor(audioCtx.sampleRate * dur));
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, audioCtx.currentTime);
    filter.Q.setValueAtTime(q, audioCtx.currentTime);
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    noise.start();
    noise.stop(audioCtx.currentTime + dur + 0.02);
  }

  function playGong() {
    playTone(130.8, 128, 'sine', 0, 1.35, 0.14);
    playTone(261.6, 257, 'triangle', 0, 0.95, 0.08);
    playTone(392.0, 386, 'sine', 0.01, 0.75, 0.05);
  }

  function playTaiko() {
    playTone(115, 42, 'sine', 0, 0.38, 0.24);
    playNoiseBurst(160, 1.4, 0.14, 0.09);
  }

  function playTick(urgent = false) {
    if (state.sfxMuted) return;
    try {
      if (!audioCtx || audioCtx.state !== 'running') return;
      playTone(urgent ? 940 : 680, urgent ? 880 : 620, 'sine', 0, 0.035, urgent ? 0.05 : 0.03);
    } catch (_e) {}
  }

  function playComboSfx(kind, step = 0) {
    if (state.sfxMuted) return;
    try {
      unlockAudioContext();
      if (!audioCtx || audioCtx.state !== 'running') return;
      const idx = Math.max(0, Math.min(PENTATONIC.length - 1, step));
      const f = PENTATONIC[idx];
      if (kind === 'pick') {
        playTone(f, f * 1.12, 'triangle', 0, 0.08, 0.08);
        playNoiseBurst(1800, 2.5, 0.04, 0.025);
      } else if (kind === 'hit') {
        playTone(f * 0.5, f * 0.25, 'triangle', 0, 0.14, 0.14);
        playTone(f, f * 1.02, 'sine', 0.03, 0.16, 0.09);
        playNoiseBurst(900, 1.2, 0.09, 0.06);
      } else if (kind === 'parry') {
        playTone(880, 1320, 'triangle', 0, 0.14, 0.14);
        playTone(1320, 1760, 'sine', 0.05, 0.22, 0.12);
        playNoiseBurst(2600, 2.2, 0.08, 0.07);
      }
    } catch (_e) {}
  }

  function playSfx(kind) {
    if (state.sfxMuted) return;
    try {
      unlockAudioContext();
      if (!audioCtx || audioCtx.state !== 'running') return;
      if (kind === 'cardPick') {
        playTone(540, 740, 'triangle', 0, 0.07, 0.08);
      } else if (kind === 'cardRemove') {
        playTone(420, 290, 'triangle', 0, 0.06, 0.07);
      } else if (kind === 'fusionReady') {
        playTone(523.25, 523.25, 'sine', 0, 0.14, 0.1);
        playTone(659.25, 659.25, 'sine', 0.06, 0.16, 0.1);
        playTone(1046.5, 1046.5, 'triangle', 0.12, 0.24, 0.09);
      } else if (kind === 'hit') {
        playTone(290, 75, 'triangle', 0, 0.15, 0.18);
        playNoiseBurst(750, 1.2, 0.08, 0.06);
      } else if (kind === 'shield') {
        playTone(900, 520, 'sine', 0, 0.16, 0.11);
        playTone(1240, 880, 'triangle', 0.04, 0.12, 0.06);
      } else if (kind === 'shatter') {
        playNoiseBurst(2400, 1.6, 0.2, 0.11);
        playTone(1280, 420, 'triangle', 0, 0.22, 0.1);
      } else if (kind === 'combo') {
        playTone(523.25, 523.25, 'triangle', 0, 0.12, 0.13);
        playTone(659.25, 659.25, 'triangle', 0.07, 0.12, 0.13);
        playTone(783.99, 783.99, 'triangle', 0.14, 0.14, 0.14);
        playTone(1046.5, 1046.5, 'sine', 0.21, 0.3, 0.14);
        playNoiseBurst(1600, 1.5, 0.12, 0.045);
      } else if (kind === 'victoryFanfare') {
        playGong();
        playTone(523.25, 523.25, 'triangle', 0.05, 0.14, 0.14);
        playTone(659.25, 659.25, 'triangle', 0.17, 0.14, 0.14);
        playTone(783.99, 783.99, 'triangle', 0.29, 0.16, 0.14);
        playTone(1046.5, 1046.5, 'triangle', 0.43, 0.48, 0.16);
      } else if (kind === 'taiko') {
        playTaiko();
      } else if (kind === 'gong') {
        playGong();
      } else if (kind === 'defeat') {
        playTone(330, 311, 'sawtooth', 0, 0.18, 0.07);
        playTone(261, 220, 'sawtooth', 0.18, 0.26, 0.07);
      } else if (kind === 'error') {
        playTone(170, 95, 'sawtooth', 0, 0.22, 0.09);
      } else if (kind === 'coin') {
        playTone(988, 988, 'sine', 0, 0.07, 0.085);
        playTone(1319, 1319, 'sine', 0.06, 0.14, 0.085);
      } else if (kind === 'coinCascade') {
        [988, 1175, 1319, 1568].forEach((f, i) => playTone(f, f, 'sine', i * 0.055, 0.12, 0.065));
      } else if (kind === 'packRip') {
        playNoiseBurst(1200, 0.9, 0.18, 0.1);
        playTone(523.25, 1046.5, 'triangle', 0.08, 0.24, 0.11);
      } else if (kind === 'cardFlip') {
        playNoiseBurst(2100, 3.0, 0.05, 0.04);
        playTone(360, 720, 'triangle', 0, 0.09, 0.09);
        playTone(1046.5, 1046.5, 'sine', 0.05, 0.15, 0.07);
      } else if (kind === 'starPop') {
        playTone(659.25, 1046.5, 'triangle', 0, 0.14, 0.11);
      }
    } catch (_e) {}
  }

  // Soft procedural pentatonic đàn tranh + trống ambient BGM (auto-ducks on MP3 speech!)
  function ensureBgmLoop() {
    if (bgmTimer || typeof setInterval !== 'function') return;
    const calmNotes = [261.63, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63];
    const battleNotes = [293.66, 392.0, 440.0, 523.25, 440.0, 587.33, 523.25, 392.0];
    bgmTimer = setInterval(() => {
      if (state.bgmMuted || !audioCtx || audioCtx.state !== 'running') return;
      if (typeof document !== 'undefined' && document.hidden) return;
      const inB = currentTab === 'battle' && !!battle && !battle.finished;
      const duck = Date.now() < bgmDuckUntil ? 0.28 : 1.0;
      const seq = inB ? battleNotes : calmNotes;
      const freq = seq[bgmStep % seq.length];
      playTone(freq, freq * 0.996, 'triangle', 0, inB ? 0.36 : 0.65, (inB ? 0.022 : 0.015) * duck);
      if (inB && bgmStep % 4 === 0) {
        playTone(92, 52, 'sine', 0, 0.18, (battle.phase2Active ? 0.055 : 0.032) * duck);
      }
      bgmStep += 1;
    }, 520);
  }

  function clearAudioHighlight() {
    if (activeAudioBtn) {
      activeAudioBtn.classList.remove('playing');
      activeAudioBtn = null;
    }
  }

  function playNeuralAudio(src, rate = 1.0, btnEl = null, fallbackText = '', onEndCb = null) {
    unlockAudioContext();
    clearAudioHighlight();
    bgmDuckUntil = Date.now() + 2600;
    if (currentAudio) {
      try {
        currentAudio.pause();
        currentAudio.currentTime = 0;
      } catch (_e) {}
    }
    if (btnEl) {
      btnEl.classList.add('playing');
      activeAudioBtn = btnEl;
    }
    if (typeof Audio === 'undefined') {
      clearAudioHighlight();
      if (onEndCb) onEndCb();
      return;
    }
    const audio = new Audio(src);
    audio.preservesPitch = true;
    audio.webkitPreservesPitch = true;
    audio.mozPreservesPitch = true;
    audio.playbackRate = rate;
    currentAudio = audio;

    audio.addEventListener('ended', () => {
      bgmDuckUntil = Math.min(bgmDuckUntil, Date.now() + 200);
      clearAudioHighlight();
      if (onEndCb) onEndCb();
    }, { once: true });
    audio.addEventListener('error', () => {
      clearAudioHighlight();
      if (fallbackText && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(fallbackText);
          u.lang = 'vi-VN';
          u.rate = rate;
          window.speechSynthesis.speak(u);
        } catch (_e) {}
      }
      if (onEndCb) onEndCb();
    }, { once: true });

    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        clearAudioHighlight();
        if (onEndCb) onEndCb();
      });
    }
  }

  // ---------------- DUAL-CANVAS FX ENGINE (60fps DPR-safe) ----------------
  const FX = {
    globalCanvas: null,
    globalCtx: null,
    globalParticles: [],
    flyingCoins: [],
    globalRaf: null,
    arenaCanvas: null,
    arenaCtx: null,
    arenaParticles: [],
    weatherParticles: [],
    projectiles: [],
    slashes: [],
    arenaTheme: 'hanoi',
    arenaRaf: null,
    initGlobal() {
      const c = document.getElementById('global-fx-canvas');
      if (!c || !c.getContext) return;
      this.globalCanvas = c;
      this.globalCtx = c.getContext('2d');
      this.resizeCanvas(c, this.globalCtx);
    },
    attachArena(canvas, theme) {
      if (!canvas || !canvas.getContext) return;
      this.arenaCanvas = canvas;
      this.arenaCtx = canvas.getContext('2d');
      this.arenaTheme = theme || 'hanoi';
      this.arenaParticles = [];
      this.projectiles = [];
      this.slashes = [];
      this.weatherParticles = [];
      this.resizeCanvas(canvas, this.arenaCtx);
      const count = 14;
      for (let i = 0; i < count; i++) this.weatherParticles.push(this.makeWeather(true));
      this.startArenaLoop();
    },
    detachArena() {
      if (this.arenaRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.arenaRaf);
      this.arenaRaf = null;
      this.arenaCanvas = null;
      this.arenaCtx = null;
    },
    resizeCanvas(c, ctx) {
      if (!c || !ctx) return;
      const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
      const rect = c.getBoundingClientRect ? c.getBoundingClientRect() : { width: 390, height: 150 };
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      if (c.width !== w * dpr || c.height !== h * dpr) {
        c.width = w * dpr;
        c.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      c._cssW = w;
      c._cssH = h;
    },
    makeWeather(randomY = false) {
      const w = (this.arenaCanvas && this.arenaCanvas._cssW) || 370;
      const h = (this.arenaCanvas && this.arenaCanvas._cssH) || 150;
      const th = this.arenaTheme;
      if (th === 'hanoi') return { x: Math.random() * w, y: randomY ? Math.random() * h : -8, vx: 0.25 + Math.random() * 0.3, vy: 0.35 + Math.random() * 0.45, r: 2.5 + Math.random() * 2.5, c: '#ffb7d5', a: 0.7 };
      if (th === 'saigon') return { x: Math.random() * w, y: randomY ? Math.random() * h : h + 8, vx: (Math.random() - 0.5) * 0.4, vy: -(0.35 + Math.random() * 0.55), r: 1.8 + Math.random() * 2.2, c: '#ffd07d', a: 0.65 };
      if (th === 'hoian') return { x: Math.random() * w, y: randomY ? Math.random() * h : h + 10, vx: (Math.random() - 0.5) * 0.25, vy: -(0.45 + Math.random() * 0.4), r: 3.5 + Math.random() * 2.5, c: '#ffaf42', a: 0.85, glow: true };
      if (th === 'halong') return { x: randomY ? Math.random() * w : -12, y: Math.random() * h, vx: 0.65 + Math.random() * 0.5, vy: (Math.random() - 0.5) * 0.12, r: 4 + Math.random() * 5, c: '#a4f3f5', a: 0.22 };
      if (th === 'hue') return { x: Math.random() * w, y: randomY ? Math.random() * h : h + 8, vx: (Math.random() - 0.5) * 0.45, vy: -(0.6 + Math.random() * 0.6), r: 2 + Math.random() * 2.5, c: '#ff5d47', a: 0.78 };
      return { x: Math.random() * w, y: randomY ? Math.random() * h : h + 8, vx: (Math.random() - 0.5) * 0.5, vy: -(0.5 + Math.random() * 0.7), r: 2 + Math.random() * 2, c: '#66ffd1', a: 0.8, glow: true };
    },
    startArenaLoop() {
      if (this.arenaRaf || typeof requestAnimationFrame !== 'function') return;
      const tick = () => {
        if (!this.arenaCanvas || !this.arenaCtx) { this.arenaRaf = null; return; }
        this.resizeCanvas(this.arenaCanvas, this.arenaCtx);
        const ctx = this.arenaCtx;
        const w = this.arenaCanvas._cssW || 370;
        const h = this.arenaCanvas._cssH || 150;
        ctx.clearRect(0, 0, w, h);

        // Weather ambient layer
        for (let i = 0; i < this.weatherParticles.length; i++) {
          const p = this.weatherParticles[i];
          p.x += p.vx;
          p.y += p.vy;
          if (p.y < -14 || p.y > h + 14 || p.x < -16 || p.x > w + 16) {
            this.weatherParticles[i] = this.makeWeather(false);
            continue;
          }
          ctx.globalAlpha = p.a;
          if (p.glow) { ctx.shadowBlur = 10; ctx.shadowColor = p.c; } else { ctx.shadowBlur = 0; }
          ctx.fillStyle = p.c;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;

        // Curved Bézier projectiles
        const now = Date.now();
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
          const pr = this.projectiles[i];
          const t = Math.min(1, (now - pr.t0) / pr.dur);
          const u = 1 - t;
          const x = u * u * pr.x0 + 2 * u * t * pr.cx + t * t * pr.x1;
          const y = u * u * pr.y0 + 2 * u * t * pr.cy + t * t * pr.y1;
          this.arenaParticles.push({ x, y, vx: (Math.random() - 0.5) * 1.4, vy: (Math.random() - 0.5) * 1.4, r: pr.r * 0.6, life: 1, decay: 0.09, c: pr.color });
          ctx.save();
          ctx.shadowBlur = 16;
          ctx.shadowColor = pr.color;
          ctx.fillStyle = '#fffde6';
          ctx.beginPath();
          ctx.arc(x, y, pr.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          if (t >= 1) {
            this.projectiles.splice(i, 1);
            if (pr.onImpact) pr.onImpact();
          }
        }

        // Calligraphic slashes
        for (let i = this.slashes.length - 1; i >= 0; i--) {
          const sl = this.slashes[i];
          sl.life -= 0.08;
          if (sl.life <= 0) { this.slashes.splice(i, 1); continue; }
          ctx.save();
          ctx.globalAlpha = sl.life;
          ctx.strokeStyle = sl.color;
          ctx.lineWidth = sl.w * sl.life;
          ctx.lineCap = 'round';
          ctx.shadowBlur = 12;
          ctx.shadowColor = sl.color;
          ctx.beginPath();
          ctx.moveTo(sl.x1, sl.y1);
          ctx.quadraticCurveTo(sl.cx, sl.cy, sl.x2, sl.y2);
          ctx.stroke();
          ctx.restore();
        }

        // Combat burst particles
        for (let i = this.arenaParticles.length - 1; i >= 0; i--) {
          const p = this.arenaParticles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vy += p.g || 0;
          p.life -= p.decay;
          if (p.life <= 0) { this.arenaParticles.splice(i, 1); continue; }
          ctx.globalAlpha = p.life;
          ctx.fillStyle = p.c;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(0.6, p.r * p.life), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        this.arenaRaf = requestAnimationFrame(tick);
      };
      this.arenaRaf = requestAnimationFrame(tick);
    },
    launchProjectile(fromPlayer, color, onImpact, dur = 240) {
      if (!this.arenaCanvas) { if (onImpact) onImpact(); return; }
      const w = this.arenaCanvas._cssW || 370;
      const h = this.arenaCanvas._cssH || 150;
      const x0 = fromPlayer ? w * 0.2 : w * 0.8;
      const y0 = fromPlayer ? h * 0.72 : h * 0.28;
      const x1 = fromPlayer ? w * 0.8 : w * 0.2;
      const y1 = fromPlayer ? h * 0.28 : h * 0.72;
      const cx = w * 0.5;
      const cy = fromPlayer ? h * 0.14 : h * 0.86;
      this.projectiles.push({ x0, y0, x1, y1, cx, cy, r: 7.5, color, dur, t0: Date.now(), onImpact });
    },
    burstArena(fromEnemy, colors, count = 18) {
      if (!this.arenaCanvas) return;
      const w = this.arenaCanvas._cssW || 370;
      const h = this.arenaCanvas._cssH || 150;
      const ox = fromEnemy ? w * 0.8 : w * 0.2;
      const oy = fromEnemy ? h * 0.34 : h * 0.66;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const spd = 2.1 + Math.random() * 4.5;
        this.arenaParticles.push({
          x: ox, y: oy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, g: 0.12,
          r: 2.5 + Math.random() * 3.5, life: 1, decay: 0.032 + Math.random() * 0.025,
          c: colors[i % colors.length],
        });
      }
      this.slashes.push({
        x1: ox - 32, y1: oy + 24, x2: ox + 32, y2: oy - 24,
        cx: ox + (Math.random() - 0.5) * 20, cy: oy - 12,
        w: 7, life: 1, color: colors[0],
      });
    },
    startGlobalLoop() {
      if (this.globalRaf || typeof requestAnimationFrame !== 'function') return;
      if (!this.globalCanvas) this.initGlobal();
      if (!this.globalCanvas || !this.globalCtx) return;
      const tick = () => {
        if (!this.globalParticles.length && !this.flyingCoins.length) {
          this.globalCtx.clearRect(0, 0, this.globalCanvas._cssW || 400, this.globalCanvas._cssH || 844);
          this.globalRaf = null;
          return;
        }
        this.resizeCanvas(this.globalCanvas, this.globalCtx);
        const ctx = this.globalCtx;
        const w = this.globalCanvas._cssW || 390;
        const h = this.globalCanvas._cssH || 844;
        ctx.clearRect(0, 0, w, h);

        for (let i = this.globalParticles.length - 1; i >= 0; i--) {
          const p = this.globalParticles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vy += p.g;
          p.rot += p.vr;
          p.life -= p.decay;
          if (p.life <= 0) { this.globalParticles.splice(i, 1); continue; }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = p.life;
          ctx.fillStyle = p.c;
          if (p.shape === 'rect') ctx.fillRect(-p.r, -p.r * 0.55, p.r * 2, p.r * 1.1);
          else { ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); }
          ctx.restore();
        }

        const now = Date.now();
        for (let i = this.flyingCoins.length - 1; i >= 0; i--) {
          const fc = this.flyingCoins[i];
          const t = Math.min(1, (now - fc.t0) / fc.dur);
          const e = 1 - Math.pow(1 - t, 3);
          const x = fc.x0 + (fc.x1 - fc.x0) * e + Math.sin(t * Math.PI) * fc.arc;
          const y = fc.y0 + (fc.y1 - fc.y0) * e - Math.sin(t * Math.PI) * 34;
          ctx.save();
          ctx.fillStyle = '#ffd24c';
          ctx.strokeStyle = '#6b4302';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x, y, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#5b3800';
          ctx.font = 'bold 7px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('₫', x, y + 0.5);
          ctx.restore();
          if (t >= 1) this.flyingCoins.splice(i, 1);
        }
        this.globalRaf = requestAnimationFrame(tick);
      };
      this.globalRaf = requestAnimationFrame(tick);
    },
    confetti(count = 46) {
      if (!this.globalCanvas) this.initGlobal();
      if (!this.globalCanvas) return;
      const w = this.globalCanvas._cssW || 390;
      const colors = ['#ffcf4d', '#42e09c', '#ff6e40', '#fff6d9', '#5eead4', '#e04830'];
      for (let i = 0; i < count; i++) {
        this.globalParticles.push({
          x: w * (0.2 + Math.random() * 0.6), y: 120 + Math.random() * 140,
          vx: (Math.random() - 0.5) * 7.5, vy: -5.5 - Math.random() * 5, g: 0.22,
          r: 3 + Math.random() * 4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.25,
          life: 1, decay: 0.014 + Math.random() * 0.01, c: colors[i % colors.length], shape: i % 2 ? 'rect' : 'dot',
        });
      }
      this.startGlobalLoop();
    },
    burstGlobal(x, y, color = '#ffcf4d', count = 14) {
      if (!this.globalCanvas) this.initGlobal();
      if (!this.globalCanvas) return;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count;
        const spd = 2 + Math.random() * 4;
        this.globalParticles.push({
          x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, g: 0.14,
          r: 2.5 + Math.random() * 2.5, rot: 0, vr: 0,
          life: 1, decay: 0.04, c: color, shape: 'dot',
        });
      }
      this.startGlobalLoop();
    },
    flyCoinsFrom(el, count = 6) {
      if (!this.globalCanvas) this.initGlobal();
      const target = document.getElementById('res-dong');
      if (!this.globalCanvas || !el || !el.getBoundingClientRect) return;
      const r0 = el.getBoundingClientRect();
      const r1 = target && target.getBoundingClientRect ? target.getBoundingClientRect() : { left: 260, top: 20, width: 30, height: 18 };
      const x0 = r0.left + r0.width * 0.5;
      const y0 = r0.top + r0.height * 0.5;
      const x1 = r1.left + r1.width * 0.5 || 270;
      const y1 = r1.top + r1.height * 0.5 || 22;
      for (let i = 0; i < count; i++) {
        this.flyingCoins.push({ x0, y0, x1, y1, arc: (Math.random() - 0.5) * 60, t0: Date.now() + i * 55, dur: 520 });
      }
      this.startGlobalLoop();
    },
  };

  // ---------------- CINEMATIC CUT-INS ----------------
  let cutinTimer = null;
  function hideCutin() {
    if (cutinTimer) { clearTimeout(cutinTimer); cutinTimer = null; }
    const root = document.getElementById('cutin-root');
    if (root) { root.classList.add('hidden'); root.innerHTML = ''; }
  }

  function showVsCutin(gym, labelOverride = null) {
    const root = document.getElementById('cutin-root');
    if (!root) return;
    playSfx('taiko');
    haptic([20, 30, 40]);
    root.innerHTML = `<div class="vs-curtain" id="cutin-skip">
      <div class="vs-panel top">
        <div class="vs-panel-txt" style="text-align:right">
          <h3>${esc(gym.name)}</h3>
          <p>${esc(labelOverride || `${gym.title} · ${gym.city}`)}</p>
        </div>
        <img src="${esc(gym.portrait)}" alt="${esc(gym.name)}" />
      </div>
      <div class="vs-emblem">VS</div>
      <div class="vs-panel bottom">
        <img src="assets/images/player_trainer.webp" alt="Tú" />
        <div class="vs-panel-txt">
          <h3>¡Tú!</h3>
          <p>${esc(getRankName())}</p>
        </div>
      </div>
    </div>`;
    root.classList.remove('hidden');
    const skip = document.getElementById('cutin-skip');
    if (skip) skip.onclick = hideCutin;
    if (cutinTimer) clearTimeout(cutinTimer);
    cutinTimer = setTimeout(hideCutin, 680);
  }

  function showSlashCutin(kind, title, sub) {
    const root = document.getElementById('cutin-root');
    if (!root) return;
    playSfx(kind === 'dragon' ? 'gong' : 'taiko');
    haptic([30, 20, 50]);
    root.innerHTML = `<div class="slash-cutin ${kind}">
      <div class="slash-cutin-title">${esc(title)}</div>
      <div class="slash-cutin-sub">${esc(sub)}</div>
    </div>`;
    root.classList.remove('hidden');
    if (cutinTimer) clearTimeout(cutinTimer);
    cutinTimer = setTimeout(hideCutin, 920);
  }

  // ---------------- DAILY STREAK, QUESTS, ACHIEVEMENTS, MILESTONES ----------------
  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function yesterdayKey() {
    const d = new Date(Date.now() - 86400000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function ensureDailyState() {
    const today = todayKey();
    if (state.dailyStreak.lastDate !== today) {
      if (state.dailyStreak.lastDate === yesterdayKey()) {
        state.dailyStreak.count = (state.dailyStreak.count || 0) + 1;
      } else {
        state.dailyStreak.count = 1;
      }
      state.dailyStreak.lastDate = today;
      persist();
    }
    if (state.daily.date !== today || !state.daily.quests.length) {
      const pool = DATA.DAILY_QUEST_POOL || [];
      let seed = 0;
      for (let i = 0; i < today.length; i++) seed = (seed * 31 + today.charCodeAt(i)) % 9973;
      const picked = [];
      const used = new Set();
      while (picked.length < 3 && used.size < pool.length) {
        const idx = (seed + picked.length * 3 + used.size) % pool.length;
        const tpl = pool[idx];
        if (!used.has(tpl.id)) {
          used.add(tpl.id);
          picked.push({ id: tpl.id, progress: 0 });
        } else {
          seed += 1;
        }
      }
      state.daily = { date: today, quests: picked, claimed: [] };
      persist();
    }
  }

  function recordQuestProgress(type, amount = 1) {
    ensureDailyState();
    const poolMap = Object.fromEntries((DATA.DAILY_QUEST_POOL || []).map((q) => [q.id, q]));
    let changed = false;
    state.daily.quests.forEach((q) => {
      const tpl = poolMap[q.id];
      if (tpl && tpl.type === type && q.progress < tpl.target) {
        q.progress = Math.min(tpl.target, q.progress + amount);
        changed = true;
      }
    });
    if (changed) persist();
  }

  function getTotalGymStars() {
    return Object.values(state.gymStars || {}).reduce((a, b) => a + (Number(b) || 0), 0);
  }

  function countClaimableBadges() {
    ensureDailyState();
    const poolMap = Object.fromEntries((DATA.DAILY_QUEST_POOL || []).map((q) => [q.id, q]));
    let n = 0;
    state.daily.quests.forEach((q) => {
      const tpl = poolMap[q.id];
      if (tpl && q.progress >= tpl.target && !state.daily.claimed.includes(q.id)) n += 1;
    });
    (DATA.ACHIEVEMENTS || []).forEach((a) => {
      if (!state.achievements.includes(a.id) && a.check(state)) n += 1;
    });
    const totStars = getTotalGymStars();
    (DATA.STAR_MILESTONES || []).forEach((m) => {
      if (totStars >= m.stars && !state.starMilestonesClaimed.includes(m.stars)) n += 1;
    });
    return n;
  }

  function canSpinRoulette() {
    return state.freeSpinDate !== todayKey() || (state.chestCharge || 0) >= 3;
  }

  // ---------------- HELPERS ----------------
  function fmt(n) {
    return Math.floor(n).toLocaleString('es-ES');
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast(msg) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function getCardPower(cardId, allowBorrowed = true) {
    const card = CARDS_MAP[cardId];
    if (!card) return 0;
    const owned = !!state.cards[cardId];
    if (!owned) {
      return allowBorrowed ? Math.round(card.basePower * 0.55) : card.basePower;
    }
    const lvl = state.cards[cardId] || 1;
    const star = state.cardStars[cardId] || 1;
    const starMult = Math.pow(1.32, star - 1);
    return Math.round(card.basePower * (1 + (lvl - 1) * 0.2) * starMult);
  }

  function getCardCoinYield(cardId) {
    if (!state.cards[cardId]) return 0;
    const lvl = state.cards[cardId] || 1;
    const star = state.cardStars[cardId] || 1;
    const relicMult = 1 + (state.relics.luckyCoin || 0) * 0.25;
    return Math.round((3 + star * 4 + lvl) * relicMult);
  }

  function getMergeCost(cardId) {
    const card = CARDS_MAP[cardId];
    const star = state.cardStars[cardId] || 1;
    return {
      star,
      maxed: star >= 5,
      copiesNeeded: star * 2,
      dongCost: 60 * star * card.tier,
    };
  }

  function canMergeCard(cardId) {
    if (!state.cards[cardId]) return false;
    const mc = getMergeCost(cardId);
    if (mc.maxed) return false;
    const copies = state.cardCopies[cardId] || 0;
    return copies >= mc.copiesNeeded && state.dong >= mc.dongCost;
  }

  function getRelicCost(relic) {
    const lvl = state.relics[relic.id] || 0;
    return {
      dong: Math.round(relic.baseDong * Math.pow(1.75, lvl)),
      essence: Math.round(relic.baseEss * Math.pow(1.6, lvl)),
    };
  }

  function getGymGateStatus(gym, idx) {
    if (idx === 0 || !gym.req) {
      return { unlocked: true, checks: [] };
    }
    const req = gym.req;
    const prevGym = GYMS_MAP[req.prevGym];
    const prevWins = state.gymWins[req.prevGym] || 0;
    const hasBadge = state.badges.includes(req.prevGym);
    const ownedCount = Object.keys(state.cards).length;
    const recipeCount = state.discoveredRecipes.length;
    const checks = [
      { ok: hasBadge, text: `${hasBadge ? '✓' : '·'} Medalla ${prevGym ? prevGym.city : ''}` },
      { ok: prevWins >= req.prevWins, text: `${prevWins >= req.prevWins ? '✓' : '⚔'} ${prevWins}/${req.prevWins} vict. ${prevGym ? prevGym.city : ''}` },
      { ok: ownedCount >= req.minOwned, text: `${ownedCount >= req.minOwned ? '✓' : '🃏'} ${ownedCount}/${req.minOwned} cartas` },
      { ok: recipeCount >= req.minRecipes, text: `${recipeCount >= req.minRecipes ? '✓' : '✨'} ${recipeCount}/${req.minRecipes} frases` },
    ];
    return {
      unlocked: checks.every((c) => c.ok),
      checks,
    };
  }

  function getUpgradeCost(upg) {
    const lvl = state.upgrades[upg.id] || 0;
    return Math.round(upg.baseCost * Math.pow(upg.costScale, lvl));
  }

  function getCardUpgradeCost(cardId) {
    const lvl = state.cards[cardId] || 1;
    return {
      wisdom: Math.round(30 * Math.pow(1.45, lvl - 1)),
      essence: Math.round(4 + (lvl - 1) * 3),
    };
  }

  function getRankName() {
    const b = state.badges.length;
    if (b >= 6) return 'Gran Maestro Dragón';
    if (b >= 5) return 'Erudito Imperial';
    if (b >= 4) return 'Navegante de Tonos';
    if (b >= 3) return 'Orador de Linternas';
    if (b >= 2) return 'Catador de Phở';
    if (b >= 1) return 'Discípulo del Loto';
    return 'Aprendiz';
  }

  function renderToneDots(tones) {
    return `<span class="tone-dots">${tones
      .map((t) => {
        const info = DATA.TONES[t];
        return `<span class="tone-dot" style="background:${info.color}" title="${esc(info.name)}: ${esc(info.label)}"></span>`;
      })
      .join('')}</span>`;
  }

  function renderToneBreakdown(tones) {
    return `<div class="tone-grid">${tones
      .map((t) => {
        const info = DATA.TONES[t];
        return `<div class="tone-item">
          <svg class="tone-svg" viewBox="0 0 60 36" aria-hidden="true">
            <line x1="4" y1="18" x2="56" y2="18" stroke="#d9ccb3" stroke-dasharray="2,2" stroke-width="1"/>
            <polyline points="${info.points}" fill="none" stroke="${info.color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <div>
            <div style="font-size:11.5px;font-weight:800;color:${info.color}">${esc(info.name)} (${esc(info.mark)}) · ${esc(info.label)}</div>
            <div style="font-size:10.5px;color:#55483a">${esc(info.desc)}</div>
          </div>
        </div>`;
      })
      .join('')}</div>`;
  }

  function findExactRecipe(cardIds) {
    const key = cardIds.join('|');
    return DATA.RECIPES.find((r) => r.cards.join('|') === key) || null;
  }

  function renderWordCard(card, opts = {}) {
    const unlocked = !!state.cards[card.id];
    const inBattle = !!opts.inBattle;
    const lvl = state.cards[card.id] || 0;
    const star = state.cardStars[card.id] || 1;
    const copies = state.cardCopies[card.id] || 0;
    const mc = getMergeCost(card.id);
    const mergeReady = unlocked && !inBattle && canMergeCard(card.id);
    const type = DATA.TYPES[card.type];
    const selectedIdx = opts.selectedIdx != null ? opts.selectedIdx : -1;
    const hideHint = !!opts.hideHint;
    const isBorrowed = inBattle && !unlocked;
    const isLantern = !!opts.lanternHighlight;
    const isWeak = !!opts.weakHit;
    const isFav = state.favCardId === card.id;
    const isElim = !!opts.eliminated;
    const isFoil = unlocked && star >= 2;
    const dealIdx = opts.dealIdx;

    const extraCls = [
      selectedIdx >= 0 ? 'selected' : '',
      !unlocked && !inBattle ? 'locked' : '',
      isBorrowed ? 'borrowed' : '',
      isLantern ? 'lantern-glow' : '',
      mergeReady ? 'merge-ready' : '',
      isFoil ? 'foil' : '',
      isWeak ? 'weak-hit' : '',
      isFav ? 'fav-card' : '',
      isElim ? 'eliminated' : '',
      dealIdx != null ? 'card-deal-in' : '',
    ].filter(Boolean).join(' ');

    const hintText = !unlocked && !inBattle
      ? `Dropea/Sobre T${card.tier}`
      : hideHint
        ? '??? (Oculta)'
        : card.spoken;

    const starsStr = '★'.repeat(star);
    const stripBg = isBorrowed
      ? 'background:linear-gradient(90deg, #5d7b8f, #496678)'
      : unlocked
        ? `background:linear-gradient(90deg, ${type.color}, ${type.color}dd)`
        : 'background:#7e776a';

    const showCopyBar = !inBattle && unlocked;
    const copyPct = mc.maxed ? 100 : Math.min(100, Math.round((copies / mc.copiesNeeded) * 100));
    const styleAttr = dealIdx != null ? `style="--deal-i:${dealIdx}"` : '';

    return `<button type="button" class="v-card ${extraCls}" ${styleAttr} data-card-id="${esc(card.id)}" ${opts.disabled || isElim ? 'disabled' : ''}>
      ${selectedIdx >= 0 ? `<span class="vc-order-badge">${selectedIdx + 1}</span>` : ''}
      ${mergeReady ? `<span class="merge-badge">⬆ FUSIONAR</span>` : ''}
      <div class="vc-strip" style="${stripBg}">
        <span>${isFav ? '⭐' : type.icon} ${esc(type.name)}${isWeak ? '<span class="weak-dot">×1.25</span>' : ''}</span>
        <span class="vc-stars" title="${unlocked ? `Rango ${star}/5` : `Tier ${card.tier}`}">${isBorrowed ? 'Prestada' : unlocked ? `${starsStr}${inBattle ? ` Nv.${lvl}` : ''}` : `T${card.tier}`}</span>
      </div>
      <div class="vc-body">
        <div class="vc-vi">${esc(card.vi)}</div>
        <div class="vc-hint ${hideHint ? 'masked' : ''}">${esc(hintText)}</div>
        ${showCopyBar ? `<div class="copy-bar-wrap">
          <div class="copy-bar-track"><div class="copy-bar-fill" style="width:${copyPct}%"></div></div>
          <div class="copy-bar-txt"><span>Nv.${lvl} · +${getCardCoinYield(card.id)}₫</span><span>${mc.maxed ? 'MAX ★' : `${copies}/${mc.copiesNeeded} cop.`}</span></div>
        </div>` : ''}
        <div class="vc-bot">
          ${renderToneDots(card.tones)}
          ${isBorrowed ? `<span class="borrowed-tag">55% · ⚔${getCardPower(card.id, true)}</span>` : unlocked ? `<span class="vc-pwr-badge">⚔ ${getCardPower(card.id)}</span>` : `<span class="vc-pwr">🔒</span>`}
        </div>
      </div>
    </button>`;
  }

  // ---------------- UI NAVIGATION STATE ----------------
  let currentTab = 'battle';
  let selectedGymId = null;
  let deckFilter = 'all';
  let labSlots = [];
  let labFeedback = null;
  let lastPracticeCard = null;
  let feverCount = 0;
  let feverExpiresAt = 0;
  let feverTimer = null;
  let dojoQuiz = null;
  let battle = null; // Active battle state object
  let battleTickId = null;
  let battleMounted = false;
  let lastHud = { wisdom: -1, dong: -1, essence: -1 };
  let lastAtbTickStep = -1;

  function stopBattleTicker() {
    if (battleTickId) {
      clearInterval(battleTickId);
      battleTickId = null;
    }
    if (battle && battle.autoNextTimer) {
      clearTimeout(battle.autoNextTimer);
      battle.autoNextTimer = null;
    }
    clearBossSpeech();
  }

  function getFeverMult() {
    if (feverCount >= 10) return 3.0;
    if (feverCount >= 6) return 2.0;
    if (feverCount >= 3) return 1.5;
    return 1.0;
  }

  function bumpPill(id) {
    const el = document.getElementById(id);
    if (!el || !el.parentElement) return;
    const pill = el.parentElement;
    pill.classList.remove('bump');
    void pill.offsetWidth;
    pill.classList.add('bump');
    setTimeout(() => pill.classList.remove('bump'), 220);
  }

  function updateHud() {
    const wEl = document.getElementById('res-wisdom');
    const dEl = document.getElementById('res-dong');
    const eEl = document.getElementById('res-essence');
    const w = Math.floor(state.wisdom);
    const d = Math.floor(state.dong);
    const e = Math.floor(state.essence);
    if (wEl) wEl.textContent = fmt(w);
    if (dEl) dEl.textContent = fmt(d);
    if (eEl) eEl.textContent = fmt(e);
    if (lastHud.wisdom >= 0) {
      if (w > lastHud.wisdom) bumpPill('res-wisdom');
      if (d > lastHud.dong) bumpPill('res-dong');
      if (e > lastHud.essence) bumpPill('res-essence');
    }
    lastHud = { wisdom: w, dong: d, essence: e };
    const rEl = document.getElementById('hud-rank');
    if (rEl) rEl.textContent = `${getRankName()} · ${state.badges.length}/6 Medallas`;
    const sfxBtn = document.getElementById('btn-sfx-toggle');
    if (sfxBtn) {
      sfxBtn.textContent = state.sfxMuted ? '🔇' : '🔊';
      sfxBtn.classList.toggle('muted', !!state.sfxMuted);
    }
    const bgmBtn = document.getElementById('btn-bgm-toggle');
    if (bgmBtn) {
      bgmBtn.textContent = state.bgmMuted ? '♪' : '🎵';
      bgmBtn.classList.toggle('muted', !!state.bgmMuted);
    }
  }

  function setTab(tab) {
    if (tab !== 'battle') {
      stopBattleTicker();
      FX.detachArena();
      battleMounted = false;
    }
    currentTab = tab;
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    render();
  }

  // ---------------- MODAL SYSTEM ----------------
  function openModal(html) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `<div class="modal-box">${html}</div>`;
    root.classList.remove('hidden');
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    root.classList.add('hidden');
    root.innerHTML = '';
  }

  document.getElementById('modal-root').addEventListener('click', (e) => {
    if (e.target.id === 'modal-root') closeModal();
  });

  function showMergeCeremony(cardId, oldPower, newPower, oldYield, newYield, newStar) {
    const card = CARDS_MAP[cardId];
    playSfx('victoryFanfare');
    haptic([25, 30, 50]);
    FX.confetti(48);
    playNeuralAudio(card.audio, 1.0, null, card.vi);
    openModal(`
      <div style="text-align:center">
        <span class="chip chip-gold">¡EVOLUCIÓN DE CARTA!</span>
        <h2 class="modal-vi" style="margin-top:6px">${esc(card.vi)} → ${'★'.repeat(newStar)}</h2>
        <div class="merge-stage">
          <div class="merge-orb">${esc(card.vi)}<br><small>${'★'.repeat(newStar - 1)}</small></div>
          <span style="font-size:22px;color:#c9921e">⚡</span>
          <div class="merge-orb" style="border-color:#ffe066;box-shadow:0 0 26px rgba(255,216,70,0.95)">${esc(card.vi)}<br><small>${'★'.repeat(newStar)}</small></div>
        </div>
        <div class="meaning-box" style="text-align:left">
          <div class="meaning-row"><strong>⚔ Poder de ataque:</strong> ${oldPower} → <span style="color:#0e6e48;font-weight:800">${newPower}</span></div>
          <div class="meaning-row"><strong>₫ Dinero por golpe:</strong> +${oldYield} ₫ → <span style="color:#0e6e48;font-weight:800">+${newYield} ₫</span></div>
          <div class="meaning-row"><strong>Dojo pasivo:</strong> +0.45 ₫/s y +0.2 ✦/s extra</div>
        </div>
        <button type="button" class="btn btn-arcade btn-block" id="btn-merge-ok">¡Genial!</button>
      </div>
    `);
    document.getElementById('btn-merge-ok').onclick = () => {
      closeModal();
      showCardModal(cardId);
      if (currentTab === 'deck') render();
    };
  }

  function showCardModal(cardId) {
    const card = CARDS_MAP[cardId];
    if (!card) return;
    const unlocked = !!state.cards[cardId];
    const lvl = state.cards[cardId] || 1;
    const star = state.cardStars[cardId] || 1;
    const copies = state.cardCopies[cardId] || 0;
    const type = DATA.TYPES[card.type];
    const upgCost = getCardUpgradeCost(cardId);
    const canUpgrade = unlocked && lvl < 10 && state.wisdom >= upgCost.wisdom && state.essence >= upgCost.essence;
    const mc = getMergeCost(cardId);
    const canMerge = canMergeCard(cardId);
    const isFav = state.favCardId === cardId;
    const linkedRecipes = DATA.RECIPES.filter((r) => r.cards.includes(cardId)).slice(0, 4);

    openModal(`
      <div class="modal-head">
        <div>
          <span class="vc-type" style="background:${type.bg};color:${type.color}">${type.icon} ${esc(type.name)} · Tier ${card.tier}</span>
          <h2 class="modal-vi" style="margin-top:4px">${esc(card.vi)} ${unlocked ? `<span style="color:#d89617;font-size:18px">${'★'.repeat(star)}</span>` : ''}</h2>
          <div style="font-size:12px;color:#6e5f4d;margin-top:2px">Pronunciación guía: <strong>${esc(card.phonetic)}</strong></div>
        </div>
        <button type="button" class="modal-close" id="btn-close-modal" aria-label="Cerrar">×</button>
      </div>

      <div class="audio-row" style="margin-bottom:8px">
        <button type="button" class="audio-btn" id="modal-audio-normal">▶ Normal (1.0x)</button>
        <button type="button" class="audio-btn slow" id="modal-audio-slow">🐢 Lento (0.72x)</button>
        ${unlocked ? `<button type="button" class="btn ${isFav ? 'btn-gold' : 'btn-soft'} btn-sm" id="btn-fav-card" title="Compañera: +15% ATK de su tipo y +2₫ en sus golpes">${isFav ? '⭐ Compañera' : '☆ Favorita'}</button>` : ''}
      </div>

      <div class="meaning-box">
        <div class="meaning-row"><strong>Literal:</strong> ${esc(card.literal)}</div>
        <div class="meaning-row"><strong>Hablado natural:</strong> ${esc(card.spoken)}</div>
        <div class="meaning-row" style="color:#55483a;font-size:11.5px;margin-top:6px">💡 ${esc(card.note)}</div>
      </div>

      ${renderToneBreakdown(card.tones)}

      ${linkedRecipes.length ? `<div style="margin:10px 0">
        <div style="font-size:11.5px;font-weight:800;color:#134a3a;margin-bottom:4px">Combina en frases:</div>
        <div style="display:flex;flex-wrap:wrap;gap:5px">
          ${linkedRecipes.map((r) => `<span class="chip ${state.discoveredRecipes.includes(r.id) ? 'chip-gold' : ''}">${esc(r.vi)}</span>`).join('')}
        </div>
      </div>` : ''}

      ${unlocked ? `
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid #d8c6a2;display:flex;flex-direction:column;gap:8px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            <div>
              <div style="font-size:12px;font-weight:800">Rango ${'★'.repeat(star)} (${star}/5) · ${mc.maxed ? '¡Máximo!' : `${copies}/${mc.copiesNeeded} copias`}</div>
              <div style="font-size:11px;color:#6e5f4d">${mc.maxed ? `Rinde +${getCardCoinYield(cardId)} ₫ por golpe` : `Fusionar: ${mc.copiesNeeded} cop. + ${mc.dongCost} ₫ (×1.32 ⚔ y +₫)`}</div>
            </div>
            <button type="button" class="btn ${canMerge ? 'btn-arcade' : 'btn-soft'} btn-sm" id="btn-merge-card" ${canMerge ? '' : 'disabled'}>
              ${mc.maxed ? 'MAX' : '⚡ Fusionar'}
            </button>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            <div>
              <div style="font-size:12px;font-weight:800">Nivel ${lvl}/10 · ⚔ ${getCardPower(cardId)} · +${getCardCoinYield(cardId)}₫</div>
              <div style="font-size:11px;color:#6e5f4d">${lvl >= 10 ? '¡Nivel máximo!' : `Mejorar: ${upgCost.wisdom} ✦ + ${upgCost.essence} ◈`}</div>
            </div>
            <button type="button" class="btn btn-gold btn-sm" id="btn-upgrade-card" ${canUpgrade ? '' : 'disabled'}>
              ${lvl >= 10 ? 'Máx.' : 'Subir Nivel'}
            </button>
          </div>
        </div>
      ` : `<div class="chip chip-danger" style="margin-top:8px">🔒 Prestada (55% daño) en batalla · Obtén la tuya ganando gimnasios o Sobres T${card.tier}</div>`}
    `);

    document.getElementById('btn-close-modal').onclick = closeModal;
    document.getElementById('modal-audio-normal').onclick = (e) => playNeuralAudio(card.audio, 1.0, e.currentTarget, card.vi);
    document.getElementById('modal-audio-slow').onclick = (e) => playNeuralAudio(card.audio, 0.72, e.currentTarget, card.vi);

    const favBtn = document.getElementById('btn-fav-card');
    if (favBtn) {
      favBtn.onclick = () => {
        state.favCardId = state.favCardId === cardId ? null : cardId;
        playSfx(state.favCardId ? 'fusionReady' : 'cardRemove');
        persist();
        toast(state.favCardId ? `⭐ ${card.vi} es tu Compañera (+15% tipo ${type.name} y +2₫).` : 'Compañera desactivada.');
        showCardModal(cardId);
        if (currentTab === 'deck') render();
      };
    }

    const mergeBtn = document.getElementById('btn-merge-card');
    if (mergeBtn) {
      mergeBtn.onclick = () => {
        if (!canMerge) return;
        const oldPwr = getCardPower(cardId);
        const oldYield = getCardCoinYield(cardId);
        state.cardCopies[cardId] = (state.cardCopies[cardId] || 0) - mc.copiesNeeded;
        state.dong -= mc.dongCost;
        recordQuestProgress('spend', mc.dongCost);
        state.cardStars[cardId] = star + 1;
        state.stats.mergesDone = (state.stats.mergesDone || 0) + 1;
        persist();
        updateHud();
        showMergeCeremony(cardId, oldPwr, getCardPower(cardId), oldYield, getCardCoinYield(cardId), star + 1);
      };
    }

    const upgBtn = document.getElementById('btn-upgrade-card');
    if (upgBtn) {
      upgBtn.onclick = () => {
        if (!canUpgrade) return;
        state.wisdom -= upgCost.wisdom;
        state.essence -= upgCost.essence;
        state.cards[cardId] = lvl + 1;
        persist();
        updateHud();
        playSfx('coin');
        toast(`¡${card.vi} subió a Nivel ${lvl + 1}!`);
        showCardModal(cardId);
        if (currentTab === 'deck') render();
      };
    }
  }

  // ---------------- BATTLE ENGINE ----------------
  // ---------------- BATTLE ENGINE (v5 Persistent Arena & Fast-Flow) ----------------
  function startBattle(gymId, mode = 'gym') {
    const isEndless = mode === 'endless';
    const gym = isEndless ? DATA.GYMS[0] : GYMS_MAP[gymId];
    if (!gym) return;
    stopBattleTicker();
    hideCutin();
    battleMounted = false;
    const diff = DATA.DIFFICULTIES[state.difficulty] || DATA.DIFFICULTIES.desafio;
    const rates = computeRates();
    const playerMaxHp = Math.round((130 + state.badges.length * 22 + rates.maxHpBonus) * diff.hpMult);

    battle = {
      mode: isEndless ? 'endless' : 'gym',
      wave: isEndless ? 1 : 0,
      endlessBlessings: { fusionMult: 1, atbAdd: 0, goldMult: 1, odMult: 1 },
      choosingBlessing: false,
      blessingChoices: [],
      gymId: gym.id,
      enemyHp: isEndless ? Math.round(gym.hp * 0.92) : gym.hp,
      enemyMaxHp: isEndless ? Math.round(gym.hp * 0.92) : gym.hp,
      playerHp: playerMaxHp,
      playerMaxHp,
      focus: 3,
      maxFocus: 5,
      streak: 0,
      maxStreak: 0,
      mistakesInBattle: 0,
      turn: 1,
      phase2Active: false,
      slots: [],
      eliminatedIds: [],
      hintRevealed: false,
      challenge: null,
      feedback: null,
      awaitingNext: false,
      comboRibbon: null,
      autoNextTimer: null,
      hand: [],
      dealKey: 0,
      finished: null, // 'win' | 'lose'
      enemyHit: false,
      playerHit: false,
      shieldCracking: false,
      bossCharge: 0,
      prevEnemyPct: 100,
      prevPlayerPct: 100,
      vfxType: null,
      effText: null,
      effKind: '',
      coinBurstText: null,
      arenaShake: false,
      hitstopFlash: false,
      parryFlash: false,
      playerLunge: false,
      enemyLunge: false,
      popText: null,
      popKind: '',
      fxSeq: 0,
      enemyAtb: 0,
      overdrive: 0,
      overdriveReady: false,
      dragonTurns: 0,
      freezeUntil: 0,
      pauseUntil: Date.now() + 4400,
      chiliActive: false,
      lanternTargetId: null,
      bossSpeech: null,
      speechTimer: null,
      speechWordTimers: [],
      tauntShownForTurn: false,
      drops: [],
      earnedStars: 0,
      chestOpened: false,
      firstTimeWin: false,
    };

    if (isEndless) {
      state.endless.runs = (state.endless.runs || 0) + 1;
      persist();
    }

    currentTab = 'battle';
    showVsCutin(gym, isEndless ? 'Torneo del Dragón · Oleada 1' : `${gym.title} · ${gym.city}`);
    playNeuralAudio(gym.introAudio, 1.0, null, '');
    rollChallenge(true);
    render();
    startBattleTicker();
    const introTimer = setTimeout(() => {
      if (battle && !battle.finished && gym.introSpeech) {
        showBossSpeech(gym.introSpeech, { stepMs: 320, holdMs: 2200 });
      }
    }, 700);
    battle.speechWordTimers.push(introTimer);
  }

  function startEndlessBattle() {
    startBattle(DATA.GYMS[0].id, 'endless');
  }

  function advanceEndlessWave() {
    if (!battle || battle.mode !== 'endless') return;
    clearBossSpeech();
    battle.wave += 1;
    state.stats.endlessWaves = (state.stats.endlessWaves || 0) + 1;
    if (battle.wave - 1 > (state.endless.bestWave || 0)) state.endless.bestWave = battle.wave - 1;
    recordQuestProgress('wave', 1);
    const gymPool = DATA.GYMS;
    const nextGym = gymPool[(battle.wave - 1) % gymPool.length];
    const scale = 1 + (battle.wave - 1) * 0.14;
    battle.gymId = nextGym.id;
    battle.enemyMaxHp = Math.round(nextGym.hp * 0.72 * scale);
    battle.enemyHp = battle.enemyMaxHp;
    battle.prevEnemyPct = 100;
    battle.phase2Active = false;
    battle.bossCharge = 0;
    battle.enemyAtb = 0;
    const heal = Math.round(battle.playerMaxHp * 0.25);
    battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + heal);
    battle.focus = Math.min(battle.maxFocus, battle.focus + 1);
    battle.choosingBlessing = false;
    FX.attachArena(document.getElementById('arena-fx-canvas'), nextGym.theme || 'hanoi');
    const arenaBox = document.querySelector('.arena-box');
    if (arenaBox) {
      arenaBox.className = `arena-box arena-theme-${nextGym.theme || 'hanoi'}`;
      const bg = arenaBox.querySelector('.arena-bg');
      if (bg) bg.src = nextGym.arena;
      const spr = arenaBox.querySelector('.enemy-sprite-wrap img');
      if (spr) spr.src = nextGym.portrait;
    }
    showVsCutin(nextGym, `Torneo del Dragón · Oleada ${battle.wave}`);
    playNeuralAudio(nextGym.introAudio, 1.0, null, '');
    toast(`🌊 ¡Oleada ${battle.wave}! (+${heal} HP)`);
    battle.turn += 1;
    rollChallenge(true);
    persist();
    patchBattleUI();
    const introTimer = setTimeout(() => {
      if (battle && !battle.finished && nextGym.introSpeech) {
        showBossSpeech(nextGym.introSpeech, { stepMs: 280, holdMs: 1850 });
      }
    }, 700);
    battle.speechWordTimers.push(introTimer);
  }

  function clearBossSpeech() {
    if (battle) {
      if (battle.speechTimer) {
        clearTimeout(battle.speechTimer);
        battle.speechTimer = null;
      }
      if (Array.isArray(battle.speechWordTimers)) {
        battle.speechWordTimers.forEach((id) => clearTimeout(id));
        battle.speechWordTimers = [];
      }
      battle.bossSpeech = null;
    }
    const slot = document.getElementById('boss-speech-slot');
    if (slot) slot.innerHTML = '';
    const spr = document.getElementById('enemy-sprite');
    if (spr) spr.classList.remove('is-talking');
  }

  function getSpeechMode(gym) {
    if (state.difficulty === 'maestro') return 'none';
    if (gym && gym.hideHints && battle && !battle.hintRevealed) return 'none';
    return 'bilingual';
  }

  function normalizeSpeechTokens(input) {
    if (!input) return [];
    if (typeof input === 'string') return [{ vi: input, es: '' }];
    if (Array.isArray(input)) {
      return input
        .map((t) => (typeof t === 'string' ? { vi: t, es: '' } : { vi: t.vi || '', es: t.es || '' }))
        .filter((t) => t.vi);
    }
    if (typeof input === 'object' && input.vi) return [{ vi: input.vi, es: input.es || '' }];
    return [];
  }

  function showBossSpeech(input, opts = {}) {
    if (!battle || battle.finished) return;
    const { stepMs = 240, holdMs = 1750, maxWords = 14 } = (typeof opts === 'number') ? { holdMs: opts } : opts;
    const gym = GYMS_MAP[battle.gymId];
    clearBossSpeech();

    const slot = document.getElementById('boss-speech-slot');
    if (!slot) return;
    const spr = document.getElementById('enemy-sprite');
    const mode = getSpeechMode(gym);

    if (mode === 'none') {
      slot.innerHTML = '<div class="boss-speech-muted" aria-hidden="true"><span class="talk-dots"><i></i><i></i><i></i></span></div>';
      if (spr) spr.classList.add('is-talking');
      battle.bossSpeech = { mode: 'none' };
      battle.speechTimer = setTimeout(() => {
        clearBossSpeech();
      }, Math.min(1800, holdMs));
      return;
    }

    const tokens = normalizeSpeechTokens(input).slice(0, maxWords);
    if (!tokens.length) return;

    battle.bossSpeech = { mode: 'bilingual', tokens };
    const bubble = document.createElement('div');
    bubble.className = 'boss-speech anime-bubble';
    bubble.setAttribute('role', 'status');
    bubble.setAttribute('aria-live', 'polite');

    const wordEls = tokens.map((t) => {
      const span = document.createElement('span');
      span.className = 'bs-word';
      const viEl = document.createElement('span');
      viEl.className = 'bs-vi';
      viEl.textContent = t.vi;
      span.appendChild(viEl);
      if (t.es) {
        const esEl = document.createElement('span');
        esEl.className = 'bs-es';
        esEl.textContent = t.es;
        span.appendChild(esEl);
      }
      bubble.appendChild(span);
      return span;
    });

    slot.appendChild(bubble);
    if (spr) spr.classList.add('is-talking');

    wordEls.forEach((el, idx) => {
      const tid = setTimeout(() => {
        if (!battle || battle.finished || !el.isConnected) return;
        el.classList.add('shown');
        if (idx === wordEls.length - 1 && spr) {
          spr.classList.remove('is-talking');
        }
      }, idx === 0 ? 40 : idx * stepMs);
      battle.speechWordTimers.push(tid);
    });

    const totalMs = Math.max(stepMs, (wordEls.length - 1) * stepMs) + holdMs;
    battle.speechTimer = setTimeout(() => {
      clearBossSpeech();
    }, totalMs);
  }

  function pauseAtbBrief(ms = 2600) {
    if (!battle) return;
    battle.pauseUntil = Math.max(battle.pauseUntil || 0, Date.now() + ms);
  }

  function clearComboRibbon() {
    if (!battle) return;
    if (battle.autoNextTimer) { clearTimeout(battle.autoNextTimer); battle.autoNextTimer = null; }
    battle.comboRibbon = null;
    const slot = document.getElementById('battle-combo-ribbon');
    if (slot) slot.innerHTML = '';
  }

  function scheduleNextTurnFast(delayMs = 1350) {
    if (!battle || battle.finished) return;
    if (battle.autoNextTimer) clearTimeout(battle.autoNextTimer);
    battle.autoNextTimer = setTimeout(() => {
      if (!battle || battle.finished || battle.choosingBlessing) return;
      clearComboRibbon();
      battle.awaitingNext = false;
      battle.turn += 1;
      rollChallenge(false);
      patchBattleUI();
    }, delayMs);
  }

  function unleashDragonOverdrive() {
    if (!battle || battle.finished || !battle.overdriveReady) return;
    battle.overdriveReady = false;
    battle.overdrive = 0;
    battle.dragonTurns = 3;
    pauseAtbBrief(3000);
    state.stats.dragonUnleashed = (state.stats.dragonUnleashed || 0) + 1;
    persist();
    showSlashCutin('dragon', '🐉 ¡ALIENTO DEL DRAGÓN!', '3 turnos · ×1.8 daño y ×2 ₫ · Rival frenado 3 s');
    FX.burstArena(true, ['#ffdf6b', '#42e09c', '#fff6d9'], 28);
    FX.confetti(26);
    patchBattleUI();
  }

  function triggerEnemyTimedAttack() {
    if (!battle || battle.finished || battle.awaitingNext || battle.choosingBlessing) return;
    const gym = GYMS_MAP[battle.gymId];
    const diff = DATA.DIFFICULTIES[state.difficulty] || DATA.DIFFICULTIES.desafio;
    const waveScale = battle.mode === 'endless' ? 1 + (battle.wave - 1) * 0.08 : 1;
    const phaseMult = battle.phase2Active ? 1.25 : 1.0;
    battle.enemyAtb = 0;
    battle.tauntShownForTurn = false;
    battle.prevPlayerPct = Math.round((battle.playerHp / battle.playerMaxHp) * 100);
    battle.bossCharge = Math.min(3, battle.bossCharge + 1);
    const isSpecial = battle.bossCharge >= 3;
    if (isSpecial) battle.bossCharge = 0;
    const dmg = Math.max(6, Math.round(gym.enemyAtk * diff.enemyAtkMult * phaseMult * waveScale * (isSpecial ? 1.3 : 0.78)));

    battle.enemyLunge = true;
    showBossSpeech(
      isSpecial
        ? [{ vi: 'Đòn', es: '¡golpe' }, { vi: 'đặc biệt!', es: 'especial!' }]
        : [{ vi: 'Chậm quá!', es: '¡muy lento!' }, { vi: 'Lượt tôi!', es: '¡mi turno!' }],
      { stepMs: 210, holdMs: 1700 }
    );
    playSfx('error');
    haptic([35, 30]);
    patchBattleUI();

    FX.launchProjectile(false, isSpecial ? '#ff2a1a' : '#ff7b45', () => {
      if (!battle || battle.finished) return;
      battle.playerHp = Math.max(0, battle.playerHp - dmg);
      battle.streak = 0;
      battle.mistakesInBattle += 1;
      battle.playerHit = true;
      battle.arenaShake = true;
      FX.burstArena(false, ['#ff5c42', '#ffb199', '#8f140d'], isSpecial ? 26 : 16);
      triggerFx(`-${dmg}`, 'enemy', 'enemy', isSpecial ? '¡ESPECIAL RIVAL!' : '¡ATAQUE POR TIEMPO!', '');

      if (battle.playerHp <= 0) {
        handleDefeat(gym);
      } else {
        pauseAtbBrief(1500);
      }
      patchBattleUI();
    }, 230);
  }

  function handleDefeat(gym) {
    battle.finished = 'lose';
    stopBattleTicker();
    state.stats.battlesLost += 1;
    const waveBonus = battle.mode === 'endless' ? Math.max(0, (battle.wave - 1) * 45) : 0;
    const consolationW = Math.round(gym.rewardWisdom * 0.25) + waveBonus;
    const consolationD = Math.round(gym.rewardDong * 0.2) + waveBonus;
    state.wisdom += consolationW;
    state.dong += consolationD;
    if (battle.mode === 'endless' && battle.wave > 1) {
      const dropCount = Math.min(4, Math.floor(battle.wave / 2) + 1);
      const pool = DATA.CARDS.filter((c) => state.cards[c.id] || c.tier <= Math.min(6, Math.ceil(battle.wave / 2) + 1));
      battle.drops = [];
      for (let i = 0; i < dropCount; i++) {
        battle.drops.push(grantCardDrop(pool[Math.floor(Math.random() * pool.length)].id));
      }
    }
    battle.loseRewards = { w: consolationW, d: consolationD };
    playSfx('defeat');
    persist();
    updateHud();
  }

  function startBattleTicker() {
    stopBattleTicker();
    lastAtbTickStep = -1;
    battleTickId = setInterval(() => {
      if (!battle || battle.finished || battle.awaitingNext || battle.choosingBlessing || battle.comboRibbon || currentTab !== 'battle') return;
      if (typeof document !== 'undefined' && document.hidden) return;
      const modalOpen = !document.getElementById('modal-root')?.classList.contains('hidden');
      const cutinOpen = !document.getElementById('cutin-root')?.classList.contains('hidden');
      if (modalOpen || cutinOpen) return;

      const now = Date.now();
      const arena = document.querySelector('.arena-box');
      const fill = document.getElementById('enemy-atb-fill');
      const isFrozen = now < (battle.freezeUntil || 0);

      if (arena) arena.classList.toggle('arena-frozen', isFrozen);
      if (fill) fill.classList.toggle('frozen', isFrozen);

      if (isFrozen || now < (battle.pauseUntil || 0)) return;

      const gym = GYMS_MAP[battle.gymId];
      const bellSlow = 1 + (state.relics.goldBell || 0) * 0.12;
      const phaseSpeed = battle.phase2Active ? 1.18 : 1.0;
      const endlessAdd = battle.mode === 'endless' ? (battle.endlessBlessings.atbAdd || 0) : 0;
      const effectiveSec = Math.max(5.5, ((gym.atbSec || 13) + endlessAdd) * bellSlow / phaseSpeed);
      battle.enemyAtb = Math.min(100, battle.enemyAtb + (100 / (effectiveSec * 10)));

      if (fill) {
        fill.style.width = `${battle.enemyAtb.toFixed(1)}%`;
        fill.classList.toggle('hot', battle.enemyAtb >= 70);
      }
      if (arena) {
        arena.classList.toggle('arena-danger', battle.enemyAtb >= 72);
      }

      if (battle.enemyAtb >= 75) {
        const tickBucket = Math.floor(battle.enemyAtb / 6);
        if (tickBucket !== lastAtbTickStep) {
          lastAtbTickStep = tickBucket;
          playTick(battle.enemyAtb >= 88);
        }
      }

      if (battle.enemyAtb >= 74 && !battle.tauntShownForTurn && battle.challenge && !battle.challenge.audioOnly && battle.challenge.kind !== 'trap') {
        battle.tauntShownForTurn = true;
        const t = gym.taunts ? gym.taunts[Math.floor(Math.random() * gym.taunts.length)] : [{ vi: 'Nhanh lên!', es: '¡date prisa!' }];
        showBossSpeech(t, { stepMs: 210, holdMs: 1650 });
      }

      if (battle.enemyAtb >= 100) {
        triggerEnemyTimedAttack();
      }
    }, 100);
  }

  function buildBattleHand(gym, challenge) {
    const ownedIds = Object.keys(state.cards);
    const handSet = new Set();

    if (challenge && challenge.kind === 'recipe' && challenge.recipe) {
      challenge.recipe.cards.forEach((id) => handSet.add(id));
    } else if (challenge && challenge.kind === 'word' && challenge.card) {
      handSet.add(challenge.card.id);
    }

    // Prioritize favorite companion card when it fits naturally in distractors
    if (state.favCardId && CARDS_MAP[state.favCardId] && handSet.size < 9) {
      handSet.add(state.favCardId);
    }

    const pool = [...gym.allowedCards, ...ownedIds].filter((id) => CARDS_MAP[id]);
    const uniquePool = [...new Set(pool)];
    for (let i = uniquePool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [uniquePool[i], uniquePool[j]] = [uniquePool[j], uniquePool[i]];
    }
    for (const id of uniquePool) {
      if (handSet.size >= 9) break;
      handSet.add(id);
    }
    for (const c of DATA.CARDS) {
      if (handSet.size >= 9) break;
      if (state.cards[c.id]) handSet.add(c.id);
    }

    const hand = Array.from(handSet);
    for (let i = hand.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [hand[i], hand[j]] = [hand[j], hand[i]];
    }
    return hand;
  }

  function rollChallenge(isFirstTurn = false) {
    const gym = GYMS_MAP[battle.gymId];
    battle.slots = [];
    battle.eliminatedIds = [];
    battle.hintRevealed = false;
    battle.lanternTargetId = null;
    battle.enemyAtb = 0;
    battle.tauntShownForTurn = false;
    battle.dealKey += 1;
    lastAtbTickStep = -1;
    pauseAtbBrief(isFirstTurn ? 4400 : 1500);

    const roll = Math.random();
    const eligibleTraps = DATA.TRAPS.filter((t) => t.minGym <= (battle.mode === 'endless' ? Math.max(2, gym.order) : gym.order));

    if (!isFirstTurn && gym.trapRate > 0 && eligibleTraps.length > 0 && roll < gym.trapRate) {
      const trap = eligibleTraps[Math.floor(Math.random() * eligibleTraps.length)];
      const answerIdx = Math.floor(Math.random() * trap.options.length);
      battle.challenge = { kind: 'trap', trap, answerIdx, answer: trap.options[answerIdx] };
      battle.hand = [];
      setTimeout(() => {
        if (battle && !battle.finished && battle.challenge && battle.challenge.kind === 'trap') {
          pauseAtbBrief(3200);
          playNeuralAudio(battle.challenge.answer.audio, 1.0, null, battle.challenge.answer.vi);
        }
      }, isFirstTurn ? 1050 : 220);
      return;
    }

    const gymRecipes = gym.allowedRecipes.map((id) => RECIPES_MAP[id]).filter(Boolean);
    const wantsRecipe = gymRecipes.length > 0 && (gym.shield || Math.random() < (gym.order === 1 ? 0.55 : 0.78));

    if (wantsRecipe) {
      const recipe = gymRecipes[Math.floor(Math.random() * gymRecipes.length)];
      const audioOnly = !isFirstTurn && Math.random() < gym.audioOnlyRate;
      battle.challenge = { kind: 'recipe', recipe, audioOnly };
      battle.hand = buildBattleHand(gym, battle.challenge);
      if (audioOnly) {
        setTimeout(() => {
          if (battle && !battle.finished && battle.challenge && battle.challenge.recipe === recipe) {
            pauseAtbBrief(3400);
            playNeuralAudio(recipe.audio, 1.0, null, recipe.vi);
          }
        }, 220);
      }
      return;
    }

    const candidates = gym.allowedCards.map((id) => CARDS_MAP[id]).filter(Boolean);
    const card = candidates[Math.floor(Math.random() * candidates.length)] || DATA.CARDS[0];
    const audioOnly = !isFirstTurn && Math.random() < gym.audioOnlyRate;
    battle.challenge = { kind: 'word', card, audioOnly };
    battle.hand = buildBattleHand(gym, battle.challenge);
    if (audioOnly) {
      setTimeout(() => {
        if (battle && !battle.finished && battle.challenge && battle.challenge.card === card) {
          pauseAtbBrief(2800);
          playNeuralAudio(card.audio, 1.0, null, card.vi);
        }
      }, 220);
    }
  }

  function triggerFx(popText, popKind, vfxType = null, effText = null, effKind = '', coinBurstText = null) {
    if (!battle) return;
    battle.fxSeq += 1;
    const seq = battle.fxSeq;
    battle.popText = popText;
    battle.popKind = popKind;
    battle.vfxType = vfxType;
    battle.effText = effText;
    battle.effKind = effKind;
    battle.coinBurstText = coinBurstText;
    setTimeout(() => {
      if (battle && battle.fxSeq === seq) {
        battle.popText = null;
        battle.vfxType = null;
        battle.effText = null;
        battle.coinBurstText = null;
        document.querySelectorAll('.dmg-pop, .battle-vfx, .eff-banner, .coin-burst').forEach((el) => el.remove());
      }
    }, 900);
  }

  function applyEnemyCounter(gym, mult, reasonText, extraFb) {
    const diff = DATA.DIFFICULTIES[state.difficulty] || DATA.DIFFICULTIES.desafio;
    const phaseMult = battle.phase2Active ? 1.25 : 1.0;
    const waveScale = battle.mode === 'endless' ? 1 + (battle.wave - 1) * 0.08 : 1;
    battle.prevPlayerPct = Math.round((battle.playerHp / battle.playerMaxHp) * 100);
    battle.bossCharge = Math.min(3, battle.bossCharge + 1);
    const isSpecial = battle.bossCharge >= 3;
    const specialMult = isSpecial ? 1.4 : 1.0;
    if (isSpecial) battle.bossCharge = 0;

    const dmg = Math.max(8, Math.round(gym.enemyAtk * diff.enemyAtkMult * phaseMult * waveScale * mult * specialMult));
    battle.streak = 0;
    battle.mistakesInBattle += 1;
    battle.chiliActive = false;
    state.stats.mistakes += 1;
    battle.enemyLunge = true;
    showBossSpeech(
      isSpecial
        ? [{ vi: 'Tuyệt chiêu!', es: '¡especial!' }]
        : [{ vi: 'Sai rồi!', es: '¡error!' }, { vi: 'Phản đòn!', es: '¡contraataco!' }],
      { stepMs: 210, holdMs: 1650 }
    );
    clearComboRibbon();
    playSfx('error');
    haptic([40, 25, 40]);
    patchBattleUI();

    FX.launchProjectile(false, isSpecial ? '#ff2a1a' : '#ff5c42', () => {
      if (!battle || battle.finished) return;
      battle.playerHp = Math.max(0, battle.playerHp - dmg);
      battle.playerHit = true;
      battle.arenaShake = true;
      FX.burstArena(false, ['#ff5c42', '#ffd2b8', '#8f140d'], isSpecial ? 26 : 16);
      triggerFx(`-${dmg}`, 'enemy', 'enemy', isSpecial ? '¡ATAQUE ESPECIAL!' : null, '');
      battle.feedback = {
        ok: false,
        title: `${isSpecial ? '💥 Especial · ' : ''}${reasonText} (-${dmg} HP)`,
        ...extraFb,
      };
      if (battle.playerHp <= 0) {
        handleDefeat(gym);
      } else {
        battle.awaitingNext = true;
        persist();
      }
      patchBattleUI();
    }, 220);
  }

  function grantCardDrop(cardId) {
    const isNew = !state.cards[cardId];
    if (isNew) {
      state.cards[cardId] = 1;
      state.cardStars[cardId] = 1;
      state.cardCopies[cardId] = 0;
    } else {
      state.cardCopies[cardId] = (state.cardCopies[cardId] || 0) + 1;
    }
    return { cardId, vi: CARDS_MAP[cardId].vi, isNew };
  }

  function checkVictory(gym) {
    if (gym.phase2 && !battle.phase2Active && battle.enemyHp <= Math.round(battle.enemyMaxHp * 0.5) && battle.enemyHp > 0) {
      battle.phase2Active = true;
      showSlashCutin('phase2', `🔥 ${gym.name} · FASE 2`, '¡Ahora sus ataques son más rápidos y feroces!');
      showBossSpeech([{ vi: 'Bây giờ', es: 'ahora' }, { vi: 'nghiêm túc!', es: '¡en serio!' }], { stepMs: 240, holdMs: 1850 });
    }
    if (battle.enemyHp <= 0) {
      clearComboRibbon();
      clearBossSpeech();
      if (battle.mode === 'endless') {
        playSfx('victoryFanfare');
        FX.confetti(30);
        if (battle.wave % 2 === 0) {
          battle.choosingBlessing = true;
          const pool = [...DATA.ENDLESS_BLESSINGS];
          const picks = [];
          while (picks.length < 2 && pool.length) {
            picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
          }
          battle.blessingChoices = picks;
          patchBattleUI();
        } else {
          advanceEndlessWave();
        }
        return true;
      }

      battle.finished = 'win';
      stopBattleTicker();
      state.stats.battlesWon += 1;
      state.gymWins[gym.id] = (state.gymWins[gym.id] || 0) + 1;
      state.chestCharge = Math.min(3, (state.chestCharge || 0) + 1);
      recordQuestProgress('win', 1);

      const diff = DATA.DIFFICULTIES[state.difficulty] || DATA.DIFFICULTIES.desafio;
      const coinRelicMult = 1 + (state.relics.luckyCoin || 0) * 0.25;
      const firstTime = !state.badges.includes(gym.id);
      const hpRatio = battle.playerHp / battle.playerMaxHp;
      let stars = 1;
      if (hpRatio >= 0.55) stars = 2;
      if (battle.mistakesInBattle === 0 || state.difficulty === 'maestro') stars = 3;
      if (battle.mistakesInBattle === 0) state.stats.perfectWins = (state.stats.perfectWins || 0) + 1;
      const prevStars = state.gymStars[gym.id] || 0;
      state.gymStars[gym.id] = Math.max(prevStars, stars);
      battle.earnedStars = stars;
      battle.firstTimeWin = firstTime;

      const mult = (firstTime ? 1.0 : 0.65) * diff.rewardMult;
      const w = Math.round(gym.rewardWisdom * mult);
      const d = Math.round(gym.rewardDong * mult * coinRelicMult);
      const e = Math.round(gym.rewardEssence * mult);
      state.wisdom += w;
      state.dong += d;
      state.essence += e;
      if (firstTime) state.badges.push(gym.id);

      const dropPool = (gym.dropPool && gym.dropPool.length ? gym.dropPool : gym.allowedCards).filter((id) => CARDS_MAP[id]);
      const dropCount = 2 + (state.relics.scholarSeal || 0) + (stars > prevStars && prevStars > 0 ? 1 : 0);
      const drops = [];
      for (let i = 0; i < dropCount; i++) {
        drops.push(grantCardDrop(dropPool[Math.floor(Math.random() * dropPool.length)]));
      }
      battle.drops = drops;
      battle.winRewards = { w, d, e, firstTime, wins: state.gymWins[gym.id], stars };
      playSfx('victoryFanfare');
      FX.confetti(64);
      setTimeout(() => playSfx('starPop'), 220);
      if (stars >= 2) setTimeout(() => playSfx('starPop'), 420);
      if (stars >= 3) setTimeout(() => playSfx('starPop'), 620);
      persist();
      updateHud();
      return true;
    }
    return false;
  }

  function rewardHitCoins(cardIds, bonusMult = 1.0) {
    let coins = 0;
    cardIds.forEach((id) => {
      coins += getCardCoinYield(id);
      if (id === state.favCardId) coins += 2;
    });
    if (battle.dragonTurns > 0) bonusMult *= 2.0;
    if (battle.mode === 'endless') bonusMult *= (battle.endlessBlessings.goldMult || 1);
    const total = Math.round(coins * bonusMult);
    if (total > 0) {
      state.dong += total;
      updateHud();
      FX.flyCoinsFrom(document.querySelector('.enemy-sprite-wrap'), Math.min(6, Math.max(2, Math.floor(total / 6))));
    }
    return total;
  }

  function chargeOverdrive(amount) {
    if (battle.dragonTurns > 0 || battle.overdriveReady) return;
    const odMult = battle.mode === 'endless' ? (battle.endlessBlessings.odMult || 1) : 1;
    battle.overdrive = Math.min(100, battle.overdrive + Math.round(amount * odMult));
    if (battle.overdrive >= 100) {
      battle.overdriveReady = true;
      playSfx('fusionReady');
      toast('🐉 ¡Overdrive al 100 %! Pulsa ¡DESATAR! en tu barra.');
    }
  }

  function showFastRibbon(fb, isNewPhrase = false) {
    if (!battle) return;
    battle.comboRibbon = fb;
    const slot = document.getElementById('battle-combo-ribbon');
    if (slot) {
      slot.innerHTML = `<div class="combo-ribbon" id="active-combo-ribbon" title="Toca para pasar ya">
        <div class="combo-ribbon-main">
          <div class="combo-ribbon-vi">✓ ${esc(fb.vi)}</div>
          <div class="combo-ribbon-sub">Lit: ${esc(fb.literal)} · Hab: ${esc(fb.spoken)}</div>
        </div>
        <button type="button" class="combo-ribbon-btn" id="btn-ribbon-info" aria-label="Ver explicación">📖</button>
      </div>`;
      const rib = document.getElementById('active-combo-ribbon');
      if (rib) {
        rib.onclick = (e) => {
          if (e.target.closest('#btn-ribbon-info')) {
            e.stopPropagation();
            if (battle.autoNextTimer) clearTimeout(battle.autoNextTimer);
            openFeedbackModal(fb);
            return;
          }
          clearComboRibbon();
          battle.awaitingNext = false;
          battle.turn += 1;
          rollChallenge(false);
          patchBattleUI();
        };
      }
    }
    scheduleNextTurnFast(isNewPhrase ? 1850 : 1280);
  }

  function openFeedbackModal(fb) {
    openModal(`
      <div class="modal-head">
        <div>
          <span class="chip ${fb.ok ? 'chip-jade' : 'chip-danger'}">${esc(fb.title)}</span>
          <h2 class="modal-vi" style="font-size:22px;margin-top:4px">${esc(fb.vi)}</h2>
        </div>
        <button type="button" class="modal-close" id="btn-close-modal" aria-label="Cerrar">×</button>
      </div>
      <div class="meaning-box">
        <div class="meaning-row"><strong>Literal:</strong> ${esc(fb.literal)}</div>
        <div class="meaning-row"><strong>Hablado:</strong> ${esc(fb.spoken)}</div>
        ${fb.phonetic ? `<div class="meaning-row"><strong>Pronunciación:</strong> ${esc(fb.phonetic)}</div>` : ''}
      </div>
      ${fb.audio ? `<div class="audio-row">
        <button type="button" class="audio-btn" id="modal-fb-audio">▶ Normal</button>
        <button type="button" class="audio-btn slow" id="modal-fb-slow">🐢 Lento</button>
      </div>` : ''}
    `);
    document.getElementById('btn-close-modal').onclick = () => {
      closeModal();
      if (battle && battle.comboRibbon) scheduleNextTurnFast(900);
    };
    const mfa = document.getElementById('modal-fb-audio');
    const mfs = document.getElementById('modal-fb-slow');
    if (mfa) mfa.onclick = () => playNeuralAudio(fb.audio, 1.0, mfa, fb.vi);
    if (mfs) mfs.onclick = () => playNeuralAudio(fb.audio, 0.72, mfs, fb.vi);
  }

  function submitBattleAttack() {
    if (!battle || battle.finished || !battle.challenge || battle.awaitingNext || battle.comboRibbon) return;
    if (battle.slots.length === 0) {
      const btn = document.getElementById('btn-attack');
      if (btn) { btn.classList.remove('card-reject-shake'); void btn.offsetWidth; btn.classList.add('card-reject-shake'); }
      haptic(18);
      toast('Elige una carta primero.');
      return;
    }

    const gym = GYMS_MAP[battle.gymId];
    const ch = battle.challenge;
    const rates = computeRates();
    const playedIds = [...battle.slots];
    const isParry = battle.enemyAtb >= 72 && battle.enemyAtb < 100;
    const isFast = battle.enemyAtb < 45;
    const fastMult = isParry ? 1.45 : isFast ? 1.3 : 1.0;
    const dragonMult = battle.dragonTurns > 0 ? 1.8 : 1.0;
    const chiliMult = battle.chiliActive ? 2.0 : 1.0;
    const amuletMult = 1 + (state.relics.dragonAmulet || 0) * 0.2;
    const endFusMult = battle.mode === 'endless' ? (battle.endlessBlessings.fusionMult || 1) : 1;
    const hasWeak = playedIds.some((id) => CARDS_MAP[id] && CARDS_MAP[id].type === gym.weakType);
    const weakMult = hasWeak ? 1.25 : 1.0;
    const favType = state.favCardId && CARDS_MAP[state.favCardId] ? CARDS_MAP[state.favCardId].type : null;
    const favMult = favType && playedIds.some((id) => CARDS_MAP[id] && CARDS_MAP[id].type === favType) ? 1.15 : 1.0;

    let isNewPhrase = false;
    const assembledRecipe = findExactRecipe(playedIds);
    if (assembledRecipe && !state.discoveredRecipes.includes(assembledRecipe.id)) {
      state.discoveredRecipes.push(assembledRecipe.id);
      state.wisdom += 35;
      isNewPhrase = true;
      toast(`¡Nueva frase descubierta: ${assembledRecipe.vi}! (+35 ✦)`);
    }

    if (ch.kind === 'recipe') {
      const target = ch.recipe;
      if (playedIds.join('|') === target.cards.join('|')) {
        let baseSum = 0;
        playedIds.forEach((id) => { baseSum += getCardPower(id, true); });
        const streakBonus = 1 + Math.min(0.6, battle.streak * 0.12);
        const dmg = Math.round((baseSum * 0.45 + rates.atkBonus) * target.powerMult * streakBonus * amuletMult * endFusMult * weakMult * favMult * fastMult * dragonMult * chiliMult);
        battle.playerLunge = true;
        battle.slots = [];
        pauseAtbBrief(isParry ? 2400 : 1800);
        playComboSfx(isParry ? 'parry' : 'hit', battle.streak);
        playNeuralAudio(target.audio, 1.0, null, target.vi);
        haptic(isParry ? [25, 20, 40] : 22);
        patchBattleUI();

        FX.launchProjectile(true, isParry ? '#6ef7e0' : '#ffcf4d', () => {
          if (!battle || battle.finished) return;
          battle.prevEnemyPct = Math.round((battle.enemyHp / battle.enemyMaxHp) * 100);
          battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
          battle.bossCharge = Math.max(0, battle.bossCharge - (isParry ? 2 : 1));
          battle.streak += 1;
          battle.maxStreak = Math.max(battle.maxStreak, battle.streak);
          if (battle.mode === 'endless' && battle.streak > (state.endless.bestCombo || 0)) state.endless.bestCombo = battle.streak;
          if (battle.streak >= 4) recordQuestProgress('streak4', 1);
          recordQuestProgress('fusion', 1);
          if (isParry || isFast) {
            recordQuestProgress('fast', 1);
            if (isParry) { state.stats.parryCount = (state.stats.parryCount || 0) + 1; battle.enemyAtb = 0; battle.parryFlash = true; }
            else state.stats.fastHits = (state.stats.fastHits || 0) + 1;
          }
          battle.focus = Math.min(battle.maxFocus, battle.focus + 1);
          state.stats.correctHits += 1;
          battle.enemyHit = true;
          battle.hitstopFlash = true;
          battle.arenaShake = true;
          if (gym.shield) { battle.shieldCracking = true; playSfx('shatter'); }
          FX.burstArena(true, isParry ? ['#6ef7e0', '#fff', '#42e09c'] : ['#ffdf6b', '#42e09c', '#ff9900'], 24);
          const hitCoins = rewardHitCoins(playedIds, isFast || isParry ? 1.35 : 1.0);
          if (battle.dragonTurns > 0) battle.dragonTurns -= 1;
          chargeOverdrive(isParry ? 42 : isFast ? 38 : 28);
          battle.chiliActive = false;
          showBossSpeech(
            isParry
              ? [{ vi: 'Cắt lời', es: '¡me' }, { vi: 'tôi rồi!', es: 'cortaste!' }]
              : [{ vi: 'Câu hay!', es: '¡buena frase!' }],
            { stepMs: 200, holdMs: 1450 }
          );
          const banner = isParry ? '⚡ ¡PARRY ×1.45!' : chiliMult > 1 ? '¡CHILE ×2!' : gym.shield ? '¡ESCUDO ROTO!' : isFast ? '⚡ ¡VELOZ!' : `¡FUSIÓN ${target.powerMult}×!`;
          triggerFx(`-${dmg}!`, '', 'fusion', banner, 'fusion', hitCoins > 0 ? `+${hitCoins} ₫` : null);

          const fb = {
            ok: true,
            title: `¡FUSIÓN ${target.cards.length}×! (-${dmg} HP)${hitCoins > 0 ? ` · +${hitCoins} ₫` : ''}`,
            vi: target.vi, literal: target.literal, spoken: target.spoken,
            phonetic: target.phonetic, audio: target.audio,
            tones: target.cards.flatMap((id) => CARDS_MAP[id].tones),
          };
          battle.feedback = fb;
          if (!checkVictory(gym)) {
            if (state.fastFlow) {
              patchBattleUI();
              showFastRibbon(fb, isNewPhrase);
            } else {
              battle.awaitingNext = true;
              persist();
              patchBattleUI();
            }
          } else {
            patchBattleUI();
          }
        }, 220);
      } else {
        const shieldHit = gym.shield && playedIds.length === 1;
        applyEnemyCounter(gym, shieldHit ? 1.15 : 1.0, shieldHit ? '🛡️ Escudo Gramatical: palabra suelta' : 'Combinación incorrecta', {
          vi: target.vi, literal: target.literal, spoken: target.spoken,
          phonetic: target.phonetic, audio: target.audio,
          tones: target.cards.flatMap((id) => CARDS_MAP[id].tones),
        });
      }
      return;
    }

    if (ch.kind === 'word') {
      const target = ch.card;
      if (playedIds.length === 1 && playedIds[0] === target.id) {
        const pwr = getCardPower(target.id, true);
        const streakBonus = 1 + Math.min(0.5, battle.streak * 0.1);
        let dmg = Math.round((pwr + rates.atkBonus * 0.6) * streakBonus * weakMult * favMult * fastMult * dragonMult * chiliMult);
        const brokeShield = gym.shield && chiliMult > 1;
        battle.playerLunge = true;
        battle.slots = [];
        pauseAtbBrief(isParry ? 2400 : 1600);
        playComboSfx(isParry ? 'parry' : 'hit', battle.streak);
        playNeuralAudio(target.audio, 1.0, null, target.vi);
        haptic(isParry ? [25, 20, 40] : 16);
        patchBattleUI();

        FX.launchProjectile(true, isParry ? '#6ef7e0' : hasWeak ? '#ffd24c' : '#42e09c', () => {
          if (!battle || battle.finished) return;
          battle.prevEnemyPct = Math.round((battle.enemyHp / battle.enemyMaxHp) * 100);
          if (gym.shield && !brokeShield) {
            dmg = Math.max(8, Math.round(dmg * 0.3));
            playSfx('shield');
          } else if (brokeShield) {
            battle.shieldCracking = true;
            playSfx('shatter');
          }
          battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
          battle.streak += 1;
          battle.maxStreak = Math.max(battle.maxStreak, battle.streak);
          if (battle.mode === 'endless' && battle.streak > (state.endless.bestCombo || 0)) state.endless.bestCombo = battle.streak;
          if (battle.streak >= 4) recordQuestProgress('streak4', 1);
          if (isParry || isFast) {
            recordQuestProgress('fast', 1);
            if (isParry) { state.stats.parryCount = (state.stats.parryCount || 0) + 1; battle.enemyAtb = 0; battle.bossCharge = Math.max(0, battle.bossCharge - 1); battle.parryFlash = true; }
            else state.stats.fastHits = (state.stats.fastHits || 0) + 1;
          }
          battle.focus = Math.min(battle.maxFocus, battle.focus + 1);
          state.stats.correctHits += 1;
          battle.enemyHit = true;
          battle.hitstopFlash = !gym.shield || brokeShield;
          battle.arenaShake = !gym.shield || brokeShield;
          FX.burstArena(true, isParry ? ['#6ef7e0', '#fff'] : hasWeak ? ['#ffdf6b', '#fff5b8'] : ['#42e09c', '#fff6d9'], 16);
          const hitCoins = rewardHitCoins([target.id], isFast || isParry ? 1.35 : 1.0);
          if (battle.dragonTurns > 0) battle.dragonTurns -= 1;
          chargeOverdrive(isParry ? 32 : isFast ? 28 : 20);
          battle.chiliActive = false;
          if (isParry) {
            showBossSpeech([{ vi: 'Phản xạ', es: '¡buen' }, { vi: 'tốt!', es: 'reflejo!' }], { stepMs: 200, holdMs: 1400 });
          } else if (brokeShield) {
            showBossSpeech([{ vi: 'Khiên của', es: '¡mi' }, { vi: 'tôi…!', es: 'escudo!' }], { stepMs: 200, holdMs: 1400 });
          } else if (isFast) {
            showBossSpeech([{ vi: 'Nhanh quá!', es: '¡qué rápido!' }], { stepMs: 200, holdMs: 1300 });
          } else {
            clearBossSpeech();
          }

          const banner = isParry ? '⚡ ¡PARRY ×1.45!' : brokeShield ? '¡ESCUDO ROTO!' : gym.shield ? 'ESCUDO ACTIVO' : hasWeak ? '¡DÉBIL ×1.25!' : isFast ? '⚡ ¡VELOZ!' : null;
          triggerFx(gym.shield && !brokeShield ? `🛡️ -${dmg}` : `-${dmg}`, gym.shield && !brokeShield ? 'shield' : '', 'slash', banner, brokeShield || isParry ? 'fusion' : '', hitCoins > 0 ? `+${hitCoins} ₫` : null);

          const fb = {
            ok: true,
            title: `¡Acierto! (-${dmg} HP)${hitCoins > 0 ? ` · +${hitCoins} ₫` : ''}`,
            vi: target.vi, literal: target.literal, spoken: target.spoken,
            phonetic: target.phonetic, audio: target.audio, tones: target.tones,
          };
          battle.feedback = fb;
          if (!checkVictory(gym)) {
            if (state.fastFlow) {
              patchBattleUI();
              showFastRibbon(fb, false);
            } else {
              battle.awaitingNext = true;
              persist();
              patchBattleUI();
            }
          } else {
            patchBattleUI();
          }
        }, 210);
      } else {
        applyEnemyCounter(gym, 0.95, 'Carta equivocada', {
          vi: target.vi, literal: target.literal, spoken: target.spoken,
          phonetic: target.phonetic, audio: target.audio, tones: target.tones,
        });
      }
    }
  }

  function submitTrapChoice(idx) {
    if (!battle || battle.finished || !battle.challenge || battle.challenge.kind !== 'trap' || battle.awaitingNext || battle.comboRibbon) return;
    const gym = GYMS_MAP[battle.gymId];
    const ch = battle.challenge;
    const chosen = ch.trap.options[idx];
    const answer = ch.answer;
    if (idx === ch.answerIdx) {
      const isParry = battle.enemyAtb >= 72 && battle.enemyAtb < 100;
      const isFast = battle.enemyAtb < 45;
      const dragonMult = battle.dragonTurns > 0 ? 1.8 : 1.0;
      const chiliMult = battle.chiliActive ? 2.0 : 1.0;
      const dmg = Math.round((52 + gym.order * 16 + battle.streak * 10) * (isParry ? 1.45 : isFast ? 1.25 : 1.0) * dragonMult * chiliMult);
      battle.playerLunge = true;
      pauseAtbBrief(2200);
      playComboSfx(isParry ? 'parry' : 'hit', battle.streak + 1);
      playNeuralAudio(answer.audio, 1.0, null, answer.vi);
      haptic([20, 20, 35]);

      FX.launchProjectile(true, '#6ef7e0', () => {
        if (!battle || battle.finished) return;
        battle.prevEnemyPct = Math.round((battle.enemyHp / battle.enemyMaxHp) * 100);
        battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
        battle.bossCharge = Math.max(0, battle.bossCharge - (isParry ? 2 : 1));
        battle.streak += 1;
        battle.maxStreak = Math.max(battle.maxStreak, battle.streak);
        state.stats.trapsHit = (state.stats.trapsHit || 0) + 1;
        recordQuestProgress('trap', 1);
        if (isParry || isFast) {
          recordQuestProgress('fast', 1);
          if (isParry) { state.stats.parryCount = (state.stats.parryCount || 0) + 1; battle.enemyAtb = 0; battle.parryFlash = true; }
        }
        battle.focus = Math.min(battle.maxFocus, battle.focus + 1);
        state.stats.correctHits += 1;
        battle.enemyHit = true;
        battle.hitstopFlash = true;
        battle.arenaShake = true;
        FX.burstArena(true, ['#6ef7e0', '#ffdf6b', '#fff'], 22);
        const coinBonus = Math.round((10 + gym.order * 5) * (1 + (state.relics.luckyCoin || 0) * 0.25) * (battle.dragonTurns > 0 ? 2 : 1));
        state.dong += coinBonus;
        updateHud();
        FX.flyCoinsFrom(document.querySelector('.enemy-sprite-wrap'), 4);
        if (battle.dragonTurns > 0) battle.dragonTurns -= 1;
        chargeOverdrive(isParry ? 38 : 30);
        battle.chiliActive = false;
        showBossSpeech([{ vi: 'Tai tinh', es: '¡buen' }, { vi: 'đấy…!', es: 'oído!' }], { stepMs: 200, holdMs: 1400 });
        triggerFx(`-${dmg}!`, '', 'fusion', isParry ? '⚡ ¡PARRY TONAL!' : '¡CRÍTICO TONAL!', 'fusion', `+${coinBonus} ₫`);

        const fb = {
          ok: true,
          title: `¡Oído tonal perfecto! (-${dmg} HP · +${coinBonus} ₫)`,
          vi: `${answer.vi} (${DATA.TONES[answer.tone].name})`,
          literal: answer.literal,
          spoken: `Tono ${DATA.TONES[answer.tone].label.toLowerCase()}.`,
          phonetic: `${answer.vi} → ${DATA.TONES[answer.tone].desc}`,
          audio: answer.audio, tones: [answer.tone],
          trapOptions: ch.trap.options, answerIdx: ch.answerIdx,
        };
        battle.feedback = fb;
        if (!checkVictory(gym)) {
          if (state.fastFlow) {
            patchBattleUI();
            showFastRibbon(fb, false);
          } else {
            battle.awaitingNext = true;
            persist();
            patchBattleUI();
          }
        } else {
          patchBattleUI();
        }
      }, 210);
    } else {
      applyEnemyCounter(gym, 1.15, `¡Caíste en la trampa! Dijiste «${chosen.vi}»`, {
        vi: `Era: ${answer.vi} (${DATA.TONES[answer.tone].name})`,
        literal: `${answer.literal} (no «${chosen.literal}»)`,
        spoken: DATA.TONES[answer.tone].label,
        phonetic: DATA.TONES[answer.tone].desc,
        audio: answer.audio, tones: [answer.tone],
        trapOptions: ch.trap.options, answerIdx: ch.answerIdx,
      });
    }
  }

  function useBattleItem(itemId) {
    if (!battle || battle.finished || battle.awaitingNext || battle.choosingBlessing) return;
    const qty = state.items[itemId] || 0;
    if (qty <= 0) { toast('Compra más en la pestaña Tienda.'); return; }
    if (itemId === 'coffee') {
      if (battle.playerHp >= battle.playerMaxHp) { toast('Tu HP ya está al máximo.'); return; }
      state.items.coffee -= 1;
      const heal = Math.round(battle.playerMaxHp * 0.4);
      battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + heal);
      pauseAtbBrief(3000);
      playSfx('coin');
      FX.burstArena(false, ['#42e09c', '#b7ffd3', '#fff'], 16);
      triggerFx(`+${heal} HP`, 'heal', null, '¡CAFÉ CURATIVO!', 'fusion');
      toast(`☕ +${heal} HP y rival frenado 3 s`);
    } else if (itemId === 'freeze') {
      state.items.freeze -= 1;
      battle.freezeUntil = Date.now() + 10000;
      showBossSpeech([{ vi: 'Lạnh quá…!', es: '¡qué frío!' }], { stepMs: 220, holdMs: 1650 });
      playSfx('shield');
      FX.burstArena(true, ['#7ce7ff', '#d4f6ff', '#fff'], 20);
      triggerFx('❄', 'shield', null, '¡RIVAL CONGELADO 10s!', '');
      toast('🧊 Barra de ataque congelada 10 s.');
    } else if (itemId === 'chili') {
      if (battle.chiliActive) { toast('¡Ya tienes el Chile activo!'); return; }
      state.items.chili -= 1;
      battle.chiliActive = true;
      playSfx('fusionReady');
      FX.burstArena(false, ['#ff7a18', '#ff3b30', '#ffe066'], 16);
      toast('🔥 Próximo golpe ×2 daño y rompe Escudo.');
    } else if (itemId === 'lantern') {
      state.items.lantern -= 1;
      battle.hintRevealed = true;
      if (battle.challenge.kind === 'recipe') battle.lanternTargetId = battle.challenge.recipe.cards[0];
      else if (battle.challenge.kind === 'word') battle.lanternTargetId = battle.challenge.card.id;
      playSfx('fusionReady');
      toast('🏮 Pistas reveladas y 1.ª carta señalada.');
    }
    haptic(15);
    persist();
    patchBattleUI();
  }

  function flyCardGhost(srcBtn, slotIdx) {
    if (!srcBtn || !srcBtn.getBoundingClientRect) return;
    const traySlots = document.querySelectorAll('#battle-tray-slot .tray-slot');
    const dst = traySlots[slotIdx] || document.querySelector('#battle-tray-slot');
    if (!dst || !dst.getBoundingClientRect) return;
    const r0 = srcBtn.getBoundingClientRect();
    const r1 = dst.getBoundingClientRect();
    const g = document.createElement('div');
    g.className = 'flying-card-ghost';
    const vi = srcBtn.querySelector('.vc-vi');
    g.textContent = vi ? vi.textContent : '';
    g.style.left = `${r0.left}px`;
    g.style.top = `${r0.top}px`;
    g.style.width = `${r0.width}px`;
    g.style.height = `${Math.min(54, r0.height)}px`;
    document.body.appendChild(g);
    requestAnimationFrame(() => {
      g.style.transform = `translate(${r1.left - r0.left}px, ${r1.top - r0.top}px) scale(0.75)`;
      g.style.opacity = '0.25';
    });
    setTimeout(() => g.remove(), 200);
  }

  // ---------------- VIEW RENDERERS ----------------
  function render() {
    updateHud();
    const appEl = document.getElementById('app');
    if (appEl) {
      appEl.classList.toggle('in-battle', currentTab === 'battle' && !!battle);
      appEl.classList.remove('tab-battle', 'tab-deck', 'tab-phrases', 'tab-dojo', 'tab-packs');
      appEl.classList.add(`tab-${currentTab}`);
    }
    const main = document.getElementById('main-view');
    if (currentTab === 'battle') {
      if (battle) {
        if (!battleMounted || !document.getElementById('arena-fx-canvas')) {
          mountBattleShell(main);
        }
        patchBattleUI();
      } else {
        FX.detachArena();
        battleMounted = false;
        renderGymMap(main);
      }
    } else if (currentTab === 'deck') {
      renderDeckView(main);
    } else if (currentTab === 'phrases') {
      renderPhrasesView(main);
    } else if (currentTab === 'dojo') {
      renderDojoView(main);
    } else if (currentTab === 'packs') {
      renderPacksView(main);
    }
  }

  const MAP_COORDS = {
    lan: { x: 26, y: 22 },
    minh: { x: 40, y: 80 },
    mai: { x: 72, y: 63 },
    hung: { x: 76, y: 34 },
    linh: { x: 26, y: 48 },
    bao: { x: 66, y: 12 },
  };

  function getDefaultSelectedGymId() {
    if (selectedGymId && GYMS_MAP[selectedGymId]) return selectedGymId;
    for (let i = 0; i < DATA.GYMS.length; i++) {
      const g = DATA.GYMS[i];
      if (getGymGateStatus(g, i).unlocked && !state.badges.includes(g.id)) return g.id;
    }
    return DATA.GYMS[DATA.GYMS.length - 1].id;
  }

  function renderGymMap(main) {
    ensureDailyState();
    const ownedCount = Object.keys(state.cards).length;
    selectedGymId = getDefaultSelectedGymId();
    const selIdx = DATA.GYMS.findIndex((g) => g.id === selectedGymId);
    const selGym = DATA.GYMS[selIdx] || DATA.GYMS[0];
    const selCleared = state.badges.includes(selGym.id);
    const selGate = getGymGateStatus(selGym, selIdx);
    const selUnlocked = selGate.unlocked;
    const selWins = state.gymWins[selGym.id] || 0;
    const selStars = state.gymStars[selGym.id] || 0;
    const totalStars = getTotalGymStars();
    const claimableCount = countClaimableBadges();
    const weakInfo = DATA.TYPES[selGym.weakType];

    // Active trainer pin sits on the first unlocked non-cleared gym
    let targetGymId = DATA.GYMS[DATA.GYMS.length - 1].id;
    for (let i = 0; i < DATA.GYMS.length; i++) {
      if (getGymGateStatus(DATA.GYMS[i], i).unlocked && !state.badges.includes(DATA.GYMS[i].id)) {
        targetGymId = DATA.GYMS[i].id;
        break;
      }
    }

    const routeOrder = ['lan', 'minh', 'mai', 'hung', 'linh', 'bao'];
    const segmentsHtml = routeOrder.slice(0, -1).map((id, i) => {
      const p1 = MAP_COORDS[id];
      const p2 = MAP_COORDS[routeOrder[i + 1]];
      const mx = (p1.x + p2.x) / 2 + (i % 2 === 0 ? 7 : -7);
      const my = (p1.y + p2.y) / 2;
      const d = `M ${p1.x} ${p1.y} Q ${mx} ${my} ${p2.x} ${p2.y}`;
      const fromDone = state.badges.includes(id);
      const toUnlocked = getGymGateStatus(GYMS_MAP[routeOrder[i + 1]], i + 1).unlocked;
      const cls = fromDone && state.badges.includes(routeOrder[i + 1]) ? 'trail-done' : fromDone || toUnlocked ? 'trail-next' : 'trail-locked';
      return `<path d="${d}" fill="none" stroke="rgba(11,44,34,0.5)" stroke-width="2.6" stroke-linecap="round"/><path d="${d}" fill="none" class="${cls}"/>`;
    }).join('');

    main.innerHTML = `<div class="map-screen">
      <div class="map-top-badges">
        <div class="map-badge-row" aria-label="Medallas">
          ${DATA.GYMS.map((g) => {
            const earned = state.badges.includes(g.id);
            return `<span class="map-mini-badge ${earned ? 'earned' : ''}" style="${earned ? `background:${g.color}` : ''}" title="${esc(g.badge)}">${earned ? g.badgeIco : '·'}</span>`;
          }).join('')}
        </div>
        <span class="map-streak-pill" title="Racha diaria">🔥 D${state.dailyStreak.count || 1}</span>
        <span class="map-stats-pill">★${totalStars}/18 · ${ownedCount}/36</span>
      </div>

      <div class="region-map" aria-label="Mapa de aventura de Vietnam">
        <img class="region-map-bg" src="assets/images/map_vietnam.webp" alt="Mapa ilustrado de Vietnam" />
        <div class="region-map-vignette"></div>

        <svg class="map-trail-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          ${segmentsHtml}
        </svg>

        ${DATA.GYMS.map((g, idx) => {
          const coord = MAP_COORDS[g.id];
          const cleared = state.badges.includes(g.id);
          const gate = getGymGateStatus(g, idx);
          const unlocked = gate.unlocked;
          const isTarget = g.id === targetGymId;
          const isSel = g.id === selectedGymId;
          const st = state.gymStars[g.id] || 0;
          return `<button type="button" class="map-node ${cleared ? 'cleared' : ''} ${!unlocked ? 'locked' : ''} ${isTarget && !cleared ? 'active-target' : ''} ${isSel ? 'selected' : ''}" style="left:${coord.x}%;top:${coord.y}%" data-select-gym="${esc(g.id)}" aria-label="${esc(g.name)} en ${esc(g.city)}">
            ${isTarget ? `<div class="map-player-token"><img src="assets/images/player_trainer.webp" alt="" /></div>` : ''}
            <div class="map-node-ring">
              <img class="map-node-img" src="${esc(g.portrait)}" alt="${esc(g.name)}" />
              <span class="map-node-star">${cleared ? '✓' : unlocked ? g.order : '🔒'}</span>
            </div>
            <span class="map-node-label">${g.order}. ${esc(g.city)}</span>
            ${cleared ? `<span class="map-node-stars">${'★'.repeat(st)}${'☆'.repeat(Math.max(0, 3 - st))}</span>` : ''}
          </button>`;
        }).join('')}

        <button type="button" class="map-fab map-fab-left" id="btn-open-endless" title="Torneo del Dragón: oleadas infinitas">🐉 Torneo${state.endless.bestWave ? ` (O.${state.endless.bestWave})` : ''}</button>
        <button type="button" class="map-fab map-fab-right" id="btn-open-missions" title="Misiones diarias, logros e hitos">
          📋 Misiones${claimableCount > 0 ? '<span class="badge-dot"></span>' : ''}
        </button>
      </div>

      <section class="boss-drawer" aria-label="Líder seleccionado">
        <img class="boss-drawer-img" src="${esc(selGym.portrait)}" alt="${esc(selGym.name)}" />
        <div class="boss-drawer-info">
          <div class="boss-drawer-head">
            <h2 class="boss-drawer-name">${selGym.order}. ${esc(selGym.name)}</h2>
            <span class="chip ${selCleared ? 'chip-jade' : selUnlocked ? 'chip-gold' : ''}">${selCleared ? `${'★'.repeat(selStars)} · ${selWins}v` : selUnlocked ? `HP ${selGym.hp}` : '🔒 Maestría'}</span>
          </div>
          <div class="boss-drawer-sub">${esc(selGym.city)} · ATB ${selGym.atbSec}s ${weakInfo ? `· Débil: ${weakInfo.icon} ${esc(weakInfo.name)}` : ''}</div>
          ${!selUnlocked && selGate.checks.length ? `
            <div class="gate-list">
              ${selGate.checks.map((c) => `<span class="gate-pill ${c.ok ? 'ok' : ''}">${esc(c.text)}</span>`).join('')}
            </div>
          ` : `
            <div class="gym-tags" style="margin-bottom:0">
              ${selGym.shield ? `<span class="chip chip-shield">🛡 Escudo</span>` : ''}
              ${selGym.hideHints ? `<span class="chip chip-danger">Sin pistas</span>` : ''}
              ${selGym.trapRate > 0 ? `<span class="chip chip-gold">Tonos</span>` : ''}
              ${selGym.phase2 ? `<span class="chip chip-danger">2 Fases</span>` : ''}
            </div>
          `}
          <div class="boss-drawer-cta">
            <span class="gym-rewards">+${selGym.rewardWisdom}✦ +${selGym.rewardDong}₫ · +${2 + (state.relics.scholarSeal || 0)} cop.</span>
            <button type="button" class="btn ${selUnlocked ? 'btn-arcade' : 'btn-soft'} btn-sm" id="btn-map-fight" ${selUnlocked ? '' : 'disabled'}>
              ${selCleared ? '↻ Repasar' : selUnlocked ? '⚔ ¡Desafiar!' : 'Bloqueado'}
            </button>
          </div>
        </div>
      </section>
    </div>`;

    main.querySelectorAll('[data-select-gym]').forEach((btn) => {
      btn.onclick = () => {
        playSfx('cardPick');
        selectedGymId = btn.dataset.selectGym;
        render();
      };
    });

    const fightBtn = document.getElementById('btn-map-fight');
    if (fightBtn && selUnlocked) fightBtn.onclick = () => startBattle(selGym.id, 'gym');

    const endBtn = document.getElementById('btn-open-endless');
    if (endBtn) endBtn.onclick = startEndlessBattle;

    const misBtn = document.getElementById('btn-open-missions');
    if (misBtn) misBtn.onclick = () => openMissionsModal('quests');
  }

  function renderVfxSvg(vfxType) {
    if (!vfxType) return '';
    if (vfxType === 'fusion') {
      return `<svg class="battle-vfx target-enemy" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="40" fill="none" stroke="#ffe07d" stroke-width="5" stroke-dasharray="12 6"/>
        <path d="M50 8 L58 38 L92 50 L58 62 L50 92 L42 62 L8 50 L42 38 Z" fill="#ffd95a" stroke="#fff9de" stroke-width="3"/>
      </svg>`;
    }
    if (vfxType === 'slash') {
      return `<svg class="battle-vfx target-enemy" viewBox="0 0 100 100" aria-hidden="true">
        <path d="M16 84 Q52 44 88 12" fill="none" stroke="#fff6d0" stroke-width="8" stroke-linecap="round"/>
        <path d="M22 78 Q56 48 84 18" fill="none" stroke="#ff944d" stroke-width="4" stroke-linecap="round"/>
      </svg>`;
    }
    if (vfxType === 'enemy') {
      return `<svg class="battle-vfx target-player" viewBox="0 0 100 100" aria-hidden="true">
        <path d="M14 14 L86 86 M86 14 L14 86" stroke="#ff5c47" stroke-width="9" stroke-linecap="round"/>
        <circle cx="50" cy="50" r="22" fill="rgba(255,92,71,0.42)"/>
      </svg>`;
    }
    return '';
  }

  function mountBattleShell(main) {
    const gym = GYMS_MAP[battle.gymId];
    main.innerHTML = `<div class="view-pad battle-pad">
      <div class="battle-pinned">
        <div class="battle-topbar">
          <button type="button" class="btn btn-soft btn-sm" id="btn-leave-battle">← Mapa</button>
          <span class="chip chip-jade" id="battle-city-chip">${battle.mode === 'endless' ? `🌊 Oleada ${battle.wave}` : esc(gym.city)}</span>
          <div style="display:flex;align-items:center;gap:3px">
            <button type="button" class="battle-flow-pill ${state.fastFlow ? 'fast' : ''}" id="btn-flow-toggle" title="Cambiar entre ritmo rápido y modo estudio">${state.fastFlow ? '⚡' : '📖'}</button>
            <button type="button" class="btn btn-soft btn-sm" id="btn-battle-sfx" style="padding:3px 6px" title="Efectos de sonido">${state.sfxMuted ? '🔇' : '🔊'}</button>
            <button type="button" class="btn btn-soft btn-sm hidden" id="btn-last-fb" title="Explicación del último turno" style="padding:3px 6px">📖</button>
            <span class="chip" id="battle-streak-chip">Racha 0</span>
          </div>
        </div>

        <div class="arena-box arena-theme-${gym.theme || 'hanoi'}" id="arena-box">
          <img class="arena-bg" src="${esc(gym.arena)}" alt="Escenario de batalla en ${esc(gym.city)}" />
          <div class="arena-shade"></div>
          <canvas id="arena-fx-canvas" aria-hidden="true"></canvas>

          <div class="battle-pad-enemy" aria-hidden="true"></div>
          <div class="battle-pad-player" aria-hidden="true"></div>

          <div class="fighter-hud enemy-hud">
            <div class="fh-row">
              <span class="fh-name" id="enemy-name">${esc(gym.name)}</span>
              <span class="fh-hp-txt" id="enemy-hp-txt">${battle.enemyHp}/${battle.enemyMaxHp}</span>
            </div>
            <div class="hp-track">
              <div class="hp-trail" id="enemy-hp-trail" style="width:100%"></div>
              <div class="hp-fill" id="enemy-hp-fill" style="width:100%"></div>
            </div>
            <div class="atb-wrap" title="Tiempo para el contraataque del profesor">
              <span class="atb-lbl" id="enemy-atb-lbl">ATB</span>
              <div class="atb-track">
                <div class="atb-fill" id="enemy-atb-fill" style="width:0%"></div>
              </div>
            </div>
            <div class="fh-status" id="enemy-status"></div>
          </div>

          <div class="enemy-sprite-wrap" id="enemy-sprite">
            <img src="${esc(gym.portrait)}" alt="${esc(gym.name)}" />
            <div class="shield-hex-overlay hidden" id="enemy-shield-hex"></div>
            <span class="boss-sweat hidden" id="enemy-sweat">💧</span>
          </div>

          <div class="player-sprite-wrap" id="player-sprite">
            <img src="assets/images/player_trainer.webp" alt="Tu entrenador" />
          </div>

          <div class="fighter-hud player-hud">
            <div class="fh-row">
              <span class="fh-name">Tú</span>
              <span class="fh-hp-txt" id="player-hp-txt">${battle.playerHp}/${battle.playerMaxHp}</span>
            </div>
            <div class="hp-track">
              <div class="hp-trail" id="player-hp-trail" style="width:100%"></div>
              <div class="hp-fill" id="player-hp-fill" style="width:100%"></div>
            </div>
            <div class="atb-wrap" id="player-od-wrap" title="Overdrive Dragón: ×1.8 daño y ×2 ₫">
              <span class="atb-lbl" id="player-od-lbl">🐉</span>
              <div class="od-track" id="player-od-track">
                <div class="od-fill" id="player-od-fill" style="width:0%"></div>
              </div>
            </div>
            <div class="fh-status" id="player-status"></div>
          </div>

          <div id="battle-fx-overlay"></div>
          <div id="battle-combo-ribbon"></div>
        </div>

        <div id="boss-speech-slot" class="boss-speech-slot"></div>
        <div id="battle-prompt-slot"></div>
        <div id="battle-tray-slot"></div>
      </div>

      <div class="battle-hand-scroll" id="battle-hand-slot"></div>
    </div>`;

    battleMounted = true;
    FX.attachArena(document.getElementById('arena-fx-canvas'), gym.theme || 'hanoi');

    document.getElementById('btn-leave-battle').onclick = () => {
      stopBattleTicker();
      FX.detachArena();
      battleMounted = false;
      battle = null;
      render();
    };
    document.getElementById('btn-flow-toggle').onclick = () => {
      state.fastFlow = !state.fastFlow;
      persist();
      const btn = document.getElementById('btn-flow-toggle');
      if (btn) { btn.textContent = state.fastFlow ? '⚡' : '📖'; btn.classList.toggle('fast', state.fastFlow); }
      toast(state.fastFlow ? '⚡ Modo Rápido: avanza solo tras acertar.' : '📖 Modo Estudio: pausa tras cada turno.');
    };
    document.getElementById('btn-battle-sfx').onclick = () => {
      state.sfxMuted = !state.sfxMuted;
      persist();
      updateHud();
      document.getElementById('btn-battle-sfx').textContent = state.sfxMuted ? '🔇' : '🔊';
      toast(state.sfxMuted ? 'Efectos RPG silenciados (la voz sigue activa).' : 'Efectos RPG activados.');
    };
    document.getElementById('btn-last-fb').onclick = () => {
      if (battle && battle.feedback) openFeedbackModal(battle.feedback);
    };
  }

  function patchBattleUI() {
    if (!battle || !battleMounted) return;
    const gym = GYMS_MAP[battle.gymId];
    const ePct = Math.max(0, Math.min(100, Math.round((battle.enemyHp / battle.enemyMaxHp) * 100)));
    const pPct = Math.max(0, Math.min(100, Math.round((battle.playerHp / battle.playerMaxHp) * 100)));
    const ch = battle.challenge;
    const hideHints = gym.hideHints && !battle.hintRevealed;
    const isFrozen = Date.now() < (battle.freezeUntil || 0);
    const isDanger = !battle.finished && !battle.awaitingNext && !battle.choosingBlessing && battle.enemyAtb >= 72;
    const isDragon = battle.dragonTurns > 0;

    // Topbar
    const cityChip = document.getElementById('battle-city-chip');
    if (cityChip) cityChip.textContent = battle.mode === 'endless' ? `🌊 Oleada ${battle.wave}` : gym.city;
    const streakChip = document.getElementById('battle-streak-chip');
    if (streakChip) {
      streakChip.textContent = `Racha ${battle.streak}`;
      streakChip.className = `chip ${battle.streak >= 2 ? 'chip-gold' : ''}`;
    }
    const lastFbBtn = document.getElementById('btn-last-fb');
    if (lastFbBtn) lastFbBtn.classList.toggle('hidden', !(battle.feedback && !battle.awaitingNext && !battle.finished));

    // Arena box classes (without destroying it!)
    const arena = document.getElementById('arena-box');
    if (arena) {
      arena.classList.toggle('anim-arena-shake', !!battle.arenaShake);
      arena.classList.toggle('arena-dragon', isDragon);
      arena.classList.toggle('arena-frozen', isFrozen);
      arena.classList.toggle('arena-danger', isDanger);
      arena.classList.toggle('hitstop-flash', !!battle.hitstopFlash);
      arena.classList.toggle('parry-flash', !!battle.parryFlash);
    }

    // Sprites & overlays
    const eSpr = document.getElementById('enemy-sprite');
    if (eSpr) {
      eSpr.classList.toggle('anim-hit', !!battle.enemyHit);
      eSpr.classList.toggle('anim-lunge-e', !!battle.enemyLunge);
      eSpr.classList.toggle('phase2-glow', !!battle.phase2Active);
    }
    const pSpr = document.getElementById('player-sprite');
    if (pSpr) {
      pSpr.classList.toggle('anim-hit', !!battle.playerHit);
      pSpr.classList.toggle('anim-lunge-p', !!battle.playerLunge);
    }
    const hex = document.getElementById('enemy-shield-hex');
    if (hex) {
      hex.classList.toggle('hidden', !gym.shield && !battle.shieldCracking);
      hex.classList.toggle('shield-crack', !!battle.shieldCracking);
    }
    const sweat = document.getElementById('enemy-sweat');
    if (sweat) sweat.classList.toggle('hidden', ePct >= 28 || battle.enemyHp <= 0);

    // Numeric HP & Trails
    const eName = document.getElementById('enemy-name');
    if (eName) eName.textContent = gym.name;
    const eHpTxt = document.getElementById('enemy-hp-txt');
    if (eHpTxt) eHpTxt.textContent = `${battle.enemyHp}/${battle.enemyMaxHp}`;
    const eFill = document.getElementById('enemy-hp-fill');
    if (eFill) {
      eFill.style.width = `${ePct}%`;
      eFill.className = `hp-fill ${ePct < 28 ? 'low' : ePct < 58 ? 'mid' : ''}`;
    }
    const eTrail = document.getElementById('enemy-hp-trail');
    if (eTrail) eTrail.style.width = `${Math.max(ePct, battle.prevEnemyPct || ePct)}%`;

    const pHpTxt = document.getElementById('player-hp-txt');
    if (pHpTxt) pHpTxt.textContent = `${battle.playerHp}/${battle.playerMaxHp}`;
    const pFill = document.getElementById('player-hp-fill');
    if (pFill) {
      pFill.style.width = `${pPct}%`;
      pFill.className = `hp-fill ${pPct < 28 ? 'low' : pPct < 58 ? 'mid' : ''}`;
    }
    const pTrail = document.getElementById('player-hp-trail');
    if (pTrail) pTrail.style.width = `${Math.max(pPct, battle.prevPlayerPct || pPct)}%`;

    const atbLbl = document.getElementById('enemy-atb-lbl');
    if (atbLbl) atbLbl.textContent = isFrozen ? '❄' : isDanger ? '!' : 'ATB';
    const atbFill = document.getElementById('enemy-atb-fill');
    if (atbFill) {
      atbFill.style.width = `${battle.enemyAtb.toFixed(1)}%`;
      atbFill.className = `atb-fill ${isFrozen ? 'frozen' : battle.enemyAtb >= 70 ? 'hot' : ''}`;
    }

    // Enemy Status + Intent Pill
    const eStatus = document.getElementById('enemy-status');
    if (eStatus) {
      const chargeOrbs = [0, 1, 2].map((i) => `<span class="charge-orb ${i < battle.bossCharge ? 'lit' : ''}"></span>`).join('');
      const intentCls = battle.bossCharge >= 2 ? 'intent-pill special' : 'intent-pill';
      const intentTxt = battle.bossCharge >= 2 ? '💥 ESP' : (ch && ch.kind === 'trap' ? '⚡ TONO' : '⚔ ATQ');
      eStatus.innerHTML = `${gym.shield ? `<span class="fh-tag shield">🛡</span>` : ''}${battle.phase2Active ? `<span class="fh-tag phase2">F2</span>` : ''}<span class="fh-tag ${intentCls}">${intentTxt}</span><span class="fh-tag"><span class="charge-orbs">${chargeOrbs}</span></span>`;
    }

    // Player Overdrive bar OR clickable ¡DESATAR! button
    const odWrap = document.getElementById('player-od-wrap');
    if (odWrap) {
      if (battle.overdriveReady && !battle.finished) {
        odWrap.innerHTML = `<button type="button" class="od-btn-ready" id="btn-unleash-dragon">🐉 ¡DESATAR DRAGÓN!</button>`;
        const ub = document.getElementById('btn-unleash-dragon');
        if (ub) ub.onclick = unleashDragonOverdrive;
      } else {
        odWrap.innerHTML = `<span class="atb-lbl">${isDragon ? `🐉${battle.dragonTurns}T` : '🐉'}</span><div class="od-track"><div class="od-fill ${isDragon ? 'active' : ''}" style="width:${isDragon ? 100 : battle.overdrive}%"></div></div>`;
      }
    }

    const pStatus = document.getElementById('player-status');
    if (pStatus) {
      pStatus.innerHTML = `<span class="fh-tag">⚡ ${battle.focus}/${battle.maxFocus}</span>${isDragon ? `<span class="fh-tag streak">🐉 ×1.8</span>` : battle.streak >= 2 ? `<span class="fh-tag streak">🔥 ×${(1 + Math.min(0.6, battle.streak * 0.12)).toFixed(1)}</span>` : ''}`;
    }

    // Transient FX overlay (keeps arena untouched)
    const fxOv = document.getElementById('battle-fx-overlay');
    if (fxOv) {
      fxOv.innerHTML = `${renderVfxSvg(battle.vfxType)}${battle.effText ? `<div class="eff-banner ${battle.effKind}">${esc(battle.effText)}</div>` : ''}${battle.popText ? `<div class="dmg-pop ${battle.popKind}">${esc(battle.popText)}</div>` : ''}${battle.coinBurstText ? `<div class="coin-burst">${esc(battle.coinBurstText)}</div>` : ''}`;
    }

    // Clear one-shot animation flags after patching
    battle.enemyHit = false;
    battle.playerHit = false;
    battle.arenaShake = false;
    battle.hitstopFlash = false;
    battle.parryFlash = false;
    battle.playerLunge = false;
    battle.enemyLunge = false;
    battle.shieldCracking = false;

    const promptSlot = document.getElementById('battle-prompt-slot');
    const traySlot = document.getElementById('battle-tray-slot');
    const handSlot = document.getElementById('battle-hand-slot');
    if (!promptSlot || !traySlot || !handSlot) return;

    const itemBeltHtml = `<div class="item-belt" aria-label="Potenciadores de combate">
      ${DATA.CONSUMABLES.map((it) => {
        const qty = state.items[it.id] || 0;
        const armed = it.id === 'chili' && battle.chiliActive;
        return `<button type="button" class="item-chip ${armed ? 'armed' : ''}" data-use-item="${esc(it.id)}" title="${esc(it.name)}: ${esc(it.desc)}" ${qty <= 0 && !armed ? 'disabled' : ''}>
          <span>${it.icon}</span><span>${armed ? 'ON' : `×${qty}`}</span>
        </button>`;
      }).join('')}
    </div>`;

    if (battle.choosingBlessing) {
      promptSlot.innerHTML = '';
      traySlot.innerHTML = '';
      handSlot.innerHTML = `<div class="feedback-card ok" style="text-align:center;padding:14px">
        <h3 style="margin:2px 0 4px;font-family:var(--font-display);font-size:18px;color:#0e3328">✨ Elige una Bendición del Dragón</h3>
        <p style="margin:0 0 8px;font-size:11.5px;color:#3c544a">Oleada ${battle.wave} completada. ¡Prepárate para la siguiente!</p>
        <div class="blessing-grid">
          ${battle.blessingChoices.map((b) => `<button type="button" class="blessing-card" data-pick-blessing="${esc(b.id)}">
            <span class="blessing-ico">${b.icon}</span>
            <span class="blessing-name">${esc(b.name)}</span>
            <span class="blessing-desc">${esc(b.desc)}</span>
          </button>`).join('')}
        </div>
      </div>`;
      handSlot.querySelectorAll('[data-pick-blessing]').forEach((btn) => {
        btn.onclick = () => {
          const bid = btn.dataset.pickBlessing;
          if (bid === 'b_fusion') battle.endlessBlessings.fusionMult += 0.25;
          else if (bid === 'b_slow') battle.endlessBlessings.atbAdd += 3;
          else if (bid === 'b_heal') battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + Math.round(battle.playerMaxHp * 0.4));
          else if (bid === 'b_gold') battle.endlessBlessings.goldMult += 0.5;
          else if (bid === 'b_items') { state.items.chili = (state.items.chili || 0) + 1; state.items.freeze = (state.items.freeze || 0) + 1; }
          else if (bid === 'b_od') battle.endlessBlessings.odMult += 0.5;
          playSfx('fusionReady');
          advanceEndlessWave();
        };
      });
      return;
    }

    if (battle.finished === 'win') {
      const rw = battle.winRewards;
      const drops = battle.drops || [];
      promptSlot.innerHTML = '';
      traySlot.innerHTML = '';
      handSlot.innerHTML = `<div class="feedback-card ok" style="text-align:center;padding:12px">
        <div class="victory-stars">
          ${[1, 2, 3].map((s) => `<span class="v-star ${s <= rw.stars ? 'lit' : ''}" style="animation-delay:${s * 160}ms">★</span>`).join('')}
        </div>
        <h3 style="margin:2px 0;font-family:var(--font-display);font-size:18px;color:#0e3328">¡Victoria sobre ${esc(gym.name)}!</h3>
        <p style="margin:2px 0 6px;font-size:11.5px;color:#3c544a">${rw.firstTime ? `¡Ganaste la <strong>${esc(gym.badge)}</strong>!` : `¡Repaso! (${rw.wins} vict. en ${esc(gym.city)})`}</p>
        <div style="display:flex;justify-content:center;gap:6px;margin-bottom:6px;flex-wrap:wrap">
          <span class="chip chip-gold">+${rw.w} ✦</span>
          <span class="chip chip-jade">+${rw.d} ₫</span>
          <span class="chip">+${rw.e} ◈</span>
        </div>
        ${battle.firstTimeWin && !battle.chestOpened ? `<button type="button" class="chest-btn" id="btn-first-chest">🎁 Abrir Cofre 1.ª Victoria</button>` : ''}
        ${drops.length ? `<div class="drop-list">
          ${drops.map((dr) => `<span class="chip ${dr.isNew ? 'chip-gold' : 'chip-jade'}">${dr.isNew ? `¡NUEVA! ${esc(dr.vi)}` : `+1 copia ${esc(dr.vi)}`}</span>`).join('')}
        </div>` : ''}
        <div style="display:flex;gap:8px;justify-content:center;margin-top:6px">
          <button type="button" class="btn btn-primary btn-sm" id="btn-battle-exit">Volver al Mapa</button>
          <button type="button" class="btn btn-arcade btn-sm" id="btn-battle-packs">Ir a Tienda</button>
        </div>
      </div>`;
      const chestBtn = document.getElementById('btn-first-chest');
      if (chestBtn) {
        chestBtn.onclick = () => {
          battle.chestOpened = true;
          state.dong += 90;
          state.essence += 15;
          state.items.freeze = (state.items.freeze || 0) + 1;
          FX.confetti(52);
          FX.flyCoinsFrom(chestBtn, 7);
          playSfx('coinCascade');
          persist();
          updateHud();
          toast('🎁 Cofre: +90 ₫, +15 ◈ y +1 Hielo 🧊');
          patchBattleUI();
        };
      }
      document.getElementById('btn-battle-exit').onclick = () => { stopBattleTicker(); FX.detachArena(); battleMounted = false; battle = null; render(); };
      document.getElementById('btn-battle-packs').onclick = () => { stopBattleTicker(); battle = null; setTab('packs'); };
      return;
    }

    if (battle.finished === 'lose') {
      const lr = battle.loseRewards || { w: 0, d: 0 };
      const drops = battle.drops || [];
      promptSlot.innerHTML = '';
      traySlot.innerHTML = '';
      handSlot.innerHTML = `<div class="feedback-card bad" style="text-align:center;padding:14px">
        <h3 style="margin:3px 0;font-family:var(--font-display);font-size:19px;color:#96231a">${battle.mode === 'endless' ? `Fin del Torneo · Oleada ${battle.wave}` : `Derrota en ${esc(gym.city)}`}</h3>
        <p style="margin:3px 0 8px;font-size:12px;color:#553532">Fusiona copias, usa potenciadores o prueba el ¡PARRY! cuando el ATB esté en rojo.</p>
        <div style="display:flex;justify-content:center;gap:6px;margin-bottom:8px;flex-wrap:wrap">
          <span class="chip chip-gold">Consuelo: +${lr.w} ✦</span>
          <span class="chip chip-jade">+${lr.d} ₫</span>
        </div>
        ${drops.length ? `<div class="drop-list">${drops.map((dr) => `<span class="chip chip-jade">${dr.isNew ? `¡NUEVA! ${esc(dr.vi)}` : `+1 copia ${esc(dr.vi)}`}</span>`).join('')}</div>` : ''}
        <div style="display:flex;gap:8px;justify-content:center">
          <button type="button" class="btn btn-soft btn-sm" id="btn-battle-exit">Mapa</button>
          <button type="button" class="btn btn-crimson btn-sm" id="btn-battle-retry">Reintentar</button>
        </div>
      </div>`;
      document.getElementById('btn-battle-exit').onclick = () => { stopBattleTicker(); FX.detachArena(); battleMounted = false; battle = null; render(); };
      document.getElementById('btn-battle-retry').onclick = () => startBattle(gym.id, battle.mode);
      return;
    }

    if (battle.awaitingNext && battle.feedback) {
      const fb = battle.feedback;
      promptSlot.innerHTML = '';
      traySlot.innerHTML = '';
      handSlot.innerHTML = `<div class="feedback-card ${fb.ok ? 'ok' : 'bad'}" style="padding:11px">
        <div class="fb-head">
          <span class="fb-title">${esc(fb.title)}</span>
          <span class="chip">T${battle.turn}</span>
        </div>
        <div class="fb-vi">${esc(fb.vi)}</div>
        <div class="fb-detail"><strong>Literal:</strong> ${esc(fb.literal)}</div>
        <div class="fb-detail"><strong>Hablado:</strong> ${esc(fb.spoken)}</div>
        ${fb.phonetic ? `<div class="fb-detail"><strong>Pronunciación:</strong> ${esc(fb.phonetic)}</div>` : ''}
        ${fb.trapOptions ? `<div class="trap-compare-row">
          ${fb.trapOptions.map((op, i) => `<button type="button" class="trap-compare-btn ${i === fb.answerIdx ? 'correct' : ''}" data-cmp-audio="${esc(op.audio)}" data-cmp-txt="${esc(op.vi)}">🔊 ${esc(op.vi)}</button>`).join('')}
        </div>` : ''}
        ${fb.audio ? `<div class="audio-row" style="margin:6px 0 8px">
          <button type="button" class="audio-btn" id="btn-fb-audio">▶ Normal (1.0x)</button>
          <button type="button" class="audio-btn slow" id="btn-fb-slow">🐢 Lento (0.72x)</button>
        </div>` : ''}
        <button type="button" class="btn btn-arcade btn-block" id="btn-next-turn">${fb.ok ? 'Siguiente turno →' : '¡Entendido! →'}</button>
      </div>`;
      const fa = document.getElementById('btn-fb-audio');
      const fs = document.getElementById('btn-fb-slow');
      if (fa && fb.audio) fa.onclick = () => playNeuralAudio(fb.audio, 1.0, fa, fb.vi);
      if (fs && fb.audio) fs.onclick = () => playNeuralAudio(fb.audio, 0.72, fs, fb.vi);
      handSlot.querySelectorAll('[data-cmp-audio]').forEach((b) => {
        b.onclick = () => playNeuralAudio(b.dataset.cmpAudio, 0.88, b, b.dataset.cmpTxt);
      });
      document.getElementById('btn-next-turn').onclick = () => {
        playSfx('cardPick');
        battle.awaitingNext = false;
        battle.turn += 1;
        rollChallenge(false);
        patchBattleUI();
      };
      return;
    }

    // Active Turn Prompt
    let promptLabel = '';
    let promptText = '';
    let promptAudio = '';
    let promptFallback = '';

    if (ch.kind === 'trap') {
      promptLabel = `🎧 Trampa · T${battle.turn}`;
      promptText = ch.trap.prompt;
      promptAudio = ch.answer.audio;
      promptFallback = ch.answer.vi;
    } else if (ch.kind === 'recipe') {
      promptLabel = ch.audioOnly ? `🎧 Escucha (${ch.recipe.cards.length}) · T${battle.turn}` : `✨ Fusiona ${ch.recipe.cards.length} cartas · T${battle.turn}`;
      promptText = ch.audioOnly ? 'Escucha la frase y ármala en orden:' : `¿Cómo se dice: «${ch.recipe.spoken}»?`;
      promptAudio = ch.recipe.audio;
      promptFallback = ch.recipe.vi;
    } else {
      promptLabel = ch.audioOnly ? `🎧 Escucha · T${battle.turn}` : `📜 Traduce · T${battle.turn}`;
      promptText = ch.audioOnly ? 'Escucha y toca la carta correcta (2 toques = atacar):' : `Elige: «${ch.card.spoken}»`;
      promptAudio = ch.card.audio;
      promptFallback = ch.card.vi;
    }

    promptSlot.innerHTML = `<div class="prompt-card">
      <div class="prompt-header">
        <span class="prompt-type-lbl">${promptLabel}</span>
        <div class="prompt-inline-audio">
          <button type="button" class="audio-btn" id="btn-prompt-audio">▶ Oír</button>
          <button type="button" class="audio-btn slow" id="btn-prompt-slow" title="Reproducir lento (0.72x)">🐢</button>
        </div>
      </div>
      <p class="prompt-target ${ch.audioOnly ? 'masked' : ''}">${esc(promptText)}</p>
    </div>`;

    const pa = document.getElementById('btn-prompt-audio');
    const ps = document.getElementById('btn-prompt-slow');
    if (pa) pa.onclick = () => { pauseAtbBrief(2800); playNeuralAudio(promptAudio, 1.0, pa, promptFallback); };
    if (ps) ps.onclick = () => { pauseAtbBrief(2800); playNeuralAudio(promptAudio, 0.72, ps, promptFallback); };

    if (ch.kind === 'trap') {
      traySlot.innerHTML = `<div class="fusion-tray" style="padding:4px 6px">${itemBeltHtml}</div>`;
      handSlot.innerHTML = `<div class="trap-grid">
        ${ch.trap.options.map((opt, i) => `
          <button type="button" class="trap-btn" data-trap-idx="${i}">
            <span class="trap-vi">${esc(opt.vi)}</span>
            <span class="trap-tone">${DATA.TONES[opt.tone].mark} · ${DATA.TONES[opt.tone].name}</span>
          </button>
        `).join('')}
      </div>`;
      traySlot.querySelectorAll('[data-use-item]').forEach((btn) => { btn.onclick = () => useBattleItem(btn.dataset.useItem); });
      handSlot.querySelectorAll('[data-trap-idx]').forEach((btn) => { btn.onclick = () => submitTrapChoice(Number(btn.dataset.trapIdx)); });
      return;
    }

    const slotCount = ch.kind === 'recipe' ? ch.recipe.cards.length : 1;
    const matched = ch.kind === 'recipe' ? findExactRecipe(battle.slots) : null;
    const useHintFocus = gym.hideHints && !battle.hintRevealed;

    traySlot.innerHTML = `<div class="fusion-tray ${matched ? 'fusion-ready' : ''}">
      <div class="tray-head">
        <span>${matched ? `🔥 ¡Fusión: ${esc(matched.vi)} (${matched.powerMult}×)!` : battle.chiliActive ? '🔥 Chile ×2 armado' : ch.kind === 'word' ? 'Toca 2 veces para golpe rápido' : 'Combinación en orden'}</span>
        <span>⚡ ${battle.focus}/${battle.maxFocus}</span>
      </div>
      <div class="tray-slots" style="grid-template-columns:repeat(${slotCount},1fr)">
        ${Array.from({ length: slotCount }).map((_, idx) => {
          const cid = battle.slots[idx];
          if (cid) {
            return `<button type="button" class="tray-slot filled ${matched ? 'recipe-glow' : ''}" data-remove-slot="${idx}">${esc(CARDS_MAP[cid].vi)}</button>`;
          }
          return `<div class="tray-slot">${idx + 1}</div>`;
        }).join('')}
      </div>
      <div class="tray-actions">
        <button type="button" class="btn btn-arcade btn-sm" id="btn-attack" ${battle.slots.length ? '' : 'disabled'}>${matched ? '🔥 ¡Fusión!' : '⚔ Atacar'}</button>
        <button type="button" class="btn btn-soft btn-sm" id="btn-clear-slots">Limpiar</button>
        <button type="button" class="btn btn-soft btn-sm" id="btn-focus-skill" title="${useHintFocus ? 'Revela pistas por 1 ⚡' : 'Foco: elimina 2 cartas falsas y frena ATB 2.5s'}">${useHintFocus ? '💡 1⚡' : '✨ 2⚡'}</button>
      </div>
      ${itemBeltHtml}
    </div>`;

    const isFreshDeal = handSlot.dataset.dealKey !== String(battle.dealKey);
    handSlot.dataset.dealKey = String(battle.dealKey);
    handSlot.innerHTML = `<div class="hand-grid">
      ${battle.hand.map((cid, i) => {
        const card = CARDS_MAP[cid];
        const selectedIdx = battle.slots.indexOf(cid);
        return renderWordCard(card, {
          selectedIdx,
          hideHint: hideHints,
          inBattle: true,
          lanternHighlight: battle.lanternTargetId === cid,
          weakHit: card.type === gym.weakType,
          eliminated: battle.eliminatedIds.includes(cid),
          dealIdx: isFreshDeal ? i : null,
        });
      }).join('')}
    </div>`;

    document.getElementById('btn-attack').onclick = submitBattleAttack;
    document.getElementById('btn-clear-slots').onclick = () => { playSfx('cardRemove'); battle.slots = []; patchBattleUI(); };
    document.getElementById('btn-focus-skill').onclick = () => {
      if (useHintFocus) {
        if (battle.focus < 1) { toast('Necesitas 1 ⚡.'); return; }
        battle.focus -= 1;
        battle.hintRevealed = true;
        playSfx('coin');
        toast('💡 Pistas reveladas para este turno.');
      } else {
        if (battle.focus < 2) { toast('Necesitas 2 ⚡ para Foco.'); return; }
        const needed = ch.kind === 'recipe' ? ch.recipe.cards : [ch.card.id];
        const wrong = battle.hand.filter((id) => !needed.includes(id) && !battle.eliminatedIds.includes(id) && !battle.slots.includes(id));
        if (!wrong.length) { toast('Ya no hay distractores por descartar.'); return; }
        battle.focus -= 2;
        for (let i = 0; i < Math.min(2, wrong.length); i++) {
          const idx = Math.floor(Math.random() * wrong.length);
          battle.eliminatedIds.push(wrong.splice(idx, 1)[0]);
        }
        pauseAtbBrief(2500);
        playSfx('fusionReady');
        toast('✨ Foco: 2 cartas falsas descartadas y rival frenado 2.5 s.');
      }
      patchBattleUI();
    };

    traySlot.querySelectorAll('[data-use-item]').forEach((btn) => { btn.onclick = () => useBattleItem(btn.dataset.useItem); });
    traySlot.querySelectorAll('[data-remove-slot]').forEach((btn) => {
      btn.onclick = () => { battle.slots.splice(Number(btn.dataset.removeSlot), 1); playSfx('cardRemove'); patchBattleUI(); };
    });

    handSlot.querySelectorAll('.hand-grid [data-card-id]').forEach((btn) => {
      btn.onclick = () => {
        if (battle.comboRibbon) return;
        const cid = btn.dataset.cardId;
        const maxLen = ch.kind === 'recipe' ? ch.recipe.cards.length : 1;
        const existingIdx = battle.slots.indexOf(cid);
        if (existingIdx >= 0) {
          if (ch.kind === 'word') {
            submitBattleAttack();
            return;
          }
          battle.slots.splice(existingIdx, 1);
          playSfx('cardRemove');
          patchBattleUI();
        } else if (battle.slots.length < maxLen) {
          flyCardGhost(btn, battle.slots.length);
          battle.slots.push(cid);
          const matchedNow = ch.kind === 'recipe' ? findExactRecipe(battle.slots) : null;
          if (matchedNow) playSfx('fusionReady');
          else playComboSfx('pick', battle.slots.length - 1);
          haptic(10);
          const card = CARDS_MAP[cid];
          if (card) playNeuralAudio(card.audio, 1.0, null, card.vi);
          patchBattleUI();
        } else {
          btn.classList.remove('card-reject-shake');
          void btn.offsetWidth;
          btn.classList.add('card-reject-shake');
          haptic(18);
          toast(`Máximo ${maxLen} carta${maxLen > 1 ? 's' : ''} en este reto.`);
        }
      };
    });
  }

  // ---------------- META MODALS: MISSIONS, ACHIEVEMENTS, MILESTONES & ROULETTE ----------------
  function grantRandomCopies(count) {
    const ownedIds = Object.keys(state.cards);
    const pool = ownedIds.length ? ownedIds : DATA.CARDS.filter((c) => c.starter).map((c) => c.id);
    const drops = [];
    for (let i = 0; i < count; i++) {
      const cid = pool[Math.floor(Math.random() * pool.length)];
      drops.push(grantCardDrop(cid));
    }
    return drops;
  }

  function openMissionsModal(tab = 'quests') {
    ensureDailyState();
    const poolMap = Object.fromEntries((DATA.DAILY_QUEST_POOL || []).map((q) => [q.id, q]));
    const totStars = getTotalGymStars();

    let bodyHtml = '';
    if (tab === 'quests') {
      bodyHtml = `<div class="quest-list">${state.daily.quests.map((q) => {
        const tpl = poolMap[q.id];
        if (!tpl) return '';
        const claimed = state.daily.claimed.includes(q.id);
        const done = q.progress >= tpl.target;
        const pct = Math.min(100, Math.round((q.progress / tpl.target) * 100));
        return `<div class="quest-card ${done && !claimed ? 'ready' : ''}">
          <div class="quest-info">
            <div class="quest-title">${esc(tpl.title)} (${q.progress}/${tpl.target})</div>
            <div class="quest-sub">${esc(tpl.desc)} · +${tpl.rewardDong}₫ +${tpl.rewardEss}◈</div>
            <div class="quest-bar"><div class="quest-bar-fill" style="width:${pct}%"></div></div>
          </div>
          <button type="button" class="btn ${claimed ? 'btn-soft' : done ? 'btn-arcade' : 'btn-soft'} btn-sm" data-claim-quest="${esc(q.id)}" ${done && !claimed ? '' : 'disabled'}>
            ${claimed ? '✓' : done ? 'Reclamar' : `${pct}%`}
          </button>
        </div>`;
      }).join('')}</div>`;
    } else if (tab === 'achievements') {
      bodyHtml = `<div class="quest-list">${(DATA.ACHIEVEMENTS || []).map((a) => {
        const claimed = state.achievements.includes(a.id);
        const done = a.check(state);
        return `<div class="quest-card ${done && !claimed ? 'ready' : ''}">
          <div style="font-size:20px">${a.icon}</div>
          <div class="quest-info">
            <div class="quest-title">${esc(a.name)}</div>
            <div class="quest-sub">${esc(a.desc)} · +${a.rewardDong}₫ +${a.rewardEss}◈</div>
          </div>
          <button type="button" class="btn ${claimed ? 'btn-soft' : done ? 'btn-gold' : 'btn-soft'} btn-sm" data-claim-ach="${esc(a.id)}" ${done && !claimed ? '' : 'disabled'}>
            ${claimed ? '✓' : done ? '¡Cobrar!' : '🔒'}
          </button>
        </div>`;
      }).join('')}</div>`;
    } else {
      bodyHtml = `<div style="font-size:11.5px;color:#3c544a;margin-bottom:6px;text-align:center">Estrellas totales en Dojos: <strong>★ ${totStars}/18</strong></div>
      <div class="quest-list">${(DATA.STAR_MILESTONES || []).map((m) => {
        const claimed = state.starMilestonesClaimed.includes(m.stars);
        const done = totStars >= m.stars;
        return `<div class="quest-card ${done && !claimed ? 'ready' : ''}">
          <div class="quest-info">
            <div class="quest-title">★ ${m.stars} Estrellas</div>
            <div class="quest-sub">${esc(m.label)}</div>
            <div class="quest-bar"><div class="quest-bar-fill" style="width:${Math.min(100, Math.round((totStars / m.stars) * 100))}%"></div></div>
          </div>
          <button type="button" class="btn ${claimed ? 'btn-soft' : done ? 'btn-arcade' : 'btn-soft'} btn-sm" data-claim-ms="${m.stars}" ${done && !claimed ? '' : 'disabled'}>
            ${claimed ? '✓' : done ? 'Abrir' : '🔒'}
          </button>
        </div>`;
      }).join('')}</div>`;
    }

    openModal(`
      <div class="modal-head">
        <div>
          <span class="chip chip-gold">🔥 Racha diaria: ${state.dailyStreak.count || 1}</span>
          <h2 class="modal-vi" style="font-size:20px;margin-top:4px">Progreso &amp; Premios</h2>
        </div>
        <button type="button" class="modal-close" id="btn-close-modal" aria-label="Cerrar">×</button>
      </div>
      <div class="modal-tabs">
        <button type="button" class="modal-tab-btn ${tab === 'quests' ? 'active' : ''}" data-mtab="quests">Misiones</button>
        <button type="button" class="modal-tab-btn ${tab === 'achievements' ? 'active' : ''}" data-mtab="achievements">Logros</button>
        <button type="button" class="modal-tab-btn ${tab === 'milestones' ? 'active' : ''}" data-mtab="milestones">Hitos ★</button>
      </div>
      ${bodyHtml}
    `);

    document.getElementById('btn-close-modal').onclick = () => { closeModal(); if (currentTab === 'battle' && !battle) render(); };
    document.querySelectorAll('[data-mtab]').forEach((b) => { b.onclick = () => openMissionsModal(b.dataset.mtab); });

    document.querySelectorAll('[data-claim-quest]').forEach((b) => {
      b.onclick = () => {
        const qid = b.dataset.claimQuest;
        const tpl = poolMap[qid];
        if (!tpl || state.daily.claimed.includes(qid)) return;
        state.daily.claimed.push(qid);
        state.dong += tpl.rewardDong;
        state.essence += tpl.rewardEss;
        playSfx('coinCascade');
        FX.confetti(34);
        FX.flyCoinsFrom(b, 6);
        persist();
        updateHud();
        toast(`🎉 +${tpl.rewardDong}₫ y +${tpl.rewardEss}◈`);
        openMissionsModal('quests');
      };
    });

    document.querySelectorAll('[data-claim-ach]').forEach((b) => {
      b.onclick = () => {
        const a = DATA.ACHIEVEMENTS.find((x) => x.id === b.dataset.claimAch);
        if (!a || state.achievements.includes(a.id)) return;
        state.achievements.push(a.id);
        state.dong += a.rewardDong;
        state.essence += a.rewardEss;
        playSfx('victoryFanfare');
        FX.confetti(48);
        FX.flyCoinsFrom(b, 6);
        persist();
        updateHud();
        toast(`🏅 ¡Logro «${a.name}» reclamado!`);
        openMissionsModal('achievements');
      };
    });

    document.querySelectorAll('[data-claim-ms]').forEach((b) => {
      b.onclick = () => {
        const target = Number(b.dataset.claimMs);
        const m = DATA.STAR_MILESTONES.find((x) => x.stars === target);
        if (!m || state.starMilestonesClaimed.includes(target)) return;
        state.starMilestonesClaimed.push(target);
        state.dong += m.rewardDong;
        state.essence += m.rewardEss;
        if (m.items) Object.entries(m.items).forEach(([k, v]) => { state.items[k] = (state.items[k] || 0) + v; });
        if (m.copies) grantRandomCopies(m.copies);
        playSfx('victoryFanfare');
        FX.confetti(56);
        FX.flyCoinsFrom(b, 8);
        persist();
        updateHud();
        toast(`🎁 ¡Cofre de ${m.stars}★ abierto! ${m.label}`);
        openMissionsModal('milestones');
      };
    });
  }

  function openRouletteModal() {
    const canFree = state.freeSpinDate !== todayKey();
    const canChest = (state.chestCharge || 0) >= 3;
    const ready = canFree || canChest;
    const rewards = DATA.ROULETTE_REWARDS || [];
    let spinning = false;

    openModal(`
      <div class="modal-head">
        <div>
          <span class="chip chip-gold">${canFree ? 'Giro diario gratis' : `Cofre: ${state.chestCharge || 0}/3 vict.`}</span>
          <h2 class="modal-vi" style="font-size:20px;margin-top:4px">Ruleta de Saigón</h2>
        </div>
        <button type="button" class="modal-close" id="btn-close-modal" aria-label="Cerrar">×</button>
      </div>
      <div class="roulette-wrap">
        <div class="roulette-pointer"></div>
        <div class="roulette-wheel" id="roulette-wheel">
          ${rewards.map((r, i) => `<span class="roulette-label" style="transform:rotate(${i * 60 + 30 - 90}deg) translate(28px, -7px)">${esc(r.label)}</span>`).join('')}
        </div>
      </div>
      <div id="roulette-result" style="text-align:center;font-size:12.5px;font-weight:800;min-height:22px;color:#0e3328;margin-bottom:8px"></div>
      <button type="button" class="btn ${ready ? 'btn-arcade' : 'btn-soft'} btn-block" id="btn-spin-wheel" ${ready ? '' : 'disabled'}>
        ${ready ? '🎡 ¡Girar ahora!' : 'Gana 3 duelos o vuelve mañana'}
      </button>
    `);
    document.getElementById('btn-close-modal').onclick = () => { closeModal(); render(); };
    const spinBtn = document.getElementById('btn-spin-wheel');
    if (spinBtn && ready) {
      spinBtn.onclick = () => {
        if (spinning) return;
        spinning = true;
        spinBtn.disabled = true;
        if (canFree) state.freeSpinDate = todayKey();
        else state.chestCharge = Math.max(0, (state.chestCharge || 0) - 3);
        state.stats.rouletteSpins = (state.stats.rouletteSpins || 0) + 1;
        const winIdx = Math.floor(Math.random() * rewards.length);
        const rw = rewards[winIdx];
        const deg = 360 * 5 + (360 - (winIdx * 60 + 30));
        const wheel = document.getElementById('roulette-wheel');
        if (wheel) wheel.style.transform = `rotate(${deg}deg)`;
        let ticks = 0;
        const ti = setInterval(() => {
          ticks += 1;
          playTick(ticks > 14);
          if (ticks >= 18) clearInterval(ti);
        }, 150);
        setTimeout(() => {
          if (rw.dong) state.dong += rw.dong;
          if (rw.essence) state.essence += rw.essence;
          if (rw.items) Object.entries(rw.items).forEach(([k, v]) => { state.items[k] = (state.items[k] || 0) + v; });
          if (rw.copies) grantRandomCopies(rw.copies);
          persist();
          updateHud();
          playSfx('victoryFanfare');
          FX.confetti(48);
          const resEl = document.getElementById('roulette-result');
          if (resEl) resEl.textContent = `🎉 ¡Premio: ${rw.label}!`;
          spinBtn.textContent = 'Listo';
          toast(`🎡 Ruleta de Saigón: ${rw.label}`);
        }, 3250);
      };
    }
  }

  function renderDeckView(main) {
    const ownedCount = Object.keys(state.cards).length;
    const mergeReadyCount = DATA.CARDS.filter((c) => canMergeCard(c.id)).length;
    const filtered = deckFilter === 'all'
      ? DATA.CARDS
      : deckFilter === 'merge'
        ? DATA.CARDS.filter((c) => canMergeCard(c.id))
        : DATA.CARDS.filter((c) => c.type === deckFilter);

    main.innerHTML = `<div class="view-pad">
      <div class="section-head">
        <div>
          <h2 class="section-title">Mi Mazo</h2>
          <p class="section-sub">${ownedCount}/36 cartas · ⭐ Favorita da +15% daño de tipo y +2₫</p>
        </div>
      </div>

      <div class="filter-strip">
        <button type="button" class="filter-pill ${deckFilter === 'all' ? 'active' : ''}" data-filter="all">Todas (36)</button>
        ${mergeReadyCount > 0 ? `<button type="button" class="filter-pill ${deckFilter === 'merge' ? 'active' : ''}" data-filter="merge" style="border-color:#d89617">★ Fusionables (${mergeReadyCount})</button>` : ''}
        ${Object.values(DATA.TYPES).map((t) => `
          <button type="button" class="filter-pill ${deckFilter === t.id ? 'active' : ''}" data-filter="${t.id}">${t.icon} ${esc(t.name)}</button>
        `).join('')}
      </div>

      <div class="deck-grid">
        ${filtered.map((card) => renderWordCard(card)).join('')}
      </div>
    </div>`;

    main.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.onclick = () => {
        deckFilter = btn.dataset.filter;
        render();
      };
    });

    main.querySelectorAll('[data-card-id]').forEach((btn) => {
      btn.onclick = () => showCardModal(btn.dataset.cardId);
    });
  }

  function renderPhrasesView(main) {
    const ownedCards = DATA.CARDS.filter((c) => state.cards[c.id]);

    main.innerHTML = `<div class="view-pad">
      <div class="section-head">
        <div>
          <h2 class="section-title">Frases &amp; Fusión</h2>
          <p class="section-sub">${state.discoveredRecipes.length}/24 frases descubiertas · Combina palabras en orden</p>
        </div>
      </div>

      <section class="lab-panel">
        <h3 class="lab-title">Laboratorio de Fusión</h3>
        <p class="lab-sub">Selecciona 2, 3 o 4 cartas desbloqueadas en orden para descubrir una frase real:</p>

        <div class="tray-slots">
          ${[0, 1, 2, 3].map((idx) => {
            const cid = labSlots[idx];
            if (cid) {
              return `<button type="button" class="tray-slot filled" data-lab-remove="${idx}">${esc(CARDS_MAP[cid].vi)}</button>`;
            }
            return `<div class="tray-slot">${idx + 1}</div>`;
          }).join('')}
        </div>

        <div style="display:flex;gap:6px;margin-bottom:8px">
          <button type="button" class="btn btn-gold btn-sm" id="btn-lab-fuse" style="flex:1" ${labSlots.length >= 2 ? '' : 'disabled'}>✨ Fusionar</button>
          <button type="button" class="btn btn-soft btn-sm" id="btn-lab-clear">Limpiar</button>
        </div>

        ${labFeedback ? `<div class="lab-result">
          <div style="font-weight:800;font-size:13px;color:${labFeedback.ok ? '#f4d37c' : '#ffb8ae'}">${esc(labFeedback.title)}</div>
          ${labFeedback.recipe ? `
            <div style="font-family:var(--font-display);font-size:17px;font-weight:800;margin:3px 0">${esc(labFeedback.recipe.vi)}</div>
            <div style="font-size:11.5px"><strong>Literal:</strong> ${esc(labFeedback.recipe.literal)}</div>
            <div style="font-size:11.5px"><strong>Hablado:</strong> ${esc(labFeedback.recipe.spoken)}</div>
            <div class="audio-row" style="margin-top:6px">
              <button type="button" class="audio-btn" id="btn-lab-audio">▶ Normal</button>
              <button type="button" class="audio-btn slow" id="btn-lab-slow">🐢 Lento</button>
            </div>
          ` : ''}
        </div>` : ''}

        <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:5px;max-height:142px;overflow-y:auto">
          ${ownedCards.map((c) => {
            const active = labSlots.includes(c.id);
            return `<button type="button" class="chip ${active ? 'chip-gold' : ''}" style="padding:5px 9px;font-size:11.5px" data-lab-add="${esc(c.id)}">${esc(c.vi)}</button>`;
          }).join('')}
        </div>
      </section>

      <div class="recipe-list">
        ${DATA.RECIPES.map((r) => {
          const discovered = state.discoveredRecipes.includes(r.id);
          const canLoad = r.cards.every((cid) => state.cards[cid]);
          return `<article class="recipe-card ${discovered ? 'discovered' : ''}">
            <div class="recipe-top">
              <span class="chip ${discovered ? 'chip-gold' : ''}">${r.cards.length} cartas · ×${r.powerMult} daño</span>
              <span class="chip">Gym ${r.minGym}+</span>
            </div>
            <div class="recipe-vi">${discovered ? esc(r.vi) : '??? (Fusión por descubrir)'}</div>
            <div class="recipe-eq">
              ${r.cards.map((cid, i) => {
                const c = CARDS_MAP[cid];
                const has = !!state.cards[cid];
                return `<span class="eq-pill ${has ? '' : 'missing'}">${has ? esc(c.vi) : `🔒 T${c.tier}`}</span>${i < r.cards.length - 1 ? '<span style="font-size:11px;color:#6e5f4d">+</span>' : ''}`;
              }).join('')}
            </div>
            <div class="fb-detail"><strong>Hablado:</strong> ${esc(r.spoken)}</div>
            ${discovered ? `
              <div class="fb-detail"><strong>Literal:</strong> ${esc(r.literal)}</div>
              <div class="fb-detail"><strong>Pronunciación:</strong> ${esc(r.phonetic)}</div>
              <div class="audio-row" style="margin-top:6px">
                <button type="button" class="audio-btn" data-phrase-audio="${esc(r.audio)}" data-phrase-txt="${esc(r.vi)}">▶ Normal</button>
                <button type="button" class="audio-btn slow" data-phrase-slow="${esc(r.audio)}" data-phrase-txt="${esc(r.vi)}">🐢 Lento</button>
                ${canLoad ? `<button type="button" class="btn btn-soft btn-sm" data-lab-load="${esc(r.id)}" style="padding:4px 8px;font-size:10.5px">⚡ Cargar</button>` : ''}
              </div>
            ` : `<div style="font-size:11px;color:#6e5f4d;margin-top:4px">Combina estas cartas arriba o en combate para desbloquear su audio y recompensa.</div>`}
          </article>`;
        }).join('')}
      </div>
    </div>`;

    main.querySelectorAll('[data-lab-add]').forEach((btn) => {
      btn.onclick = () => {
        const cid = btn.dataset.labAdd;
        const idx = labSlots.indexOf(cid);
        if (idx >= 0) labSlots.splice(idx, 1);
        else if (labSlots.length < 4) {
          labSlots.push(cid);
          playComboSfx('pick', labSlots.length - 1);
          playNeuralAudio(CARDS_MAP[cid].audio, 1.0, null, CARDS_MAP[cid].vi);
        }
        render();
      };
    });

    main.querySelectorAll('[data-lab-remove]').forEach((btn) => {
      btn.onclick = () => { labSlots.splice(Number(btn.dataset.labRemove), 1); render(); };
    });

    main.querySelectorAll('[data-lab-load]').forEach((btn) => {
      btn.onclick = () => {
        const r = RECIPES_MAP[btn.dataset.labLoad];
        if (!r) return;
        labSlots = [...r.cards];
        playSfx('fusionReady');
        render();
      };
    });

    const labClear = document.getElementById('btn-lab-clear');
    if (labClear) labClear.onclick = () => { labSlots = []; labFeedback = null; render(); };

    const labFuse = document.getElementById('btn-lab-fuse');
    if (labFuse) {
      labFuse.onclick = () => {
        const match = findExactRecipe(labSlots);
        if (match) {
          const isNew = !state.discoveredRecipes.includes(match.id);
          if (isNew) {
            state.discoveredRecipes.push(match.id);
            state.wisdom += 40;
            state.dong += 25;
            persist();
            updateHud();
            FX.confetti(44);
            playSfx('victoryFanfare');
            toast(`✨ ¡Frase descubierta: ${match.vi}! (+40 ✦ +25 ₫)`);
          } else {
            playSfx('combo');
          }
          playNeuralAudio(match.audio, 1.0, null, match.vi);
          labFeedback = {
            ok: true,
            title: isNew ? '¡Nueva frase descubierta! (+40 ✦ +25 ₫)' : '¡Fusión perfecta!',
            recipe: match,
          };
        } else {
          playSfx('error');
          labFeedback = {
            ok: false,
            title: 'Ese orden no forma una frase del Grimorio. ¡Mira las pistas abajo!',
            recipe: null,
          };
        }
        render();
      };
    }

    const labAudio = document.getElementById('btn-lab-audio');
    const labSlow = document.getElementById('btn-lab-slow');
    if (labAudio && labFeedback && labFeedback.recipe) labAudio.onclick = () => playNeuralAudio(labFeedback.recipe.audio, 1.0, labAudio, labFeedback.recipe.vi);
    if (labSlow && labFeedback && labFeedback.recipe) labSlow.onclick = () => playNeuralAudio(labFeedback.recipe.audio, 0.72, labSlow, labFeedback.recipe.vi);

    main.querySelectorAll('[data-phrase-audio]').forEach((btn) => { btn.onclick = () => playNeuralAudio(btn.dataset.phraseAudio, 1.0, btn, btn.dataset.phraseTxt); });
    main.querySelectorAll('[data-phrase-slow]').forEach((btn) => { btn.onclick = () => playNeuralAudio(btn.dataset.phraseSlow, 0.72, btn, btn.dataset.phraseTxt); });
  }

  function renderDojoView(main) {
    const rates = computeRates();
    const feverMult = getFeverMult();
    const feverRemain = Math.max(0, feverExpiresAt - Date.now());
    const feverPct = feverCount > 0 ? Math.min(100, (feverRemain / 7000) * 100) : 0;
    const nextIsGolden = ((state.stats.practiceClicks || 0) + 1) % 5 === 0;
    const clickBonusW = Math.round((4 + Math.floor(state.badges.length * 3 + rates.wisdomPerSec * 0.25)) * feverMult * (nextIsGolden ? 3 : 1));
    const clickBonusD = Math.round((3 + Math.floor(state.badges.length * 2 + rates.dongPerSec * 0.2)) * feverMult * (nextIsGolden ? 3 : 1));

    main.innerHTML = `<div class="view-pad">
      <div class="dojo-hero">
        <img src="assets/images/bg_dojo_hub.webp" alt="Dojo de aprendizaje en Vietnam" />
        <div class="dojo-hero-overlay">
          <span class="gym-hero-kicker">Entrenamiento Incremental</span>
          <h2 class="gym-hero-title">Tu Dojo del Loto</h2>
          <div class="dojo-rates">
            <span>+${rates.wisdomPerSec.toFixed(1)} ✦/s</span>
            <span>+${rates.dongPerSec.toFixed(1)} ₫/s</span>
            <span>+${rates.maxHpBonus} HP</span>
            <span>+${rates.atkBonus} ATK</span>
          </div>
        </div>
      </div>

      <div class="dojo-fever-wrap">
        <div class="dojo-fever-head">
          <span>🔥 Fiebre (${feverCount}/10) · ×${feverMult.toFixed(1)}</span>
          <span class="dojo-decay-note" id="dojo-fever-sec">${feverCount > 0 ? `${(feverRemain / 1000).toFixed(1)} s` : 'Listo'}</span>
        </div>
        <div class="dojo-fever-track">
          <div class="dojo-fever-fill" id="dojo-fever-fill" style="width:${feverPct}%"></div>
        </div>
      </div>

      <div class="practice-btn-wrap" id="practice-wrap">
        <button type="button" class="practice-btn btn-arcade" id="btn-practice">
          <div style="text-align:left">
            <span>Practicar Pronunciación${nextIsGolden ? '<span class="dojo-golden-badge">✨ ×3</span>' : ''}</span>
            <span class="practice-sub">Escucha y gana +${clickBonusW} ✦ / +${clickBonusD} ₫</span>
          </div>
          <span style="font-size:24px" aria-hidden="true">${nextIsGolden ? '🌟' : '🔊'}</span>
        </button>
      </div>

      ${dojoQuiz ? `<div class="feedback-card ok" style="margin-bottom:10px;padding:10px">
        <div class="fb-head"><span class="fb-title">🌟 Bono Rápido ×2: ¿Qué significa «${esc(dojoQuiz.card.vi)}»?</span></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px">
          ${dojoQuiz.options.map((op, i) => `<button type="button" class="btn btn-soft btn-sm" data-dojo-quiz="${i}">${esc(op.spoken)}</button>`).join('')}
        </div>
      </div>` : lastPracticeCard ? `<div class="feedback-card ok" style="margin-bottom:12px">
        <div class="fb-head">
          <span class="fb-title">Repaso rápido</span>
          <span class="chip chip-gold">${esc(lastPracticeCard.phonetic)}</span>
        </div>
        <div class="fb-vi">${esc(lastPracticeCard.vi)}</div>
        <div class="fb-detail"><strong>Literal:</strong> ${esc(lastPracticeCard.literal)} · <strong>Hablado:</strong> ${esc(lastPracticeCard.spoken)}</div>
      </div>` : ''}

      <div class="stat-summary">
        <div class="stat-box"><span class="stat-num">${state.stats.battlesWon}</span><span class="stat-lbl">Victorias</span></div>
        <div class="stat-box"><span class="stat-num">${state.stats.parryCount || 0}</span><span class="stat-lbl">Parrys ⚡</span></div>
        <div class="stat-box"><span class="stat-num">${state.stats.practiceClicks}</span><span class="stat-lbl">Prácticas</span></div>
      </div>

      <h3 class="section-title" style="font-size:16px;margin-bottom:8px">Mejoras del Dojo</h3>
      <div class="upgrade-list">
        ${DATA.DOJO_UPGRADES.map((u) => {
          const lvl = state.upgrades[u.id] || 0;
          const cost = getUpgradeCost(u);
          const canBuy = state.dong >= cost;
          return `<article class="upgrade-card" id="upg-card-${esc(u.id)}">
            <div class="upg-ico">${u.icon}</div>
            <div class="upg-info">
              <h4 class="upg-name">${esc(u.name)} <span class="chip">Nv.${lvl}</span></h4>
              <p class="upg-desc">${esc(u.desc)}</p>
              <div class="upg-stat">+${u.wisdomPerSec}✦/s · +${u.dongPerSec}₫/s${u.maxHpBonus ? ` · +${u.maxHpBonus} HP` : ''}${u.atkBonus ? ` · +${u.atkBonus} ATK` : ''}</div>
            </div>
            <button type="button" class="btn ${canBuy ? 'btn-arcade' : 'btn-soft'} btn-sm" data-buy-upg="${esc(u.id)}" ${canBuy ? '' : 'disabled'}>
              ${fmt(cost)} ₫
            </button>
          </article>`;
        }).join('')}
      </div>
    </div>`;

    document.getElementById('btn-practice').onclick = () => {
      const owned = DATA.CARDS.filter((c) => state.cards[c.id]);
      const card = owned[Math.floor(Math.random() * owned.length)];
      lastPracticeCard = card;
      feverCount = Math.min(10, feverCount + 1);
      feverExpiresAt = Date.now() + 7000;
      if (feverTimer) clearTimeout(feverTimer);
      feverTimer = setTimeout(() => {
        feverCount = 0;
        feverExpiresAt = 0;
        if (currentTab === 'dojo') render();
      }, 7000);

      const isGolden = ((state.stats.practiceClicks || 0) + 1) % 5 === 0;
      const newMult = getFeverMult() * (isGolden ? 3 : 1);
      const gainW = Math.round((4 + Math.floor(state.badges.length * 3 + rates.wisdomPerSec * 0.25)) * newMult);
      const gainD = Math.round((3 + Math.floor(state.badges.length * 2 + rates.dongPerSec * 0.2)) * newMult);
      state.wisdom += gainW;
      state.dong += gainD;
      state.stats.practiceClicks += 1;
      recordQuestProgress('practice', 1);

      if (isGolden) {
        const others = DATA.CARDS.filter((c) => c.id !== card.id);
        const wrong = others[Math.floor(Math.random() * others.length)];
        const opts = Math.random() < 0.5 ? [card, wrong] : [wrong, card];
        dojoQuiz = { card, options: opts, bonusD: Math.max(20, gainD) };
        FX.confetti(22);
        FX.flyCoinsFrom(document.getElementById('btn-practice'), 5);
        playSfx('fusionReady');
      } else {
        dojoQuiz = null;
        playComboSfx('pick', Math.min(7, feverCount - 1));
      }
      playNeuralAudio(card.audio, 1.0, null, card.vi);
      haptic(isGolden ? 20 : 8);
      persist();
      render();

      const wrap = document.getElementById('practice-wrap');
      if (wrap) {
        const pop = document.createElement('div');
        pop.className = 'float-coin';
        pop.textContent = `${isGolden ? '🌟 ' : ''}+${gainW}✦ +${gainD}₫`;
        wrap.appendChild(pop);
        setTimeout(() => pop.remove(), 880);
      }
    };

    main.querySelectorAll('[data-dojo-quiz]').forEach((btn) => {
      btn.onclick = () => {
        if (!dojoQuiz) return;
        const chosen = dojoQuiz.options[Number(btn.dataset.dojoQuiz)];
        if (chosen && chosen.id === dojoQuiz.card.id) {
          state.dong += dojoQuiz.bonusD;
          FX.flyCoinsFrom(btn, 5);
          playSfx('coinCascade');
          toast(`🎉 ¡Correcto! Bono extra +${dojoQuiz.bonusD} ₫`);
        } else {
          playSfx('error');
          toast(`Era: «${dojoQuiz.card.spoken}»`);
        }
        dojoQuiz = null;
        persist();
        render();
      };
    });

    main.querySelectorAll('[data-buy-upg]').forEach((btn) => {
      btn.onclick = () => {
        const upg = UPGRADES_MAP[btn.dataset.buyUpg];
        const cost = getUpgradeCost(upg);
        if (state.dong < cost) return;
        state.dong -= cost;
        recordQuestProgress('spend', cost);
        state.upgrades[upg.id] = (state.upgrades[upg.id] || 0) + 1;
        playSfx('coin');
        haptic(12);
        persist();
        toast(`¡${upg.name} subió a Nivel ${state.upgrades[upg.id]}!`);
        render();
        const cardEl = document.getElementById(`upg-card-${upg.id}`);
        if (cardEl) cardEl.classList.add('bump');
      };
    });
  }

  function getUnlockedGymCount() {
    let count = 0;
    for (let i = 0; i < DATA.GYMS.length; i++) {
      if (getGymGateStatus(DATA.GYMS[i], i).unlocked) count += 1;
    }
    return count;
  }

  function openPack(packId) {
    const pack = DATA.PACKS.find((p) => p.id === packId);
    if (!pack || state.dong < pack.cost) return;
    if (pack.minGymUnlocked && getUnlockedGymCount() < pack.minGymUnlocked) {
      toast(`Desbloquea ${pack.minGymUnlocked} Dojos para abrir este sobre.`);
      return;
    }

    state.dong -= pack.cost;
    recordQuestProgress('spend', pack.cost);
    state.essence += pack.essenceBonus;
    state.stats.packsOpened += 1;

    const tierPool = DATA.CARDS.filter((c) => pack.tiers.includes(c.tier));
    const missingPool = tierPool.filter((c) => !state.cards[c.id]);
    const pulled = [];
    const newRate = typeof pack.newRate === 'number' ? pack.newRate : 0.45;

    for (let i = 0; i < 3; i++) {
      let chosen = null;
      if (missingPool.length > 0 && Math.random() < newRate) {
        const idx = Math.floor(Math.random() * missingPool.length);
        chosen = missingPool.splice(idx, 1)[0];
      } else {
        chosen = tierPool[Math.floor(Math.random() * tierPool.length)];
      }
      const isNew = !state.cards[chosen.id];
      if (isNew) {
        state.cards[chosen.id] = 1;
        state.cardStars[chosen.id] = 1;
        state.cardCopies[chosen.id] = 0;
      } else {
        state.cardCopies[chosen.id] = (state.cardCopies[chosen.id] || 0) + 1;
      }
      pulled.push({ card: chosen, isNew, mergeReadyNow: !isNew && canMergeCard(chosen.id) });
    }

    persist();
    updateHud();
    render();

    openModal(`
      <div class="modal-head">
        <div>
          <span class="chip chip-gold">${esc(pack.badge)}</span>
          <h2 class="modal-vi" style="font-size:20px;margin-top:4px">${esc(pack.name)}</h2>
        </div>
        <button type="button" class="modal-close" id="btn-close-modal" aria-label="Cerrar">×</button>
      </div>
      <div class="pack-stage">
        <button type="button" class="pack-rip-btn" id="btn-rip-pack" aria-label="Abrir sobre">
          <img class="pack-rip-img" src="assets/images/pack_booster.webp" alt="Sobre sellado" />
        </button>
        <div style="font-size:12.5px;font-weight:800;color:#134a3a;margin-top:10px">✨ Toca el sobre para romperlo ✨</div>
      </div>
    `);
    document.getElementById('btn-close-modal').onclick = closeModal;

    document.getElementById('btn-rip-pack').onclick = () => {
      playSfx('packRip');
      haptic([20, 25]);
      FX.confetti(30);
      const btn = document.getElementById('btn-rip-pack');
      if (btn) {
        const fl = document.createElement('div');
        fl.className = 'pack-flash';
        btn.appendChild(fl);
      }

      setTimeout(() => {
        const flipped = [false, false, false];
        openModal(`
          <div class="modal-head">
            <div>
              <span class="chip chip-gold">${esc(pack.badge)}</span>
              <h2 class="modal-vi" style="font-size:20px;margin-top:4px">¡Voltea tus 3 cartas!</h2>
            </div>
            <button type="button" class="modal-close" id="btn-close-modal" aria-label="Cerrar">×</button>
          </div>
          <div class="flip-grid">
            ${pulled.map((p, i) => {
              const tierCls = p.card.tier >= 5 ? 'tier-high' : p.card.tier >= 3 ? 'tier-mid' : '';
              return `<button type="button" class="flip-card" data-flip-idx="${i}" aria-label="Revelar carta ${i + 1}">
                <div class="flip-card-inner">
                  <div class="flip-face flip-back">
                    <img src="assets/images/card_back.webp" alt="Dorso de carta" />
                  </div>
                  <div class="flip-face flip-front ${tierCls}">
                    <span class="chip ${p.isNew ? 'chip-gold' : p.mergeReadyNow ? 'chip-jade' : ''}" style="font-size:8.5px">${p.isNew ? '¡NUEVA!' : p.mergeReadyNow ? '⬆ ¡LISTA!' : '+1 copia'}</span>
                    <div style="font-family:var(--font-display);font-size:14px;font-weight:800;color:#0e3328;line-height:1.1">${esc(p.card.vi)}</div>
                    <div style="font-size:9.5px;color:#55483a">${esc(p.card.spoken)}</div>
                    <div style="font-size:8px;color:#6e5f4d">T${p.card.tier} · Ver +</div>
                  </div>
                </div>
              </button>`;
            }).join('')}
          </div>
          <div style="font-size:11px;color:#55483a;text-align:center;margin-bottom:10px">Bono: +${pack.essenceBonus} ◈ · Toca de nuevo una carta para inspeccionarla</div>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn btn-soft btn-sm" id="btn-flip-all" style="flex:1">Voltear todas</button>
            <button type="button" class="btn btn-primary btn-sm" id="btn-pack-done" style="flex:1">Listo</button>
          </div>
        `);

        document.getElementById('btn-close-modal').onclick = closeModal;
        document.getElementById('btn-pack-done').onclick = () => { closeModal(); render(); };

        const revealOne = (idx, speak, inspectIfAlreadyFlipped = false) => {
          const cardEl = document.querySelector(`[data-flip-idx="${idx}"]`);
          const p = pulled[idx];
          if (!flipped[idx]) {
            flipped[idx] = true;
            cardEl?.classList.add('flipped');
            playSfx(p && p.card.tier >= 5 ? 'fusionReady' : 'cardFlip');
            if (cardEl && cardEl.getBoundingClientRect) {
              const r = cardEl.getBoundingClientRect();
              FX.burstGlobal(r.left + r.width / 2, r.top + r.height / 2, p.card.tier >= 5 ? '#ff5d47' : p.card.tier >= 3 ? '#ffcf4d' : '#42e09c', 16);
            }
          } else if (inspectIfAlreadyFlipped && p) {
            showCardModal(p.card.id);
            return;
          }
          if (speak && p) playNeuralAudio(p.card.audio, 1.0, null, p.card.vi);
        };

        document.querySelectorAll('[data-flip-idx]').forEach((el) => {
          el.onclick = () => revealOne(Number(el.dataset.flipIdx), true, true);
        });

        document.getElementById('btn-flip-all').onclick = () => {
          pulled.forEach((_, idx) => { setTimeout(() => revealOne(idx, idx === 0, false), idx * 140); });
        };
      }, 240);
    };
  }

  function renderPacksView(main) {
    const ownedCount = Object.keys(state.cards).length;
    const unlockedGyms = getUnlockedGymCount();
    const spinReady = canSpinRoulette();
    const freeAvail = state.freeSpinDate !== todayKey();
    main.innerHTML = `<div class="view-pad">
      <div class="section-head">
        <div>
          <h2 class="section-title">Tienda &amp; Ajustes</h2>
          <p class="section-sub">Colección: ${ownedCount}/36 cartas · ${state.stats.mergesDone || 0} fusiones ★ · Guardado local</p>
        </div>
      </div>

      <div class="roulette-banner">
        <div>
          <div style="font-family:var(--font-display);font-size:16px;font-weight:800;color:#ffdf6b">🎡 Ruleta de Saigón</div>
          <div style="font-size:11px;color:#fff0d4">${freeAvail ? '¡Giro diario gratis disponible!' : `Cofre de batalla: ${state.chestCharge || 0}/3 victorias`}</div>
        </div>
        <button type="button" class="btn ${spinReady ? 'btn-arcade' : 'btn-soft'} btn-sm" id="btn-open-roulette">${spinReady ? '¡Girar!' : 'Ver'}</button>
      </div>

      <h3 class="section-title" style="font-size:15px;margin:0 0 6px">Sobres de Cartas y Copias</h3>
      <div class="pack-grid">
        ${DATA.PACKS.map((p) => {
          const unlocked = !p.minGymUnlocked || unlockedGyms >= p.minGymUnlocked;
          const canBuy = unlocked && state.dong >= p.cost;
          return `<article class="pack-card" style="${unlocked ? '' : 'opacity:0.65;filter:grayscale(0.35)'}">
            <img class="pack-img" src="assets/images/pack_booster.webp" alt="Sobre de cartas vietnamitas" />
            <div>
              <span class="chip" style="background:${p.color};color:#fff;border:none">${esc(p.badge)}</span>
              <h3 class="pack-title">${esc(p.name)}</h3>
              <p class="pack-sub">${esc(p.subtitle)} · +${p.essenceBonus} ◈</p>
              <button type="button" class="btn ${canBuy ? 'btn-arcade' : 'btn-soft'} btn-sm" data-open-pack="${esc(p.id)}" ${canBuy ? '' : 'disabled'}>
                ${unlocked ? `Abrir (${p.cost} ₫)` : `🔒 Requiere ${p.minGymUnlocked} Dojos`}
              </button>
            </div>
          </article>`;
        }).join('')}
      </div>

      <h3 class="section-title" style="font-size:15px;margin:4px 0 6px">Potenciadores de Combate</h3>
      <div class="shop-grid">
        ${DATA.CONSUMABLES.map((it) => {
          const qty = state.items[it.id] || 0;
          const canBuy = state.dong >= it.cost;
          return `<article class="shop-card">
            <div>
              <div class="shop-head">
                <span style="font-size:20px">${it.icon}</span>
                <span class="chip ${qty > 0 ? 'chip-jade' : ''}">×${qty}</span>
              </div>
              <div class="shop-name" style="margin-top:3px">${esc(it.name)}</div>
              <div class="shop-desc">${esc(it.desc)}</div>
            </div>
            <button type="button" class="btn ${canBuy ? 'btn-arcade' : 'btn-soft'} btn-sm" data-buy-item="${esc(it.id)}" ${canBuy ? '' : 'disabled'}>
              Comprar (${it.cost} ₫)
            </button>
          </article>`;
        }).join('')}
      </div>

      <h3 class="section-title" style="font-size:15px;margin:4px 0 6px">Reliquias Permanentes</h3>
      <div class="shop-grid">
        ${DATA.RELICS.map((r) => {
          const lvl = state.relics[r.id] || 0;
          const maxed = lvl >= r.maxLvl;
          const cost = getRelicCost(r);
          const canBuy = !maxed && state.dong >= cost.dong && state.essence >= cost.essence;
          return `<article class="shop-card">
            <div>
              <div class="shop-head">
                <span style="font-size:20px">${r.icon}</span>
                <span class="chip ${lvl > 0 ? 'chip-gold' : ''}">Nv.${lvl}/${r.maxLvl}</span>
              </div>
              <div class="shop-name" style="margin-top:3px">${esc(r.name)}</div>
              <div class="shop-desc">${esc(r.desc)}</div>
            </div>
            <button type="button" class="btn ${canBuy ? 'btn-gold' : 'btn-soft'} btn-sm" data-buy-relic="${esc(r.id)}" ${canBuy ? '' : 'disabled'}>
              ${maxed ? 'MAX ★' : `${fmt(cost.dong)}₫ + ${cost.essence}◈`}
            </button>
          </article>`;
        }).join('')}
      </div>

      <section class="settings-card">
        <h3 class="settings-title">Ritmo y Dificultad de Combate</h3>
        <div class="diff-grid">
          ${Object.values(DATA.DIFFICULTIES).map((d) => `
            <button type="button" class="diff-btn ${state.difficulty === d.id ? 'active' : ''}" data-diff="${d.id}">${esc(d.name)}</button>
          `).join('')}
        </div>
        <p style="margin:4px 0 8px;font-size:11.5px;color:#55483a">${esc(DATA.DIFFICULTIES[state.difficulty].desc)}</p>
        <div style="display:flex;gap:6px">
          <button type="button" class="btn ${state.fastFlow ? 'btn-arcade' : 'btn-soft'} btn-sm" id="btn-set-fast" style="flex:1">${state.fastFlow ? '⚡ Modo Rápido ON' : '📖 Modo Estudio ON'}</button>
          <button type="button" class="btn ${!state.bgmMuted ? 'btn-primary' : 'btn-soft'} btn-sm" id="btn-set-bgm" style="flex:1">${!state.bgmMuted ? '🎵 Música ON' : '♪ Música OFF'}</button>
        </div>
      </section>

      <section class="settings-card">
        <h3 class="settings-title">Respaldo de Progreso Local</h3>
        <p style="margin:0 0 8px;font-size:11.5px;color:#55483a">Todo tu mazo, estrellas, misiones, reliquias, copias y medallas se guardan en este navegador sin usar cuota externa.</p>
        <div class="save-actions">
          <button type="button" class="btn btn-soft btn-sm" id="btn-export-save">Exportar JSON</button>
          <button type="button" class="btn btn-soft btn-sm" id="btn-import-save">Importar JSON</button>
          <button type="button" class="btn btn-crimson btn-sm" id="btn-reset-save">Reiniciar</button>
        </div>
      </section>
      <div class="version-stamp">VietCards Dojo · Versión 5.1 · Arcade Ilustrado</div>
    </div>`;

    document.getElementById('btn-open-roulette').onclick = openRouletteModal;
    document.getElementById('btn-set-fast').onclick = () => {
      state.fastFlow = !state.fastFlow;
      persist();
      toast(state.fastFlow ? '⚡ Modo Rápido activado.' : '📖 Modo Estudio activado.');
      render();
    };
    document.getElementById('btn-set-bgm').onclick = () => {
      state.bgmMuted = !state.bgmMuted;
      unlockAudioContext();
      persist();
      updateHud();
      render();
    };

    main.querySelectorAll('[data-open-pack]').forEach((btn) => { btn.onclick = () => openPack(btn.dataset.openPack); });

    main.querySelectorAll('[data-buy-item]').forEach((btn) => {
      btn.onclick = () => {
        const it = DATA.CONSUMABLES.find((x) => x.id === btn.dataset.buyItem);
        if (!it || state.dong < it.cost) return;
        state.dong -= it.cost;
        recordQuestProgress('spend', it.cost);
        state.items[it.id] = (state.items[it.id] || 0) + 1;
        playSfx('coin');
        FX.flyCoinsFrom(btn, 3);
        persist();
        toast(`${it.icon} ¡Compraste ${it.name}! (×${state.items[it.id]})`);
        render();
      };
    });

    main.querySelectorAll('[data-buy-relic]').forEach((btn) => {
      btn.onclick = () => {
        const r = DATA.RELICS.find((x) => x.id === btn.dataset.buyRelic);
        if (!r) return;
        const lvl = state.relics[r.id] || 0;
        if (lvl >= r.maxLvl) return;
        const cost = getRelicCost(r);
        if (state.dong < cost.dong || state.essence < cost.essence) return;
        state.dong -= cost.dong;
        recordQuestProgress('spend', cost.dong);
        state.essence -= cost.essence;
        state.relics[r.id] = lvl + 1;
        playSfx('victoryFanfare');
        FX.confetti(30);
        persist();
        toast(`${r.icon} ¡${r.name} mejorada a Nv.${state.relics[r.id]}!`);
        render();
      };
    });

    main.querySelectorAll('[data-diff]').forEach((btn) => {
      btn.onclick = () => {
        state.difficulty = btn.dataset.diff;
        persist();
        toast(`Dificultad cambiada a ${DATA.DIFFICULTIES[state.difficulty].name}`);
        render();
      };
    });

    document.getElementById('btn-export-save').onclick = () => {
      openModal(`
        <div class="modal-head">
          <h2 class="modal-vi" style="font-size:20px">Exportar Partida</h2>
          <button type="button" class="modal-close" id="btn-close-modal">×</button>
        </div>
        <p style="font-size:12px;margin:0">Copia este texto para respaldar tu progreso:</p>
        <textarea class="io-textarea" readonly id="export-area">${esc(JSON.stringify(state))}</textarea>
        <button type="button" class="btn btn-primary btn-block" id="btn-copy-export">Copiar al portapapeles</button>
      `);
      document.getElementById('btn-close-modal').onclick = closeModal;
      document.getElementById('btn-copy-export').onclick = () => {
        const ta = document.getElementById('export-area');
        ta.select();
        navigator.clipboard?.writeText(ta.value).catch(() => {});
        toast('Partida copiada.');
      };
    };

    document.getElementById('btn-import-save').onclick = () => {
      openModal(`
        <div class="modal-head">
          <h2 class="modal-vi" style="font-size:20px">Importar Partida</h2>
          <button type="button" class="modal-close" id="btn-close-modal">×</button>
        </div>
        <p style="font-size:12px;margin:0">Pega aquí tu respaldo JSON:</p>
        <textarea class="io-textarea" id="import-area" placeholder='{"version":3,...}'></textarea>
        <button type="button" class="btn btn-gold btn-block" id="btn-do-import">Cargar Progreso</button>
      `);
      document.getElementById('btn-close-modal').onclick = closeModal;
      document.getElementById('btn-do-import').onclick = () => {
        try {
          const raw = document.getElementById('import-area').value.trim();
          const parsed = JSON.parse(raw);
          if (!parsed || typeof parsed !== 'object' || !parsed.cards) throw new Error('bad');
          localStorage.setItem(SAVE_KEY, JSON.stringify(parsed));
          state = loadSave();
          ensureDailyState();
          closeModal();
          toast('¡Progreso restaurado!');
          render();
        } catch (_e) {
          toast('JSON inválido.');
        }
      };
    };

    document.getElementById('btn-reset-save').onclick = () => {
      openModal(`
        <div class="modal-head">
          <h2 class="modal-vi" style="font-size:20px;color:#96231a">¿Reiniciar Todo?</h2>
          <button type="button" class="modal-close" id="btn-close-modal">×</button>
        </div>
        <p style="font-size:12.5px;margin:0 0 12px">Se borrarán tus medallas, estrellas, misiones, cartas, reliquias y mejoras guardadas en este navegador.</p>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn btn-soft" style="flex:1" id="btn-cancel-reset">Cancelar</button>
          <button type="button" class="btn btn-crimson" style="flex:1" id="btn-confirm-reset">Sí, reiniciar</button>
        </div>
      `);
      document.getElementById('btn-close-modal').onclick = closeModal;
      document.getElementById('btn-cancel-reset').onclick = closeModal;
      document.getElementById('btn-confirm-reset').onclick = () => {
        stopBattleTicker();
        FX.detachArena();
        battleMounted = false;
        state = createDefaultSave();
        ensureDailyState();
        battle = null;
        labSlots = [];
        labFeedback = null;
        dojoQuiz = null;
        persist();
        closeModal();
        toast('Partida reiniciada.');
        render();
      };
    };
  }

  // ---------------- INCREMENTAL & LIVE FEVER DECAY LOOPS ----------------
  let tickCount = 0;
  setInterval(() => {
    const rates = computeRates();
    state.wisdom += rates.wisdomPerSec;
    state.dong += rates.dongPerSec;
    updateHud();
    tickCount += 1;
    if (tickCount % 5 === 0) persist();
    if (currentTab === 'dojo') {
      document.querySelectorAll('[data-buy-upg]').forEach((btn) => {
        const upg = UPGRADES_MAP[btn.dataset.buyUpg];
        const can = state.dong >= getUpgradeCost(upg);
        btn.disabled = !can;
        btn.classList.toggle('btn-arcade', can);
        btn.classList.toggle('btn-soft', !can);
      });
    } else if (currentTab === 'packs') {
      const unlockedGyms = getUnlockedGymCount();
      document.querySelectorAll('[data-open-pack]').forEach((btn) => {
        const p = DATA.PACKS.find((x) => x.id === btn.dataset.openPack);
        if (!p) return;
        const can = (!p.minGymUnlocked || unlockedGyms >= p.minGymUnlocked) && state.dong >= p.cost;
        btn.disabled = !can;
        btn.classList.toggle('btn-arcade', can);
        btn.classList.toggle('btn-soft', !can);
      });
      document.querySelectorAll('[data-buy-item]').forEach((btn) => {
        const it = DATA.CONSUMABLES.find((x) => x.id === btn.dataset.buyItem);
        if (!it) return;
        const can = state.dong >= it.cost;
        btn.disabled = !can;
        btn.classList.toggle('btn-arcade', can);
        btn.classList.toggle('btn-soft', !can);
      });
      document.querySelectorAll('[data-buy-relic]').forEach((btn) => {
        const r = DATA.RELICS.find((x) => x.id === btn.dataset.buyRelic);
        if (!r) return;
        const lvl = state.relics[r.id] || 0;
        const cost = getRelicCost(r);
        const can = lvl < r.maxLvl && state.dong >= cost.dong && state.essence >= cost.essence;
        btn.disabled = !can;
        btn.classList.toggle('btn-gold', can);
        btn.classList.toggle('btn-soft', !can);
      });
    }
  }, 1000);

  // Smooth live Fever decay bar update on Dojo tab
  setInterval(() => {
    if (currentTab !== 'dojo' || feverCount <= 0 || !feverExpiresAt) return;
    const rem = Math.max(0, feverExpiresAt - Date.now());
    const fill = document.getElementById('dojo-fever-fill');
    const sec = document.getElementById('dojo-fever-sec');
    if (fill) fill.style.width = `${Math.min(100, (rem / 7000) * 100).toFixed(1)}%`;
    if (sec) sec.textContent = `${(rem / 1000).toFixed(1)} s`;
  }, 100);

  // ---------------- BOOTSTRAP ----------------
  function syncAppHeight() {
    const h = window.innerHeight || document.documentElement.clientHeight;
    if (h > 0) {
      document.documentElement.style.setProperty('--app-h', `${h}px`);
    }
    if (FX.globalCanvas) FX.resizeCanvas(FX.globalCanvas, FX.globalCtx);
    if (FX.arenaCanvas) FX.resizeCanvas(FX.arenaCanvas, FX.arenaCtx);
  }
  syncAppHeight();
  window.addEventListener('resize', syncAppHeight);
  window.addEventListener('orientationchange', () => {
    setTimeout(syncAppHeight, 120);
    setTimeout(syncAppHeight, 360);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncAppHeight);
  }

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      playSfx('cardPick');
      setTab(btn.dataset.tab);
    });
  });

  const globalSfxBtn = document.getElementById('btn-sfx-toggle');
  if (globalSfxBtn) {
    globalSfxBtn.addEventListener('click', () => {
      state.sfxMuted = !state.sfxMuted;
      persist();
      updateHud();
      toast(state.sfxMuted ? 'Efectos RPG silenciados (la voz sigue activa).' : 'Efectos RPG activados.');
    });
  }

  const globalBgmBtn = document.getElementById('btn-bgm-toggle');
  if (globalBgmBtn) {
    globalBgmBtn.addEventListener('click', () => {
      state.bgmMuted = !state.bgmMuted;
      unlockAudioContext();
      persist();
      updateHud();
      toast(state.bgmMuted ? '♪ Música ambiental silenciada.' : '🎵 Música pentatónica activada.');
    });
  }

  FX.initGlobal();
  ensureDailyState();
  applyOfflineProgress();
  render();

  if ('serviceWorker' in navigator) {
    const hadController = !!navigator.serviceWorker.controller;
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !refreshing) {
        refreshing = true;
        window.location.reload();
      }
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then((reg) => {
          try { reg.update(); } catch (_e) {}
        })
        .catch(() => {});
    });
  }
})();

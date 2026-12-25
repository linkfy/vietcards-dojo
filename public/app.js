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
      version: 2,
      wisdom: 45,
      dong: 120,
      essence: 15,
      cards: owned,
      cardStars,
      cardCopies,
      gymWins: {},
      items: { coffee: 1, freeze: 1, chili: 1, lantern: 1 },
      relics,
      discoveredRecipes: [],
      badges: [],
      upgrades,
      difficulty: 'desafio',
      sfxMuted: false,
      stats: {
        battlesWon: 0,
        battlesLost: 0,
        correctHits: 0,
        mistakes: 0,
        packsOpened: 0,
        practiceClicks: 0,
        mergesDone: 0,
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
      const badges = Array.isArray(parsed.badges) ? parsed.badges : [];
      badges.forEach((gid) => {
        if (!gymWins[gid]) gymWins[gid] = 1;
      });
      return {
        ...base,
        ...parsed,
        version: 2,
        cards,
        cardStars,
        cardCopies,
        gymWins,
        items: parsed.items ? { coffee: 0, freeze: 0, chili: 0, lantern: 0, ...parsed.items } : { coffee: 1, freeze: 1, chili: 1, lantern: 1 },
        relics: { ...base.relics, ...(parsed.relics || {}) },
        upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
        stats: { ...base.stats, ...(parsed.stats || {}) },
        discoveredRecipes: Array.isArray(parsed.discoveredRecipes) ? parsed.discoveredRecipes : [],
        badges,
        difficulty: DATA.DIFFICULTIES[parsed.difficulty] ? parsed.difficulty : 'desafio',
        sfxMuted: !!parsed.sfxMuted,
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

  function unlockAudioContext() {
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
    } catch (_e) {}
  }
  document.addEventListener('pointerdown', unlockAudioContext, { passive: true, once: false });

  function playTone(freq, endFreq, type, startOffset, dur, vol) {
    if (!audioCtx || audioCtx.state !== 'running') return;
    const t = audioCtx.currentTime + startOffset;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    }
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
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
        playTone(180, 60, 'square', 0.02, 0.08, 0.05);
      } else if (kind === 'shield') {
        playTone(900, 520, 'sine', 0, 0.16, 0.11);
        playTone(1240, 880, 'triangle', 0.04, 0.12, 0.06);
      } else if (kind === 'combo') {
        playTone(523.25, 523.25, 'triangle', 0, 0.12, 0.13);
        playTone(659.25, 659.25, 'triangle', 0.07, 0.12, 0.13);
        playTone(783.99, 783.99, 'triangle', 0.14, 0.14, 0.14);
        playTone(1046.5, 1046.5, 'sine', 0.21, 0.3, 0.14);
      } else if (kind === 'victoryFanfare') {
        playTone(523.25, 523.25, 'triangle', 0, 0.14, 0.15);
        playTone(659.25, 659.25, 'triangle', 0.12, 0.14, 0.15);
        playTone(783.99, 783.99, 'triangle', 0.24, 0.16, 0.15);
        playTone(1046.5, 1046.5, 'triangle', 0.38, 0.45, 0.16);
      } else if (kind === 'defeat') {
        playTone(330, 311, 'sawtooth', 0, 0.18, 0.07);
        playTone(261, 220, 'sawtooth', 0.18, 0.26, 0.07);
      } else if (kind === 'error') {
        playTone(170, 95, 'sawtooth', 0, 0.22, 0.09);
      } else if (kind === 'coin') {
        playTone(988, 988, 'sine', 0, 0.08, 0.09);
        playTone(1319, 1319, 'sine', 0.07, 0.18, 0.09);
      } else if (kind === 'packRip') {
        playTone(180, 620, 'sawtooth', 0, 0.16, 0.07);
        playTone(523.25, 1046.5, 'triangle', 0.1, 0.24, 0.12);
      } else if (kind === 'cardFlip') {
        playTone(360, 720, 'triangle', 0, 0.09, 0.1);
        playTone(1046.5, 1046.5, 'sine', 0.06, 0.16, 0.08);
      }
    } catch (_e) {}
  }

  function clearAudioHighlight() {
    if (activeAudioBtn) {
      activeAudioBtn.classList.remove('playing');
      activeAudioBtn = null;
    }
  }

  function playNeuralAudio(src, rate = 1.0, btnEl = null, fallbackText = '') {
    unlockAudioContext();
    clearAudioHighlight();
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
    const audio = new Audio(src);
    audio.preservesPitch = true;
    audio.webkitPreservesPitch = true;
    audio.mozPreservesPitch = true;
    audio.playbackRate = rate;
    currentAudio = audio;

    audio.addEventListener('ended', clearAudioHighlight, { once: true });
    audio.addEventListener('error', () => {
      clearAudioHighlight();
      if (fallbackText && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(fallbackText);
          u.lang = 'vi-VN';
          u.rate = rate;
          window.speechSynthesis.speak(u);
        } catch (_e) {}
      }
    }, { once: true });

    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        clearAudioHighlight();
      });
    }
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

    const extraCls = [
      selectedIdx >= 0 ? 'selected' : '',
      !unlocked && !inBattle ? 'locked' : '',
      isBorrowed ? 'borrowed' : '',
      isLantern ? 'lantern-glow' : '',
      mergeReady ? 'merge-ready' : '',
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

    return `<button type="button" class="v-card ${extraCls}" data-card-id="${esc(card.id)}" ${opts.disabled ? 'disabled' : ''}>
      ${selectedIdx >= 0 ? `<span class="vc-order-badge">${selectedIdx + 1}</span>` : ''}
      ${mergeReady ? `<span class="merge-badge">⬆ FUSIONAR</span>` : ''}
      <div class="vc-strip" style="${stripBg}">
        <span>${type.icon} ${esc(type.name)}</span>
        <span class="vc-stars" title="${unlocked ? `Rango ${star}/5` : `Tier ${card.tier}`}">${isBorrowed ? 'Prestada' : unlocked ? `${starsStr} ${inBattle ? `Nv.${lvl}` : ''}` : `T${card.tier}`}</span>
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
  let feverTimer = null;
  let battle = null; // Active battle state object
  let battleTickId = null;

  function stopBattleTicker() {
    if (battleTickId) {
      clearInterval(battleTickId);
      battleTickId = null;
    }
  }

  function getFeverMult() {
    if (feverCount >= 10) return 3.0;
    if (feverCount >= 6) return 2.0;
    if (feverCount >= 3) return 1.5;
    return 1.0;
  }

  function updateHud() {
    document.getElementById('res-wisdom').textContent = fmt(state.wisdom);
    document.getElementById('res-dong').textContent = fmt(state.dong);
    document.getElementById('res-essence').textContent = fmt(state.essence);
    document.getElementById('hud-rank').textContent = `${getRankName()} · ${state.badges.length}/6 Medallas`;
    const sfxBtn = document.getElementById('btn-sfx-toggle');
    if (sfxBtn) sfxBtn.textContent = state.sfxMuted ? '🔇' : '🔊';
  }

  function setTab(tab) {
    if (tab !== 'battle') stopBattleTicker();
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

    const mergeBtn = document.getElementById('btn-merge-card');
    if (mergeBtn) {
      mergeBtn.onclick = () => {
        if (!canMerge) return;
        const oldPwr = getCardPower(cardId);
        const oldYield = getCardCoinYield(cardId);
        state.cardCopies[cardId] = (state.cardCopies[cardId] || 0) - mc.copiesNeeded;
        state.dong -= mc.dongCost;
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
  function startBattle(gymId) {
    const gym = GYMS_MAP[gymId];
    if (!gym) return;
    const diff = DATA.DIFFICULTIES[state.difficulty] || DATA.DIFFICULTIES.desafio;
    const rates = computeRates();
    const playerMaxHp = Math.round((130 + state.badges.length * 22 + rates.maxHpBonus) * diff.hpMult);

    battle = {
      gymId: gym.id,
      enemyHp: gym.hp,
      enemyMaxHp: gym.hp,
      playerHp: playerMaxHp,
      playerMaxHp,
      focus: 3,
      maxFocus: 5,
      streak: 0,
      turn: 1,
      phase2Active: false,
      slots: [],
      hintRevealed: false,
      challenge: null,
      feedback: null,
      awaitingNext: false,
      hand: [],
      finished: null, // 'win' | 'lose'
      enemyHit: false,
      playerHit: false,
      bossCharge: 0,
      prevEnemyPct: 100,
      prevPlayerPct: 100,
      vfxType: null,
      effText: null,
      effKind: '',
      projDir: null,
      coinBurstText: null,
      arenaShake: false,
      playerLunge: false,
      enemyLunge: false,
      popText: null,
      popKind: '',
      // v4 Live Pressure & Tactics
      enemyAtb: 0,
      overdrive: 0,
      dragonTurns: 0,
      freezeUntil: 0,
      pauseUntil: Date.now() + 1800,
      chiliActive: false,
      lanternTargetId: null,
      bossSpeech: null,
      tauntShownForTurn: false,
      drops: [],
    };

    // Play professor intro voice line inside the click gesture
    playNeuralAudio(gym.introAudio, 1.0, null, '');
    rollChallenge();
    render();
    if (gym.taunts && gym.taunts[0]) showBossSpeech(gym.taunts[0], 2400);
    startBattleTicker();
  }

  function showBossSpeech(text, ms = 2200) {
    if (!battle) return;
    battle.bossSpeech = text;
    const arena = document.querySelector('.arena-box');
    if (arena) {
      arena.querySelector('.boss-speech')?.remove();
      const el = document.createElement('div');
      el.className = 'boss-speech';
      el.textContent = text;
      arena.appendChild(el);
    }
    setTimeout(() => {
      if (battle && battle.bossSpeech === text) {
        battle.bossSpeech = null;
        document.querySelector('.boss-speech')?.remove();
      }
    }, ms);
  }

  function pauseAtbBrief(ms = 2600) {
    if (!battle) return;
    battle.pauseUntil = Math.max(battle.pauseUntil || 0, Date.now() + ms);
  }

  function triggerEnemyTimedAttack() {
    if (!battle || battle.finished || battle.awaitingNext) return;
    const gym = GYMS_MAP[battle.gymId];
    const diff = DATA.DIFFICULTIES[state.difficulty] || DATA.DIFFICULTIES.desafio;
    const phaseMult = battle.phase2Active ? 1.25 : 1.0;
    battle.enemyAtb = 0;
    battle.tauntShownForTurn = false;
    battle.prevPlayerPct = Math.round((battle.playerHp / battle.playerMaxHp) * 100);
    battle.bossCharge = Math.min(3, battle.bossCharge + 1);
    const isSpecial = battle.bossCharge >= 3;
    if (isSpecial) battle.bossCharge = 0;
    const dmg = Math.max(6, Math.round(gym.enemyAtk * diff.enemyAtkMult * phaseMult * (isSpecial ? 1.3 : 0.78)));
    battle.playerHp = Math.max(0, battle.playerHp - dmg);
    battle.streak = 0;
    battle.playerHit = true;
    battle.enemyLunge = true;
    battle.arenaShake = true;
    battle.projDir = 'from-enemy';
    playSfx('error');
    showBossSpeech(isSpecial ? '¡Toma mi golpe especial!' : '¡Muy lento! ¡Mi turno!', 1900);
    triggerFx(`-${dmg}`, 'enemy', 'enemy', isSpecial ? '¡ESPECIAL RIVAL!' : '¡ATAQUE POR TIEMPO!', '');

    if (battle.playerHp <= 0) {
      battle.finished = 'lose';
      stopBattleTicker();
      state.stats.battlesLost += 1;
      const consolationW = Math.round(gym.rewardWisdom * 0.25);
      const consolationD = Math.round(gym.rewardDong * 0.2);
      state.wisdom += consolationW;
      state.dong += consolationD;
      battle.loseRewards = { w: consolationW, d: consolationD };
      playSfx('defeat');
      persist();
      updateHud();
    } else {
      pauseAtbBrief(1400);
    }
    render();
  }

  function startBattleTicker() {
    stopBattleTicker();
    battleTickId = setInterval(() => {
      if (!battle || battle.finished || battle.awaitingNext || currentTab !== 'battle') return;
      const modalOpen = !document.getElementById('modal-root')?.classList.contains('hidden');
      if (modalOpen) return;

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
      const effectiveSec = Math.max(5.5, (gym.atbSec || 13) * bellSlow / phaseSpeed);
      battle.enemyAtb = Math.min(100, battle.enemyAtb + (100 / (effectiveSec * 10)));

      if (fill) {
        fill.style.width = `${battle.enemyAtb.toFixed(1)}%`;
        fill.classList.toggle('hot', battle.enemyAtb >= 70);
      }
      if (arena) {
        arena.classList.toggle('arena-danger', battle.enemyAtb >= 72);
      }

      if (battle.enemyAtb >= 74 && !battle.tauntShownForTurn) {
        battle.tauntShownForTurn = true;
        const t = gym.taunts ? gym.taunts[Math.floor(Math.random() * gym.taunts.length)] : '¡Date prisa!';
        showBossSpeech(t, 2000);
      }

      if (battle.enemyAtb >= 100) {
        triggerEnemyTimedAttack();
      }
    }, 100);
  }

  function buildBattleHand(gym, challenge) {
    const ownedIds = Object.keys(state.cards);
    const handSet = new Set();

    // Always guarantee every card needed for the target answer is in the hand!
    if (challenge && challenge.kind === 'recipe' && challenge.recipe) {
      challenge.recipe.cards.forEach((id) => handSet.add(id));
    } else if (challenge && challenge.kind === 'word' && challenge.card) {
      handSet.add(challenge.card.id);
    }

    // Add gym-themed distractors first, then any other unlocked cards up to 9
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
    // Ensure at least 6 cards even at the very start
    for (const c of DATA.CARDS) {
      if (handSet.size >= 9) break;
      if (state.cards[c.id]) handSet.add(c.id);
    }

    // Shuffle hand order so players actually read & assemble!
    const hand = Array.from(handSet);
    for (let i = hand.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [hand[i], hand[j]] = [hand[j], hand[i]];
    }
    return hand;
  }

  function rollChallenge() {
    const gym = GYMS_MAP[battle.gymId];
    battle.slots = [];
    battle.hintRevealed = false;
    battle.lanternTargetId = null;
    battle.enemyAtb = 0;
    battle.tauntShownForTurn = false;
    pauseAtbBrief(1400);

    const roll = Math.random();
    const eligibleTraps = DATA.TRAPS.filter((t) => t.minGym <= gym.order);

    // 1. Tone Trap challenge
    if (gym.trapRate > 0 && eligibleTraps.length > 0 && roll < gym.trapRate) {
      const trap = eligibleTraps[Math.floor(Math.random() * eligibleTraps.length)];
      const answerIdx = Math.floor(Math.random() * trap.options.length);
      battle.challenge = {
        kind: 'trap',
        trap,
        answerIdx,
        answer: trap.options[answerIdx],
      };
      battle.hand = [];
      return;
    }

    // 2. Sentence Fusion recipe challenge
    const gymRecipes = gym.allowedRecipes
      .map((id) => RECIPES_MAP[id])
      .filter(Boolean);
    const wantsRecipe =
      gymRecipes.length > 0 &&
      (gym.shield || Math.random() < (gym.order === 1 ? 0.55 : 0.78));

    if (wantsRecipe) {
      const recipe = gymRecipes[Math.floor(Math.random() * gymRecipes.length)];
      const audioOnly = Math.random() < gym.audioOnlyRate;
      battle.challenge = {
        kind: 'recipe',
        recipe,
        audioOnly,
      };
      battle.hand = buildBattleHand(gym, battle.challenge);
      return;
    }

    // 3. Single-word challenge
    const candidates = gym.allowedCards.map((id) => CARDS_MAP[id]).filter(Boolean);
    const card = candidates[Math.floor(Math.random() * candidates.length)] || DATA.CARDS[0];
    const audioOnly = Math.random() < gym.audioOnlyRate;
    battle.challenge = {
      kind: 'word',
      card,
      audioOnly,
    };
    battle.hand = buildBattleHand(gym, battle.challenge);
  }

  function triggerFx(popText, popKind, vfxType = null, effText = null, effKind = '', coinBurstText = null) {
    if (!battle) return;
    battle.popText = popText;
    battle.popKind = popKind;
    battle.vfxType = vfxType;
    battle.effText = effText;
    battle.effKind = effKind;
    battle.coinBurstText = coinBurstText;
    setTimeout(() => {
      if (battle && battle.popText === popText) {
        battle.popText = null;
        battle.vfxType = null;
        battle.effText = null;
        battle.projDir = null;
        battle.coinBurstText = null;
        document.querySelectorAll('.dmg-pop, .battle-vfx, .eff-banner, .proj-orb, .vfx-ring, .coin-burst').forEach((el) => el.remove());
      }
    }, 900);
  }

  function triggerPop(text, kind) {
    triggerFx(text, kind, null, null, '');
  }

  function applyEnemyCounter(gym, mult, reasonText, extraFb) {
    const diff = DATA.DIFFICULTIES[state.difficulty] || DATA.DIFFICULTIES.desafio;
    const phaseMult = battle.phase2Active ? 1.25 : 1.0;
    battle.prevPlayerPct = Math.round((battle.playerHp / battle.playerMaxHp) * 100);
    battle.bossCharge = Math.min(3, battle.bossCharge + 1);
    const isSpecial = battle.bossCharge >= 3;
    const specialMult = isSpecial ? 1.4 : 1.0;
    if (isSpecial) battle.bossCharge = 0;

    const dmg = Math.max(8, Math.round(gym.enemyAtk * diff.enemyAtkMult * phaseMult * mult * specialMult));
    battle.playerHp = Math.max(0, battle.playerHp - dmg);
    battle.streak = 0;
    battle.chiliActive = false;
    state.stats.mistakes += 1;
    battle.playerHit = true;
    battle.enemyLunge = true;
    battle.arenaShake = true;
    battle.projDir = 'from-enemy';
    battle.bossSpeech = isSpecial ? '¡Mi golpe especial!' : '¡Error! ¡Contraataco!';
    playSfx('error');
    triggerFx(`-${dmg}`, 'enemy', 'enemy', isSpecial ? '¡ATAQUE ESPECIAL!' : null, '');

    battle.feedback = {
      ok: false,
      title: `${isSpecial ? '💥 Especial · ' : ''}${reasonText} (-${dmg} HP)`,
      ...extraFb,
    };

    if (battle.playerHp <= 0) {
      battle.finished = 'lose';
      stopBattleTicker();
      state.stats.battlesLost += 1;
      const consolationW = Math.round(gym.rewardWisdom * 0.25);
      const consolationD = Math.round(gym.rewardDong * 0.2);
      state.wisdom += consolationW;
      state.dong += consolationD;
      battle.loseRewards = { w: consolationW, d: consolationD };
      playSfx('defeat');
      persist();
      updateHud();
    } else {
      battle.awaitingNext = true;
      persist();
    }
    render();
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
      battle.bossSpeech = '¡Ahora peleo en serio!';
      toast(`¡${gym.name} entra en FASE 2! Sus ataques son más rápidos y fuertes.`);
    }
    if (battle.enemyHp <= 0) {
      battle.finished = 'win';
      stopBattleTicker();
      state.stats.battlesWon += 1;
      state.gymWins[gym.id] = (state.gymWins[gym.id] || 0) + 1;
      const diff = DATA.DIFFICULTIES[state.difficulty] || DATA.DIFFICULTIES.desafio;
      const coinRelicMult = 1 + (state.relics.luckyCoin || 0) * 0.25;
      const firstTime = !state.badges.includes(gym.id);
      const mult = (firstTime ? 1.0 : 0.6) * diff.rewardMult;
      const w = Math.round(gym.rewardWisdom * mult);
      const d = Math.round(gym.rewardDong * mult * coinRelicMult);
      const e = Math.round(gym.rewardEssence * mult);
      state.wisdom += w;
      state.dong += d;
      state.essence += e;
      if (firstTime) state.badges.push(gym.id);

      // Guaranteed Card Copy Drops from this Gym's pool (+ Scholar Seal relic bonus!)
      const dropPool = (gym.dropPool && gym.dropPool.length ? gym.dropPool : gym.allowedCards).filter((id) => CARDS_MAP[id]);
      const dropCount = 2 + (state.relics.scholarSeal || 0);
      const drops = [];
      for (let i = 0; i < dropCount; i++) {
        const picked = dropPool[Math.floor(Math.random() * dropPool.length)];
        drops.push(grantCardDrop(picked));
      }
      battle.drops = drops;
      battle.winRewards = { w, d, e, firstTime, wins: state.gymWins[gym.id] };
      playSfx('victoryFanfare');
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
    });
    if (battle.dragonTurns > 0) bonusMult *= 2.0;
    const total = Math.round(coins * bonusMult);
    if (total > 0) {
      state.dong += total;
      updateHud();
    }
    return total;
  }

  function chargeOverdrive(amount) {
    if (battle.dragonTurns > 0) return false;
    battle.overdrive = Math.min(100, battle.overdrive + amount);
    if (battle.overdrive >= 100) {
      battle.overdrive = 0;
      battle.dragonTurns = 2;
      playSfx('victoryFanfare');
      toast('🐉 ¡MODO DRAGÓN! 2 turnos con ×1.8 daño y ×2 ₫!');
      return true;
    }
    return false;
  }

  function submitBattleAttack() {
    if (!battle || battle.finished || !battle.challenge) return;
    if (battle.slots.length === 0) {
      toast('Elige al menos una carta primero.');
      return;
    }

    const gym = GYMS_MAP[battle.gymId];
    const ch = battle.challenge;
    const rates = computeRates();
    const playedIds = battle.slots;
    const isFast = battle.enemyAtb < 45;
    const fastMult = isFast ? 1.3 : 1.0;
    const dragonMult = battle.dragonTurns > 0 ? 1.8 : 1.0;
    const chiliMult = battle.chiliActive ? 2.0 : 1.0;
    const amuletMult = 1 + (state.relics.dragonAmulet || 0) * 0.2;

    // Auto-discover any exact recipe assembled!
    const assembledRecipe = findExactRecipe(playedIds);
    if (assembledRecipe && !state.discoveredRecipes.includes(assembledRecipe.id)) {
      state.discoveredRecipes.push(assembledRecipe.id);
      state.wisdom += 35;
      toast(`¡Nueva frase descubierta: ${assembledRecipe.vi}! (+35 ✦)`);
    }

    if (ch.kind === 'recipe') {
      const target = ch.recipe;
      const exactMatch = playedIds.join('|') === target.cards.join('|');
      if (exactMatch) {
        let baseSum = 0;
        playedIds.forEach((id) => {
          baseSum += getCardPower(id, true);
        });
        const streakBonus = 1 + Math.min(0.6, battle.streak * 0.12);
        const dmg = Math.round((baseSum * 0.45 + rates.atkBonus) * target.powerMult * streakBonus * amuletMult * fastMult * dragonMult * chiliMult);
        battle.prevEnemyPct = Math.round((battle.enemyHp / battle.enemyMaxHp) * 100);
        battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
        battle.bossCharge = Math.max(0, battle.bossCharge - 1);
        battle.streak += 1;
        battle.focus = Math.min(battle.maxFocus, battle.focus + 1);
        state.stats.correctHits += 1;
        battle.enemyHit = true;
        battle.playerLunge = true;
        battle.arenaShake = true;
        battle.projDir = 'from-player';
        const hitCoins = rewardHitCoins(playedIds, isFast ? 1.35 : 1.0);
        if (battle.dragonTurns > 0) battle.dragonTurns -= 1;
        const enteredDragon = chargeOverdrive(isFast ? 38 : 28);
        battle.chiliActive = false;
        battle.bossSpeech = '¡Ugh! ¡Qué buena frase!';
        playSfx('combo');
        playNeuralAudio(target.audio, 1.0, null, target.vi);
        const banner = enteredDragon ? '¡MODO DRAGÓN!' : chiliMult > 1 ? '¡CHILE ×2!' : gym.shield ? '¡ESCUDO ROTO!' : isFast ? '⚡ ¡VELOZ!' : `¡FUSIÓN ${target.powerMult}×!`;
        triggerFx(`-${dmg}!`, '', 'fusion', banner, 'fusion', hitCoins > 0 ? `+${hitCoins} ₫` : null);

        battle.feedback = {
          ok: true,
          title: `¡FUSIÓN ${target.cards.length}×! (-${dmg} HP)${hitCoins > 0 ? ` · +${hitCoins} ₫` : ''}`,
          vi: target.vi,
          literal: target.literal,
          spoken: target.spoken,
          phonetic: target.phonetic,
          audio: target.audio,
          tones: target.cards.flatMap((id) => CARDS_MAP[id].tones),
        };
        if (!checkVictory(gym)) {
          battle.awaitingNext = true;
          persist();
        }
        render();
      } else {
        const shieldHit = gym.shield && playedIds.length === 1;
        applyEnemyCounter(
          gym,
          shieldHit ? 1.15 : 1.0,
          shieldHit ? '🛡️ Escudo Gramatical: palabra suelta' : 'Combinación incorrecta',
          {
            vi: target.vi,
            literal: target.literal,
            spoken: target.spoken,
            phonetic: target.phonetic,
            audio: target.audio,
            tones: target.cards.flatMap((id) => CARDS_MAP[id].tones),
          }
        );
      }
      return;
    }

    if (ch.kind === 'word') {
      const target = ch.card;
      if (playedIds.length === 1 && playedIds[0] === target.id) {
        const pwr = getCardPower(target.id, true);
        const streakBonus = 1 + Math.min(0.5, battle.streak * 0.1);
        let dmg = Math.round((pwr + rates.atkBonus * 0.6) * streakBonus * fastMult * dragonMult * chiliMult);
        battle.prevEnemyPct = Math.round((battle.enemyHp / battle.enemyMaxHp) * 100);
        const brokeShield = gym.shield && chiliMult > 1;
        if (gym.shield && !brokeShield) {
          dmg = Math.max(8, Math.round(dmg * 0.3));
          playSfx('shield');
        } else {
          playSfx('hit');
        }
        battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
        battle.streak += 1;
        battle.focus = Math.min(battle.maxFocus, battle.focus + 1);
        state.stats.correctHits += 1;
        battle.enemyHit = true;
        battle.playerLunge = true;
        battle.arenaShake = !gym.shield || brokeShield;
        battle.projDir = 'from-player';
        const hitCoins = rewardHitCoins([target.id], isFast ? 1.35 : 1.0);
        if (battle.dragonTurns > 0) battle.dragonTurns -= 1;
        const enteredDragon = chargeOverdrive(isFast ? 28 : 20);
        battle.chiliActive = false;
        battle.bossSpeech = brokeShield ? '¡Mi Escudo…!' : isFast ? '¡Qué rapidez!' : null;
        playNeuralAudio(target.audio, 1.0, null, target.vi);

        const banner = enteredDragon ? '¡MODO DRAGÓN!' : brokeShield ? '¡ESCUDO ROTO!' : gym.shield ? 'ESCUDO ACTIVO' : isFast ? '⚡ ¡VELOZ +30%!' : null;
        triggerFx(gym.shield && !brokeShield ? `🛡️ -${dmg}` : `-${dmg}`, gym.shield && !brokeShield ? 'shield' : '', 'slash', banner, brokeShield || enteredDragon ? 'fusion' : '', hitCoins > 0 ? `+${hitCoins} ₫` : null);

        battle.feedback = {
          ok: true,
          title: `¡Acierto! (-${dmg} HP)${hitCoins > 0 ? ` · +${hitCoins} ₫` : ''}`,
          vi: target.vi,
          literal: target.literal,
          spoken: target.spoken,
          phonetic: target.phonetic,
          audio: target.audio,
          tones: target.tones,
        };
        if (!checkVictory(gym)) {
          battle.awaitingNext = true;
          persist();
        }
        render();
      } else {
        applyEnemyCounter(gym, 0.95, 'Carta equivocada', {
          vi: target.vi,
          literal: target.literal,
          spoken: target.spoken,
          phonetic: target.phonetic,
          audio: target.audio,
          tones: target.tones,
        });
      }
    }
  }

  function submitTrapChoice(idx) {
    if (!battle || battle.finished || !battle.challenge || battle.challenge.kind !== 'trap') return;
    const gym = GYMS_MAP[battle.gymId];
    const ch = battle.challenge;
    const chosen = ch.trap.options[idx];
    const answer = ch.answer;
    if (idx === ch.answerIdx) {
      const isFast = battle.enemyAtb < 45;
      const dragonMult = battle.dragonTurns > 0 ? 1.8 : 1.0;
      const chiliMult = battle.chiliActive ? 2.0 : 1.0;
      const dmg = Math.round((52 + gym.order * 16 + battle.streak * 10) * (isFast ? 1.25 : 1.0) * dragonMult * chiliMult);
      battle.prevEnemyPct = Math.round((battle.enemyHp / battle.enemyMaxHp) * 100);
      battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
      battle.bossCharge = Math.max(0, battle.bossCharge - 1);
      battle.streak += 1;
      battle.focus = Math.min(battle.maxFocus, battle.focus + 1);
      state.stats.correctHits += 1;
      battle.enemyHit = true;
      battle.playerLunge = true;
      battle.arenaShake = true;
      battle.projDir = 'from-player';
      const coinBonus = Math.round((10 + gym.order * 5) * (1 + (state.relics.luckyCoin || 0) * 0.25) * (battle.dragonTurns > 0 ? 2 : 1));
      state.dong += coinBonus;
      updateHud();
      if (battle.dragonTurns > 0) battle.dragonTurns -= 1;
      chargeOverdrive(30);
      battle.chiliActive = false;
      battle.bossSpeech = '¡Buen oído…!';
      playSfx('combo');
      playNeuralAudio(answer.audio, 1.0, null, answer.vi);
      triggerFx(`-${dmg}!`, '', 'fusion', '¡CRÍTICO TONAL!', 'fusion', `+${coinBonus} ₫`);

      battle.feedback = {
        ok: true,
        title: `¡Oído tonal perfecto! (-${dmg} HP · +${coinBonus} ₫)`,
        vi: `${answer.vi} (${DATA.TONES[answer.tone].name})`,
        literal: answer.literal,
        spoken: `Tono ${DATA.TONES[answer.tone].label.toLowerCase()}.`,
        phonetic: `${answer.vi} → ${DATA.TONES[answer.tone].desc}`,
        audio: answer.audio,
        tones: [answer.tone],
      };
      if (!checkVictory(gym)) {
        battle.awaitingNext = true;
        persist();
      }
      render();
    } else {
      applyEnemyCounter(gym, 1.15, `¡Caíste en la trampa! Dijiste «${chosen.vi}»`, {
        vi: `Era: ${answer.vi} (${DATA.TONES[answer.tone].name})`,
        literal: `${answer.literal} (no «${chosen.literal}»)`,
        spoken: DATA.TONES[answer.tone].label,
        phonetic: DATA.TONES[answer.tone].desc,
        audio: answer.audio,
        tones: [answer.tone],
      });
    }
  }

  function useBattleItem(itemId) {
    if (!battle || battle.finished || battle.awaitingNext) return;
    const qty = state.items[itemId] || 0;
    if (qty <= 0) {
      toast('Compra más en la pestaña Tienda.');
      return;
    }
    if (itemId === 'coffee') {
      if (battle.playerHp >= battle.playerMaxHp) { toast('Tu HP ya está al máximo.'); return; }
      state.items.coffee -= 1;
      const heal = Math.round(battle.playerMaxHp * 0.4);
      battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + heal);
      pauseAtbBrief(3000);
      playSfx('coin');
      triggerFx(`+${heal} HP`, 'heal', null, '¡CAFÉ CURATIVO!', 'fusion');
      toast(`☕ +${heal} HP y rival frenado 3 s`);
    } else if (itemId === 'freeze') {
      state.items.freeze -= 1;
      battle.freezeUntil = Date.now() + 10000;
      battle.bossSpeech = '¡Qué frío…!';
      playSfx('shield');
      triggerFx('❄', 'shield', null, '¡RIVAL CONGELADO 10s!', '');
      toast('🧊 Barra de ataque congelada 10 s.');
    } else if (itemId === 'chili') {
      if (battle.chiliActive) { toast('¡Ya tienes el Chile activo!'); return; }
      state.items.chili -= 1;
      battle.chiliActive = true;
      playSfx('fusionReady');
      toast('🔥 Próximo golpe ×2 daño y rompe Escudo.');
    } else if (itemId === 'lantern') {
      state.items.lantern -= 1;
      battle.hintRevealed = true;
      if (battle.challenge.kind === 'recipe') {
        battle.lanternTargetId = battle.challenge.recipe.cards[0];
      } else if (battle.challenge.kind === 'word') {
        battle.lanternTargetId = battle.challenge.card.id;
      }
      playSfx('fusionReady');
      toast('🏮 Pistas reveladas y 1.ª carta señalada.');
    }
    persist();
    render();
  }

  // ---------------- VIEW RENDERERS ----------------
  function render() {
    updateHud();
    const appEl = document.getElementById('app');
    if (appEl) appEl.classList.toggle('in-battle', currentTab === 'battle' && !!battle);
    const main = document.getElementById('main-view');
    if (currentTab === 'battle') {
      if (battle) {
        renderBattleArena(main);
      } else {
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
    // Reset transient hit/lunge/shake flags after render & smoothly animate trailing HP bars
    if (battle) {
      const targetEPct = Math.round((battle.enemyHp / battle.enemyMaxHp) * 100);
      const targetPPct = Math.round((battle.playerHp / battle.playerMaxHp) * 100);
      battle.enemyHit = false;
      battle.playerHit = false;
      battle.arenaShake = false;
      battle.playerLunge = false;
      battle.enemyLunge = false;
      if (battle.prevEnemyPct !== targetEPct || battle.prevPlayerPct !== targetPPct) {
        requestAnimationFrame(() => {
          const et = document.getElementById('enemy-hp-trail');
          const pt = document.getElementById('player-hp-trail');
          if (et) et.style.width = `${targetEPct}%`;
          if (pt) pt.style.width = `${targetPPct}%`;
        });
        battle.prevEnemyPct = targetEPct;
        battle.prevPlayerPct = targetPPct;
      }
    }
  }

  // Coordinates (% of illustrated vertical Vietnam map) from South (Mekong/Saigon) up to Hanoi/Temple
  const MAP_COORDS = {
    lan: { x: 26, y: 24 },   // Hanoi pagoda hills (north-west)
    minh: { x: 40, y: 84 },  // Saigon southern market delta
    mai: { x: 72, y: 67 },   // Hoi An glowing river town
    hung: { x: 76, y: 36 },  // Ha Long emerald bay
    linh: { x: 26, y: 50 },  // Hue crimson imperial citadel
    bao: { x: 66, y: 13 },   // Temple of Literature / Final Master (peak)
  };

  function getDefaultSelectedGymId() {
    if (selectedGymId && GYMS_MAP[selectedGymId]) return selectedGymId;
    for (let i = 0; i < DATA.GYMS.length; i++) {
      const g = DATA.GYMS[i];
      const gate = getGymGateStatus(g, i);
      if (gate.unlocked && !state.badges.includes(g.id)) return g.id;
    }
    return DATA.GYMS[DATA.GYMS.length - 1].id;
  }

  function renderGymMap(main) {
    const ownedCount = Object.keys(state.cards).length;
    selectedGymId = getDefaultSelectedGymId();
    const selIdx = DATA.GYMS.findIndex((g) => g.id === selectedGymId);
    const selGym = DATA.GYMS[selIdx] || DATA.GYMS[0];
    const selCleared = state.badges.includes(selGym.id);
    const selGate = getGymGateStatus(selGym, selIdx);
    const selUnlocked = selGate.unlocked;
    const selWins = state.gymWins[selGym.id] || 0;

    const routeOrder = ['lan', 'minh', 'mai', 'hung', 'linh', 'bao'];
    const pathPts = routeOrder.map((id) => MAP_COORDS[id]);
    const pathD = pathPts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
      .join(' ');

    main.innerHTML = `<div class="map-screen">
      <div class="map-top-badges">
        <div class="map-badge-row" aria-label="Medallas">
          ${DATA.GYMS.map((g) => {
            const earned = state.badges.includes(g.id);
            return `<span class="map-mini-badge ${earned ? 'earned' : ''}" style="${earned ? `background:${g.color}` : ''}" title="${esc(g.badge)}">${earned ? g.badgeIco : '·'}</span>`;
          }).join('')}
        </div>
        <span class="map-stats-pill">${ownedCount}/36 cartas · ${state.discoveredRecipes.length}/24 frases</span>
      </div>

      <div class="region-map" aria-label="Mapa de aventura de Vietnam">
        <img class="region-map-bg" src="assets/images/map_vietnam.webp" alt="Mapa ilustrado de Vietnam" />
        <div class="region-map-vignette"></div>

        <svg class="map-trail-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="${pathD}" fill="none" stroke="rgba(11,44,34,0.55)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="${pathD}" fill="none" stroke="#f4d37c" stroke-width="1.1" stroke-dasharray="2.4 2.2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>

        ${DATA.GYMS.map((g, idx) => {
          const coord = MAP_COORDS[g.id];
          const cleared = state.badges.includes(g.id);
          const gate = getGymGateStatus(g, idx);
          const unlocked = gate.unlocked;
          const isTarget = unlocked && !cleared;
          const isSel = g.id === selectedGymId;
          return `<button type="button" class="map-node ${cleared ? 'cleared' : ''} ${!unlocked ? 'locked' : ''} ${isTarget ? 'active-target' : ''} ${isSel ? 'selected' : ''}" style="left:${coord.x}%;top:${coord.y}%" data-select-gym="${esc(g.id)}" aria-label="${esc(g.name)} en ${esc(g.city)}">
            <div class="map-node-ring">
              <img class="map-node-img" src="${esc(g.portrait)}" alt="${esc(g.name)}" />
              <span class="map-node-star">${cleared ? '✓' : unlocked ? g.order : '🔒'}</span>
            </div>
            <span class="map-node-label">${esc(g.city)}</span>
          </button>`;
        }).join('')}
      </div>

      <section class="boss-drawer" aria-label="Líder seleccionado">
        <img class="boss-drawer-img" src="${esc(selGym.portrait)}" alt="${esc(selGym.name)}" />
        <div class="boss-drawer-info">
          <div class="boss-drawer-head">
            <h2 class="boss-drawer-name">${selGym.order}. ${esc(selGym.name)}</h2>
            <span class="chip ${selCleared ? 'chip-jade' : selUnlocked ? 'chip-gold' : ''}">${selCleared ? `✓ ${selWins} vict.` : selUnlocked ? `HP ${selGym.hp}` : '🔒 Maestría'}</span>
          </div>
          <div class="boss-drawer-sub">${esc(selGym.title)} · ${esc(selGym.city)} · ATB ${selGym.atbSec}s</div>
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
              ${selCleared ? '↻ Repasar (+copias)' : selUnlocked ? '⚔ ¡Desafiar!' : 'Bloqueado'}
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
    if (fightBtn && selUnlocked) {
      fightBtn.onclick = () => startBattle(selGym.id);
    }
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

  function renderBattleArena(main) {
    const gym = GYMS_MAP[battle.gymId];
    const ePct = Math.round((battle.enemyHp / battle.enemyMaxHp) * 100);
    const pPct = Math.round((battle.playerHp / battle.playerMaxHp) * 100);
    const eTrailPct = Math.max(ePct, battle.prevEnemyPct != null ? battle.prevEnemyPct : ePct);
    const pTrailPct = Math.max(pPct, battle.prevPlayerPct != null ? battle.prevPlayerPct : pPct);
    const ch = battle.challenge;
    const hideHints = gym.hideHints && !battle.hintRevealed;
    const isFrozen = Date.now() < (battle.freezeUntil || 0);
    const isDanger = !battle.finished && !battle.awaitingNext && battle.enemyAtb >= 72;
    const isDragon = battle.dragonTurns > 0;

    const eHpCls = ePct < 28 ? 'low' : ePct < 58 ? 'mid' : '';
    const pHpCls = pPct < 28 ? 'low' : pPct < 58 ? 'mid' : '';

    let pinnedPromptHtml = '';
    let pinnedTrayHtml = '';
    let scrollAreaHtml = '';
    let promptAudio = '';
    let promptFallback = '';

    const itemBeltHtml = `<div class="item-belt" aria-label="Potenciadores de combate">
      ${DATA.CONSUMABLES.map((it) => {
        const qty = state.items[it.id] || 0;
        const armed = it.id === 'chili' && battle.chiliActive;
        return `<button type="button" class="item-chip ${armed ? 'armed' : ''}" data-use-item="${esc(it.id)}" title="${esc(it.name)}: ${esc(it.desc)}" ${qty <= 0 && !armed ? 'disabled' : ''}>
          <span>${it.icon}</span><span>${armed ? 'ON' : `×${qty}`}</span>
        </button>`;
      }).join('')}
    </div>`;

    if (battle.finished === 'win') {
      const rw = battle.winRewards;
      const drops = battle.drops || [];
      scrollAreaHtml = `<div class="feedback-card ok" style="text-align:center;padding:14px">
        <div style="font-size:34px">${gym.badgeIco}</div>
        <h3 style="margin:3px 0;font-family:var(--font-display);font-size:19px;color:#0e3328">¡Victoria sobre ${esc(gym.name)}!</h3>
        <p style="margin:3px 0 8px;font-size:12px;color:#3c544a">${rw.firstTime ? `Has ganado la <strong>${esc(gym.badge)}</strong>.` : `¡Repaso completado! (${rw.wins} vict. en ${esc(gym.city)})`}<br>${esc(gym.unlockHint)}</p>
        <div style="display:flex;justify-content:center;gap:6px;margin-bottom:8px;flex-wrap:wrap">
          <span class="chip chip-gold">+${rw.w} ✦</span>
          <span class="chip chip-jade">+${rw.d} ₫</span>
          <span class="chip">+${rw.e} ◈</span>
        </div>
        ${drops.length ? `<div style="font-size:11px;font-weight:800;color:#134a3a">Botín de cartas:</div>
        <div class="drop-list">
          ${drops.map((dr) => `<span class="chip ${dr.isNew ? 'chip-gold' : 'chip-jade'}">${dr.isNew ? `¡NUEVA! ${esc(dr.vi)}` : `+1 copia de ${esc(dr.vi)}`}</span>`).join('')}
        </div>` : ''}
        <div style="display:flex;gap:8px;justify-content:center">
          <button type="button" class="btn btn-primary" id="btn-battle-exit">Volver al Mapa</button>
          <button type="button" class="btn btn-arcade" id="btn-battle-packs">Ir a Tienda</button>
        </div>
      </div>`;
    } else if (battle.finished === 'lose') {
      const lr = battle.loseRewards || { w: 0, d: 0 };
      scrollAreaHtml = `<div class="feedback-card bad" style="text-align:center;padding:16px">
        <h3 style="margin:4px 0;font-family:var(--font-display);font-size:20px;color:#96231a">Derrota en ${esc(gym.city)}</h3>
        <p style="margin:4px 0 10px;font-size:12.5px;color:#553532">Los profesores vietnamitas no perdonan errores ni lentitud. Fusiona copias, equipa potenciadores y vuelve a intentarlo.</p>
        <div style="display:flex;justify-content:center;gap:8px;margin-bottom:12px">
          <span class="chip chip-gold">Consuelo: +${lr.w} ✦</span>
          <span class="chip chip-jade">+${lr.d} ₫</span>
        </div>
        <div style="display:flex;gap:8px;justify-content:center">
          <button type="button" class="btn btn-soft" id="btn-battle-exit">Salir</button>
          <button type="button" class="btn btn-crimson" id="btn-battle-retry">Reintentar</button>
        </div>
      </div>`;
    } else if (battle.awaitingNext && battle.feedback) {
      const fb = battle.feedback;
      scrollAreaHtml = `<div class="feedback-card ${fb.ok ? 'ok' : 'bad'}" style="padding:12px">
        <div class="fb-head">
          <span class="fb-title">${esc(fb.title)}</span>
          <span class="chip">Turno ${battle.turn}</span>
        </div>
        <div class="fb-vi">${esc(fb.vi)}</div>
        <div class="fb-detail"><strong>Literal:</strong> ${esc(fb.literal)}</div>
        <div class="fb-detail"><strong>Hablado:</strong> ${esc(fb.spoken)}</div>
        ${fb.phonetic ? `<div class="fb-detail"><strong>Pronunciación:</strong> ${esc(fb.phonetic)}</div>` : ''}
        ${fb.audio ? `<div class="audio-row" style="margin:8px 0 10px">
          <button type="button" class="audio-btn" id="btn-fb-audio">▶ Normal (1.0x)</button>
          <button type="button" class="audio-btn slow" id="btn-fb-slow">🐢 Lento (0.72x)</button>
        </div>` : ''}
        <button type="button" class="btn btn-arcade btn-block" id="btn-next-turn">Siguiente turno →</button>
      </div>`;
    } else {
      let promptLabel = '';
      let promptText = '';

      if (ch.kind === 'trap') {
        promptLabel = `🎧 Trampa · T${battle.turn}`;
        promptText = ch.trap.prompt;
        promptAudio = ch.answer.audio;
        promptFallback = ch.answer.vi;
      } else if (ch.kind === 'recipe') {
        promptLabel = ch.audioOnly ? `🎧 Escucha (${ch.recipe.cards.length} cartas) · T${battle.turn}` : `✨ Fusiona ${ch.recipe.cards.length} cartas · T${battle.turn}`;
        promptText = ch.audioOnly
          ? 'Escucha la frase neuronal y ármala en orden:'
          : `¿Cómo se dice: «${ch.recipe.spoken}»?`;
        promptAudio = ch.recipe.audio;
        promptFallback = ch.recipe.vi;
      } else {
        promptLabel = ch.audioOnly ? `🎧 Escucha · T${battle.turn}` : `📜 Traduce · T${battle.turn}`;
        promptText = ch.audioOnly
          ? 'Escucha el audio y toca la carta correcta:'
          : `Elige: «${ch.card.spoken}»`;
        promptAudio = ch.card.audio;
        promptFallback = ch.card.vi;
      }

      pinnedPromptHtml = `<div class="prompt-card">
        <div class="prompt-header">
          <span class="prompt-type-lbl">${promptLabel}</span>
          <div class="prompt-inline-audio">
            <button type="button" class="audio-btn" id="btn-prompt-audio">▶ Oír</button>
            <button type="button" class="audio-btn slow" id="btn-prompt-slow" title="Reproducir lento (0.72x)">🐢</button>
          </div>
        </div>
        <p class="prompt-target ${ch.audioOnly ? 'masked' : ''}">${esc(promptText)}</p>
      </div>`;

      if (ch.kind === 'trap') {
        pinnedTrayHtml = `<div class="fusion-tray" style="padding:4px 6px">${itemBeltHtml}</div>`;
        scrollAreaHtml = `<div class="trap-grid">
          ${ch.trap.options.map((opt, i) => `
            <button type="button" class="trap-btn" data-trap-idx="${i}">
              <span class="trap-vi">${esc(opt.vi)}</span>
              <span class="trap-tone">${DATA.TONES[opt.tone].mark} · ${DATA.TONES[opt.tone].name}</span>
            </button>
          `).join('')}
        </div>`;
      } else {
        const slotCount = ch.kind === 'recipe' ? ch.recipe.cards.length : 2;
        const matched = findExactRecipe(battle.slots);
        pinnedTrayHtml = `
          <div class="fusion-tray ${matched ? 'fusion-ready' : ''}">
            <div class="tray-head">
              <span>${matched ? `🔥 ¡Fusión: ${esc(matched.vi)} (${matched.powerMult}×)!` : battle.chiliActive ? '🔥 Chile ×2 armado' : 'Combinación en orden'}</span>
              <span>⚡ ${battle.focus}/${battle.maxFocus}</span>
            </div>
            <div class="tray-slots" style="grid-template-columns:repeat(${slotCount},1fr)">
              ${Array.from({ length: slotCount }).map((_, idx) => {
                const cid = battle.slots[idx];
                if (cid) {
                  const c = CARDS_MAP[cid];
                  return `<button type="button" class="tray-slot filled ${matched ? 'recipe-glow' : ''}" data-remove-slot="${idx}">
                    ${esc(c.vi)}
                  </button>`;
                }
                return `<div class="tray-slot">${idx + 1}</div>`;
              }).join('')}
            </div>
            <div class="tray-actions">
              <button type="button" class="btn btn-arcade btn-sm" id="btn-attack" ${battle.slots.length ? '' : 'disabled'}>${matched ? '🔥 ¡Fusión!' : '⚔ Atacar'}</button>
              <button type="button" class="btn btn-soft btn-sm" id="btn-clear-slots">Limpiar</button>
              <button type="button" class="btn btn-soft btn-sm" id="btn-hint" title="Gasta 1 ⚡ para revelar pistas">💡 1⚡</button>
            </div>
            ${itemBeltHtml}
          </div>
        `;

        scrollAreaHtml = `<div class="hand-grid">
          ${battle.hand.map((cid) => {
            const card = CARDS_MAP[cid];
            const selectedIdx = battle.slots.indexOf(cid);
            return renderWordCard(card, {
              selectedIdx,
              hideHint: hideHints,
              inBattle: true,
              lanternHighlight: battle.lanternTargetId === cid,
            });
          }).join('')}
        </div>`;
      }
    }

    const chargeOrbs = [0, 1, 2].map((i) => `<span class="charge-orb ${i < battle.bossCharge ? 'lit' : ''}"></span>`).join('');
    const arenaCls = [
      battle.arenaShake ? 'anim-arena-shake' : '',
      isDragon ? 'arena-dragon' : '',
      isFrozen ? 'arena-frozen' : '',
      isDanger ? 'arena-danger' : '',
    ].filter(Boolean).join(' ');

    main.innerHTML = `<div class="view-pad battle-pad">
      <div class="battle-pinned">
        <div class="battle-topbar">
          <button type="button" class="btn btn-soft btn-sm" id="btn-leave-battle">← Mapa</button>
          <span class="chip chip-jade">${esc(gym.city)}</span>
          <div style="display:flex;align-items:center;gap:4px">
            <button type="button" class="btn btn-soft btn-sm" id="btn-battle-sfx" style="padding:4px 7px" title="Efectos de sonido">${state.sfxMuted ? '🔇' : '🔊'}</button>
            ${battle.feedback && !battle.awaitingNext && !battle.finished ? `<button type="button" class="btn btn-soft btn-sm" id="btn-last-fb" title="Ver explicación del turno anterior" style="padding:4px 7px">📖</button>` : ''}
            <span class="chip ${battle.streak >= 2 ? 'chip-gold' : ''}">Racha ${battle.streak}</span>
          </div>
        </div>

        <div class="arena-box ${arenaCls}">
          <img class="arena-bg" src="${esc(gym.arena)}" alt="Escenario de batalla en ${esc(gym.city)}" />
          <div class="arena-shade"></div>
          <div class="arena-sparks" aria-hidden="true"><span></span><span></span><span></span><span></span></div>

          <div class="battle-pad-enemy" aria-hidden="true"></div>
          <div class="battle-pad-player" aria-hidden="true"></div>

          <div class="fighter-hud enemy-hud">
            <div class="fh-row">
              <span class="fh-name">${esc(gym.name)}</span>
              <span class="fh-hp-txt">${battle.enemyHp}/${battle.enemyMaxHp}</span>
            </div>
            <div class="hp-track">
              <div class="hp-trail" id="enemy-hp-trail" style="width:${eTrailPct}%"></div>
              <div class="hp-fill ${eHpCls}" style="width:${ePct}%"></div>
            </div>
            <div class="atb-wrap" title="Tiempo para el contraataque del profesor">
              <span class="atb-lbl">${isFrozen ? '❄' : 'ATB'}</span>
              <div class="atb-track">
                <div class="atb-fill ${isFrozen ? 'frozen' : battle.enemyAtb >= 70 ? 'hot' : ''}" id="enemy-atb-fill" style="width:${battle.enemyAtb.toFixed(1)}%"></div>
              </div>
            </div>
            <div class="fh-status">
              ${gym.shield ? `<span class="fh-tag shield">🛡 Escudo</span>` : ''}
              ${battle.phase2Active ? `<span class="fh-tag phase2">🔥 F2</span>` : ''}
              <span class="fh-tag" title="Carga especial del jefe">Carga <span class="charge-orbs">${chargeOrbs}</span></span>
            </div>
          </div>

          <div class="enemy-sprite-wrap ${battle.enemyHit ? 'anim-hit' : ''} ${battle.enemyLunge ? 'anim-lunge-e' : ''} ${battle.phase2Active ? 'phase2-glow' : ''}">
            <img src="${esc(gym.portrait)}" alt="${esc(gym.name)}" />
          </div>

          <div class="player-sprite-wrap ${battle.playerHit ? 'anim-hit' : ''} ${battle.playerLunge ? 'anim-lunge-p' : ''}">
            <img src="assets/images/player_trainer.webp" alt="Tu entrenador" />
          </div>

          <div class="fighter-hud player-hud">
            <div class="fh-row">
              <span class="fh-name">Tú</span>
              <span class="fh-hp-txt">${battle.playerHp}/${battle.playerMaxHp}</span>
            </div>
            <div class="hp-track">
              <div class="hp-trail" id="player-hp-trail" style="width:${pTrailPct}%"></div>
              <div class="hp-fill ${pHpCls}" style="width:${pPct}%"></div>
            </div>
            <div class="atb-wrap" title="Overdrive Dragón: ×1.8 daño y ×2 ₫">
              <span class="atb-lbl">${isDragon ? `🐉${battle.dragonTurns}T` : '🐉'}</span>
              <div class="od-track">
                <div class="od-fill ${isDragon ? 'active' : ''}" style="width:${isDragon ? 100 : battle.overdrive}%"></div>
              </div>
            </div>
            <div class="fh-status">
              <span class="fh-tag">⚡ ${battle.focus}/${battle.maxFocus}</span>
              ${isDragon ? `<span class="fh-tag streak">🐉 ×1.8</span>` : battle.streak >= 2 ? `<span class="fh-tag streak">🔥 ×${(1 + Math.min(0.6, battle.streak * 0.12)).toFixed(1)}</span>` : ''}
            </div>
          </div>

          ${battle.bossSpeech ? `<div class="boss-speech">${esc(battle.bossSpeech)}</div>` : ''}
          ${battle.projDir ? `<div class="proj-orb ${battle.projDir}"></div><div class="vfx-ring ${battle.projDir === 'from-player' ? 'target-enemy' : 'target-player'}"></div>` : ''}
          ${renderVfxSvg(battle.vfxType)}
          ${battle.effText ? `<div class="eff-banner ${battle.effKind}">${esc(battle.effText)}</div>` : ''}
          ${battle.popText ? `<div class="dmg-pop ${battle.popKind}">${esc(battle.popText)}</div>` : ''}
          ${battle.coinBurstText ? `<div class="coin-burst">${esc(battle.coinBurstText)}</div>` : ''}
        </div>

        ${pinnedPromptHtml}
        ${pinnedTrayHtml}
      </div>

      <div class="battle-hand-scroll">
        ${scrollAreaHtml}
      </div>
    </div>`;

    const bsfx = document.getElementById('btn-battle-sfx');
    if (bsfx) {
      bsfx.onclick = () => {
        state.sfxMuted = !state.sfxMuted;
        persist();
        bsfx.textContent = state.sfxMuted ? '🔇' : '🔊';
        toast(state.sfxMuted ? 'Efectos RPG silenciados (la voz sigue activa).' : 'Efectos RPG activados.');
      };
    }

    const pa = document.getElementById('btn-prompt-audio');
    const ps = document.getElementById('btn-prompt-slow');
    const fa = document.getElementById('btn-fb-audio');
    const fs = document.getElementById('btn-fb-slow');
    if (pa) pa.onclick = () => { pauseAtbBrief(2800); playNeuralAudio(promptAudio, 1.0, pa, promptFallback); };
    if (ps) ps.onclick = () => { pauseAtbBrief(2800); playNeuralAudio(promptAudio, 0.72, ps, promptFallback); };
    if (fa && battle.feedback && battle.feedback.audio) {
      fa.onclick = () => playNeuralAudio(battle.feedback.audio, 1.0, fa, battle.feedback.vi);
    }
    if (fs && battle.feedback && battle.feedback.audio) {
      fs.onclick = () => playNeuralAudio(battle.feedback.audio, 0.72, fs, battle.feedback.vi);
    }

    const nextTurnBtn = document.getElementById('btn-next-turn');
    if (nextTurnBtn) {
      nextTurnBtn.onclick = () => {
        playSfx('cardPick');
        battle.awaitingNext = false;
        battle.turn += 1;
        rollChallenge();
        render();
      };
    }

    const lastFbBtn = document.getElementById('btn-last-fb');
    if (lastFbBtn && battle.feedback) {
      lastFbBtn.onclick = () => {
        const fb = battle.feedback;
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
        document.getElementById('btn-close-modal').onclick = closeModal;
        const mfa = document.getElementById('modal-fb-audio');
        const mfs = document.getElementById('modal-fb-slow');
        if (mfa) mfa.onclick = () => playNeuralAudio(fb.audio, 1.0, mfa, fb.vi);
        if (mfs) mfs.onclick = () => playNeuralAudio(fb.audio, 0.72, mfs, fb.vi);
      };
    }

    const leaveBtn = document.getElementById('btn-leave-battle');
    if (leaveBtn) leaveBtn.onclick = () => { stopBattleTicker(); battle = null; render(); };

    const exitBtn = document.getElementById('btn-battle-exit');
    if (exitBtn) exitBtn.onclick = () => { stopBattleTicker(); battle = null; render(); };

    const packsBtn = document.getElementById('btn-battle-packs');
    if (packsBtn) packsBtn.onclick = () => { stopBattleTicker(); battle = null; setTab('packs'); };

    const retryBtn = document.getElementById('btn-battle-retry');
    if (retryBtn) retryBtn.onclick = () => startBattle(gym.id);

    const attackBtn = document.getElementById('btn-attack');
    if (attackBtn) attackBtn.onclick = submitBattleAttack;

    const clearBtn = document.getElementById('btn-clear-slots');
    if (clearBtn) clearBtn.onclick = () => { playSfx('cardRemove'); battle.slots = []; render(); };

    const hintBtn = document.getElementById('btn-hint');
    if (hintBtn) {
      hintBtn.onclick = () => {
        if (battle.hintRevealed) { toast('Las pistas ya están visibles.'); return; }
        if (battle.focus < 1) { toast('Necesitas 1 ⚡ de Concentración.'); return; }
        battle.focus -= 1;
        battle.hintRevealed = true;
        playSfx('coin');
        toast('💡 Pistas reveladas para este turno.');
        render();
      };
    }

    main.querySelectorAll('[data-use-item]').forEach((btn) => {
      btn.onclick = () => useBattleItem(btn.dataset.useItem);
    });

    main.querySelectorAll('[data-trap-idx]').forEach((btn) => {
      btn.onclick = () => submitTrapChoice(Number(btn.dataset.trapIdx));
    });

    main.querySelectorAll('[data-remove-slot]').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.removeSlot);
        battle.slots.splice(idx, 1);
        playSfx('cardRemove');
        render();
      };
    });

    main.querySelectorAll('.hand-grid [data-card-id]').forEach((btn) => {
      btn.onclick = () => {
        const cid = btn.dataset.cardId;
        const maxLen = battle.challenge.kind === 'recipe' ? battle.challenge.recipe.cards.length : 2;
        const existingIdx = battle.slots.indexOf(cid);
        if (existingIdx >= 0) {
          battle.slots.splice(existingIdx, 1);
          playSfx('cardRemove');
        } else if (battle.slots.length < maxLen) {
          battle.slots.push(cid);
          const matchedNow = findExactRecipe(battle.slots);
          if (matchedNow) {
            playSfx('fusionReady');
          } else {
            playSfx('cardPick');
          }
          const card = CARDS_MAP[cid];
          if (card) playNeuralAudio(card.audio, 1.0, null, card.vi);
        } else {
          toast(`Máximo ${maxLen} cartas en este reto.`);
        }
        render();
      };
    });
  }

  function renderDeckView(main) {
    const ownedCount = Object.keys(state.cards).length;
    const filtered = deckFilter === 'all'
      ? DATA.CARDS
      : DATA.CARDS.filter((c) => c.type === deckFilter);

    main.innerHTML = `<div class="view-pad">
      <div class="section-head">
        <div>
          <h2 class="section-title">Mi Mazo</h2>
          <p class="section-sub">${ownedCount}/36 cartas · Toca una carta para oírla, fusionar copias ★ o subir nivel</p>
        </div>
      </div>

      <div class="filter-strip">
        <button type="button" class="filter-pill ${deckFilter === 'all' ? 'active' : ''}" data-filter="all">Todas (36)</button>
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
          playNeuralAudio(CARDS_MAP[cid].audio, 1.0, null, CARDS_MAP[cid].vi);
        }
        render();
      };
    });

    main.querySelectorAll('[data-lab-remove]').forEach((btn) => {
      btn.onclick = () => {
        labSlots.splice(Number(btn.dataset.labRemove), 1);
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
          }
          playSfx('combo');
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
    if (labAudio && labFeedback && labFeedback.recipe) {
      labAudio.onclick = () => playNeuralAudio(labFeedback.recipe.audio, 1.0, labAudio, labFeedback.recipe.vi);
    }
    if (labSlow && labFeedback && labFeedback.recipe) {
      labSlow.onclick = () => playNeuralAudio(labFeedback.recipe.audio, 0.72, labSlow, labFeedback.recipe.vi);
    }

    main.querySelectorAll('[data-phrase-audio]').forEach((btn) => {
      btn.onclick = () => playNeuralAudio(btn.dataset.phraseAudio, 1.0, btn, btn.dataset.phraseTxt);
    });
    main.querySelectorAll('[data-phrase-slow]').forEach((btn) => {
      btn.onclick = () => playNeuralAudio(btn.dataset.phraseSlow, 0.72, btn, btn.dataset.phraseTxt);
    });
  }

  function renderDojoView(main) {
    const rates = computeRates();
    const feverMult = getFeverMult();
    const feverPct = Math.min(100, (feverCount / 10) * 100);
    const clickBonusW = Math.round((4 + Math.floor(state.badges.length * 3 + rates.wisdomPerSec * 0.25)) * feverMult);
    const clickBonusD = Math.round((3 + Math.floor(state.badges.length * 2 + rates.dongPerSec * 0.2)) * feverMult);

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
          <span>🔥 Fiebre de Estudio (${feverCount}/10)</span>
          <span>Multiplicador ×${feverMult.toFixed(1)}</span>
        </div>
        <div class="dojo-fever-track">
          <div class="dojo-fever-fill" style="width:${feverPct}%"></div>
        </div>
      </div>

      <div class="practice-btn-wrap" id="practice-wrap">
        <button type="button" class="practice-btn btn-arcade" id="btn-practice">
          <div style="text-align:left">
            <span>Practicar Pronunciación</span>
            <span class="practice-sub">Escucha y gana +${clickBonusW} ✦ / +${clickBonusD} ₫ ${feverMult > 1 ? `(¡×${feverMult.toFixed(1)}!)` : ''}</span>
          </div>
          <span style="font-size:24px" aria-hidden="true">🔊</span>
        </button>
      </div>

      ${lastPracticeCard ? `<div class="feedback-card ok" style="margin-bottom:12px">
        <div class="fb-head">
          <span class="fb-title">Repaso rápido</span>
          <span class="chip chip-gold">${esc(lastPracticeCard.phonetic)}</span>
        </div>
        <div class="fb-vi">${esc(lastPracticeCard.vi)}</div>
        <div class="fb-detail"><strong>Literal:</strong> ${esc(lastPracticeCard.literal)} · <strong>Hablado:</strong> ${esc(lastPracticeCard.spoken)}</div>
      </div>` : ''}

      <div class="stat-summary">
        <div class="stat-box"><span class="stat-num">${state.stats.battlesWon}</span><span class="stat-lbl">Victorias</span></div>
        <div class="stat-box"><span class="stat-num">${state.stats.correctHits}</span><span class="stat-lbl">Aciertos</span></div>
        <div class="stat-box"><span class="stat-num">${state.stats.practiceClicks}</span><span class="stat-lbl">Prácticas</span></div>
      </div>

      <h3 class="section-title" style="font-size:16px;margin-bottom:8px">Mejoras del Dojo</h3>
      <div class="upgrade-list">
        ${DATA.DOJO_UPGRADES.map((u) => {
          const lvl = state.upgrades[u.id] || 0;
          const cost = getUpgradeCost(u);
          const canBuy = state.dong >= cost;
          return `<article class="upgrade-card">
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
      if (feverTimer) clearTimeout(feverTimer);
      feverTimer = setTimeout(() => {
        feverCount = 0;
        if (currentTab === 'dojo') render();
      }, 7000);

      const newMult = getFeverMult();
      const gainW = Math.round((4 + Math.floor(state.badges.length * 3 + rates.wisdomPerSec * 0.25)) * newMult);
      const gainD = Math.round((3 + Math.floor(state.badges.length * 2 + rates.dongPerSec * 0.2)) * newMult);
      state.wisdom += gainW;
      state.dong += gainD;
      state.stats.practiceClicks += 1;
      playSfx(feverCount === 3 || feverCount === 6 || feverCount === 10 ? 'fusionReady' : 'coin');
      playNeuralAudio(card.audio, 1.0, null, card.vi);
      persist();
      render();

      const wrap = document.getElementById('practice-wrap');
      if (wrap) {
        const pop = document.createElement('div');
        pop.className = 'float-coin';
        pop.textContent = `+${gainW}✦ +${gainD}₫`;
        wrap.appendChild(pop);
        setTimeout(() => pop.remove(), 880);
      }
    };

    main.querySelectorAll('[data-buy-upg]').forEach((btn) => {
      btn.onclick = () => {
        const upg = UPGRADES_MAP[btn.dataset.buyUpg];
        const cost = getUpgradeCost(upg);
        if (state.dong < cost) return;
        state.dong -= cost;
        state.upgrades[upg.id] = (state.upgrades[upg.id] || 0) + 1;
        playSfx('coin');
        persist();
        toast(`¡${upg.name} subió a Nivel ${state.upgrades[upg.id]}!`);
        render();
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

    // Stage 1: Interactive sealed shaking booster pack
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
            ${pulled.map((p, i) => `
              <button type="button" class="flip-card" data-flip-idx="${i}" aria-label="Revelar carta ${i + 1}">
                <div class="flip-card-inner">
                  <div class="flip-face flip-back">
                    <img src="assets/images/card_back.webp" alt="Dorso de carta" />
                  </div>
                  <div class="flip-face flip-front">
                    <span class="chip ${p.isNew ? 'chip-gold' : p.mergeReadyNow ? 'chip-jade' : ''}" style="font-size:8.5px">${p.isNew ? '¡NUEVA!' : p.mergeReadyNow ? '⬆ ¡LISTA!' : '+1 copia'}</span>
                    <div style="font-family:var(--font-display);font-size:14px;font-weight:800;color:#0e3328;line-height:1.1">${esc(p.card.vi)}</div>
                    <div style="font-size:9.5px;color:#55483a">${esc(p.card.spoken)}</div>
                  </div>
                </div>
              </button>
            `).join('')}
          </div>
          <div style="font-size:11px;color:#55483a;text-align:center;margin-bottom:10px">Bono del sobre: +${pack.essenceBonus} ◈ Esencia · Las copias sirven para fusionar ★</div>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn btn-soft btn-sm" id="btn-flip-all" style="flex:1">Voltear todas</button>
            <button type="button" class="btn btn-primary btn-sm" id="btn-pack-done" style="flex:1">Listo</button>
          </div>
        `);

        document.getElementById('btn-close-modal').onclick = closeModal;
        document.getElementById('btn-pack-done').onclick = () => { closeModal(); render(); };

        const revealOne = (idx, speak) => {
          const cardEl = document.querySelector(`[data-flip-idx="${idx}"]`);
          const p = pulled[idx];
          if (!flipped[idx]) {
            flipped[idx] = true;
            cardEl?.classList.add('flipped');
            playSfx('cardFlip');
          }
          if (speak && p) {
            playNeuralAudio(p.card.audio, 1.0, null, p.card.vi);
          }
        };

        document.querySelectorAll('[data-flip-idx]').forEach((el) => {
          el.onclick = () => revealOne(Number(el.dataset.flipIdx), true);
        });

        document.getElementById('btn-flip-all').onclick = () => {
          pulled.forEach((_, idx) => {
            setTimeout(() => revealOne(idx, idx === 0), idx * 140);
          });
        };
      }, 240);
    };
  }

  function renderPacksView(main) {
    const ownedCount = Object.keys(state.cards).length;
    const unlockedGyms = getUnlockedGymCount();
    main.innerHTML = `<div class="view-pad">
      <div class="section-head">
        <div>
          <h2 class="section-title">Tienda &amp; Ajustes</h2>
          <p class="section-sub">Colección: ${ownedCount}/36 cartas · ${state.stats.mergesDone || 0} fusiones ★ · Guardado local</p>
        </div>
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
        <h3 class="settings-title">Dificultad de Combate</h3>
        <div class="diff-grid">
          ${Object.values(DATA.DIFFICULTIES).map((d) => `
            <button type="button" class="diff-btn ${state.difficulty === d.id ? 'active' : ''}" data-diff="${d.id}">${esc(d.name)}</button>
          `).join('')}
        </div>
        <p style="margin:4px 0 0;font-size:11.5px;color:#55483a">${esc(DATA.DIFFICULTIES[state.difficulty].desc)}</p>
      </section>

      <section class="settings-card">
        <h3 class="settings-title">Respaldo de Progreso Local</h3>
        <p style="margin:0 0 8px;font-size:11.5px;color:#55483a">Todo tu mazo, copias, reliquias, medallas y mejoras se guardan automáticamente en este navegador sin usar cuota externa.</p>
        <div class="save-actions">
          <button type="button" class="btn btn-soft btn-sm" id="btn-export-save">Exportar JSON</button>
          <button type="button" class="btn btn-soft btn-sm" id="btn-import-save">Importar JSON</button>
          <button type="button" class="btn btn-crimson btn-sm" id="btn-reset-save">Reiniciar</button>
        </div>
      </section>
      <div class="version-stamp">VietCards Dojo · Versión 4.0 · Combate Vivo</div>
    </div>`;

    main.querySelectorAll('[data-open-pack]').forEach((btn) => {
      btn.onclick = () => openPack(btn.dataset.openPack);
    });

    main.querySelectorAll('[data-buy-item]').forEach((btn) => {
      btn.onclick = () => {
        const it = DATA.CONSUMABLES.find((x) => x.id === btn.dataset.buyItem);
        if (!it || state.dong < it.cost) return;
        state.dong -= it.cost;
        state.items[it.id] = (state.items[it.id] || 0) + 1;
        playSfx('coin');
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
        state.essence -= cost.essence;
        state.relics[r.id] = lvl + 1;
        playSfx('fusionReady');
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
        <textarea class="io-textarea" id="import-area" placeholder='{"version":2,...}'></textarea>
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
        <p style="font-size:12.5px;margin:0 0 12px">Se borrarán tus medallas, cartas desbloqueadas, copias, reliquias y mejoras guardadas en este navegador.</p>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn btn-soft" style="flex:1" id="btn-cancel-reset">Cancelar</button>
          <button type="button" class="btn btn-crimson" style="flex:1" id="btn-confirm-reset">Sí, reiniciar</button>
        </div>
      `);
      document.getElementById('btn-close-modal').onclick = closeModal;
      document.getElementById('btn-cancel-reset').onclick = closeModal;
      document.getElementById('btn-confirm-reset').onclick = () => {
        stopBattleTicker();
        state = createDefaultSave();
        battle = null;
        labSlots = [];
        labFeedback = null;
        persist();
        closeModal();
        toast('Partida reiniciada.');
        render();
      };
    };
  }

  // ---------------- INCREMENTAL TICK LOOP ----------------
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

  // ---------------- BOOTSTRAP ----------------
  function syncAppHeight() {
    const h = window.innerHeight || document.documentElement.clientHeight;
    if (h > 0) {
      document.documentElement.style.setProperty('--app-h', `${h}px`);
    }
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

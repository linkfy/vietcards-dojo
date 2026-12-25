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
    DATA.CARDS.forEach((c) => {
      if (c.starter) owned[c.id] = 1;
    });
    const upgrades = {};
    DATA.DOJO_UPGRADES.forEach((u) => {
      upgrades[u.id] = 0;
    });
    return {
      version: 1,
      wisdom: 45,
      dong: 90,
      essence: 12,
      cards: owned,
      discoveredRecipes: [],
      badges: [],
      upgrades,
      difficulty: 'desafio',
      stats: {
        battlesWon: 0,
        battlesLost: 0,
        correctHits: 0,
        mistakes: 0,
        packsOpened: 0,
        practiceClicks: 0,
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
      return {
        ...base,
        ...parsed,
        cards: { ...base.cards, ...(parsed.cards || {}) },
        upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
        stats: { ...base.stats, ...(parsed.stats || {}) },
        discoveredRecipes: Array.isArray(parsed.discoveredRecipes) ? parsed.discoveredRecipes : [],
        badges: Array.isArray(parsed.badges) ? parsed.badges : [],
        difficulty: DATA.DIFFICULTIES[parsed.difficulty] ? parsed.difficulty : 'desafio',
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

  // Offline incremental earnings calculation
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

  // ---------------- AUDIO ENGINE (iPhone Safari Safe + Neural MP3) ----------------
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

  function playSfx(kind) {
    try {
      if (!audioCtx || audioCtx.state !== 'running') return;
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      if (kind === 'hit') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(90, now + 0.14);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now); osc.stop(now + 0.17);
      } else if (kind === 'combo') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.08);
        osc.frequency.setValueAtTime(783.99, now + 0.16);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.start(now); osc.stop(now + 0.36);
      } else if (kind === 'error') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.linearRampToValueAtTime(110, now + 0.2);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now); osc.stop(now + 0.23);
      } else if (kind === 'coin') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.setValueAtTime(1174, now + 0.07);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now); osc.stop(now + 0.23);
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

  function getCardPower(cardId) {
    const card = CARDS_MAP[cardId];
    const lvl = state.cards[cardId] || 1;
    return Math.round(card.basePower * (1 + (lvl - 1) * 0.22));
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
    const lvl = state.cards[card.id] || 0;
    const type = DATA.TYPES[card.type];
    const selectedIdx = opts.selectedIdx != null ? opts.selectedIdx : -1;
    const hideHint = !!opts.hideHint;
    const extraCls = `${selectedIdx >= 0 ? 'selected' : ''} ${!unlocked ? 'locked' : ''}`;
    const hintText = !unlocked
      ? `Sobre Nivel ${card.tier}`
      : hideHint
        ? '??? (Oculta)'
        : card.spoken;

    return `<button type="button" class="v-card ${extraCls}" data-card-id="${esc(card.id)}" ${opts.disabled ? 'disabled' : ''}>
      ${selectedIdx >= 0 ? `<span class="vc-order-badge">${selectedIdx + 1}</span>` : ''}
      <div class="vc-top">
        <span class="vc-type" style="background:${type.bg};color:${type.color}">${type.icon} ${esc(type.name)}</span>
        <span class="vc-lvl">${unlocked ? `Nv.${lvl}` : `T${card.tier}`}</span>
      </div>
      <div class="vc-vi">${esc(card.vi)}</div>
      <div class="vc-hint ${hideHint ? 'masked' : ''}">${esc(hintText)}</div>
      <div class="vc-bot">
        ${renderToneDots(card.tones)}
        <span class="vc-pwr">${unlocked ? `⚔ ${getCardPower(card.id)}` : '🔒'}</span>
      </div>
    </button>`;
  }

  // ---------------- UI NAVIGATION STATE ----------------
  let currentTab = 'battle';
  let deckFilter = 'all';
  let labSlots = [];
  let labFeedback = null;
  let lastPracticeCard = null;
  let battle = null; // Active battle state object

  function updateHud() {
    document.getElementById('res-wisdom').textContent = fmt(state.wisdom);
    document.getElementById('res-dong').textContent = fmt(state.dong);
    document.getElementById('res-essence').textContent = fmt(state.essence);
    document.getElementById('hud-rank').textContent = `${getRankName()} · ${state.badges.length}/6 Medallas`;
  }

  function setTab(tab) {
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

  function showCardModal(cardId) {
    const card = CARDS_MAP[cardId];
    if (!card) return;
    const unlocked = !!state.cards[cardId];
    const lvl = state.cards[cardId] || 1;
    const type = DATA.TYPES[card.type];
    const upgCost = getCardUpgradeCost(cardId);
    const canUpgrade = unlocked && lvl < 10 && state.wisdom >= upgCost.wisdom && state.essence >= upgCost.essence;
    const linkedRecipes = DATA.RECIPES.filter((r) => r.cards.includes(cardId)).slice(0, 4);

    openModal(`
      <div class="modal-head">
        <div>
          <span class="vc-type" style="background:${type.bg};color:${type.color}">${type.icon} ${esc(type.name)} · Tier ${card.tier}</span>
          <h2 class="modal-vi" style="margin-top:4px">${esc(card.vi)}</h2>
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
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:12px;padding-top:10px;border-top:1px solid #d8c6a2">
          <div>
            <div style="font-size:12px;font-weight:800">Nivel ${lvl}/10 · Poder ⚔ ${getCardPower(cardId)}</div>
            <div style="font-size:11px;color:#6e5f4d">${lvl >= 10 ? '¡Nivel máximo!' : `Mejorar: ${upgCost.wisdom} ✦ + ${upgCost.essence} ◈`}</div>
          </div>
          <button type="button" class="btn btn-gold btn-sm" id="btn-upgrade-card" ${canUpgrade ? '' : 'disabled'}>
            ${lvl >= 10 ? 'Máx.' : 'Subir Nivel'}
          </button>
        </div>
      ` : `<div class="chip chip-danger" style="margin-top:8px">🔒 Desbloquéala en Sobres de Nivel ${card.tier}</div>`}
    `);

    document.getElementById('btn-close-modal').onclick = closeModal;
    document.getElementById('modal-audio-normal').onclick = (e) => playNeuralAudio(card.audio, 1.0, e.currentTarget, card.vi);
    document.getElementById('modal-audio-slow').onclick = (e) => playNeuralAudio(card.audio, 0.72, e.currentTarget, card.vi);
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
      popText: null,
      popKind: '',
    };

    // Play professor intro voice line inside the click gesture
    playNeuralAudio(gym.introAudio, 1.0, null, '');
    rollChallenge();
    render();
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

  function triggerPop(text, kind) {
    if (!battle) return;
    battle.popText = text;
    battle.popKind = kind;
    setTimeout(() => {
      if (battle && battle.popText === text) {
        battle.popText = null;
        const pop = document.querySelector('.dmg-pop');
        if (pop) pop.remove();
      }
    }, 900);
  }

  function applyEnemyCounter(gym, mult, reasonText, extraFb) {
    const diff = DATA.DIFFICULTIES[state.difficulty] || DATA.DIFFICULTIES.desafio;
    const phaseMult = battle.phase2Active ? 1.25 : 1.0;
    const dmg = Math.max(8, Math.round(gym.enemyAtk * diff.enemyAtkMult * phaseMult * mult));
    battle.playerHp = Math.max(0, battle.playerHp - dmg);
    battle.streak = 0;
    state.stats.mistakes += 1;
    battle.playerHit = true;
    playSfx('error');
    triggerPop(`-${dmg}`, 'enemy');

    battle.feedback = {
      ok: false,
      title: `${reasonText} (-${dmg} HP)`,
      ...extraFb,
    };

    if (battle.playerHp <= 0) {
      battle.finished = 'lose';
      state.stats.battlesLost += 1;
      // Consolation wisdom so losing still teaches!
      const consolationW = Math.round(gym.rewardWisdom * 0.25);
      const consolationD = Math.round(gym.rewardDong * 0.2);
      state.wisdom += consolationW;
      state.dong += consolationD;
      battle.loseRewards = { w: consolationW, d: consolationD };
      persist();
      updateHud();
    } else {
      battle.awaitingNext = true;
      persist();
    }
    render();
  }

  function checkVictory(gym) {
    if (gym.phase2 && !battle.phase2Active && battle.enemyHp <= Math.round(battle.enemyMaxHp * 0.5) && battle.enemyHp > 0) {
      battle.phase2Active = true;
      toast(`¡${gym.name} entra en FASE 2! Sus ataques son más fuertes.`);
    }
    if (battle.enemyHp <= 0) {
      battle.finished = 'win';
      state.stats.battlesWon += 1;
      const diff = DATA.DIFFICULTIES[state.difficulty] || DATA.DIFFICULTIES.desafio;
      const firstTime = !state.badges.includes(gym.id);
      const mult = (firstTime ? 1.0 : 0.45) * diff.rewardMult;
      const w = Math.round(gym.rewardWisdom * mult);
      const d = Math.round(gym.rewardDong * mult);
      const e = Math.round(gym.rewardEssence * mult);
      state.wisdom += w;
      state.dong += d;
      state.essence += e;
      if (firstTime) state.badges.push(gym.id);
      battle.winRewards = { w, d, e, firstTime };
      playSfx('combo');
      persist();
      updateHud();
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
          baseSum += state.cards[id] ? getCardPower(id) : CARDS_MAP[id].basePower;
        });
        const streakBonus = 1 + Math.min(0.6, battle.streak * 0.12);
        const dmg = Math.round((baseSum * 0.45 + rates.atkBonus) * target.powerMult * streakBonus);
        battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
        battle.streak += 1;
        battle.focus = Math.min(battle.maxFocus, battle.focus + 1);
        state.stats.correctHits += 1;
        battle.enemyHit = true;
        playSfx('combo');
        playNeuralAudio(target.audio, 1.0, null, target.vi);
        triggerPop(`-${dmg}!`, '');

        battle.feedback = {
          ok: true,
          title: `¡FUSIÓN ${target.cards.length}×! (-${dmg} HP)${gym.shield ? ' · Escudo roto' : ''}`,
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
        // Grammar Shield punishes single-word attempts even harder!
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
        const pwr = state.cards[target.id] ? getCardPower(target.id) : target.basePower;
        const streakBonus = 1 + Math.min(0.5, battle.streak * 0.1);
        let dmg = Math.round((pwr + rates.atkBonus * 0.6) * streakBonus);
        if (gym.shield) {
          dmg = Math.max(8, Math.round(dmg * 0.3));
          triggerPop(`🛡️ -${dmg}`, 'shield');
        } else {
          triggerPop(`-${dmg}`, '');
        }
        battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
        battle.streak += 1;
        battle.focus = Math.min(battle.maxFocus, battle.focus + 1);
        state.stats.correctHits += 1;
        battle.enemyHit = true;
        playSfx('hit');
        playNeuralAudio(target.audio, 1.0, null, target.vi);

        battle.feedback = {
          ok: true,
          title: `¡Acierto! (-${dmg} HP)${gym.shield ? ' · Reducido por Escudo' : ''}`,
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
      const dmg = Math.round(52 + gym.order * 16 + battle.streak * 10);
      battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
      battle.streak += 1;
      battle.focus = Math.min(battle.maxFocus, battle.focus + 1);
      state.stats.correctHits += 1;
      battle.enemyHit = true;
      playSfx('combo');
      playNeuralAudio(answer.audio, 1.0, null, answer.vi);
      triggerPop(`-${dmg}!`, '');

      battle.feedback = {
        ok: true,
        title: `¡Oído tonal perfecto! (-${dmg} HP)`,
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
    // Reset transient hit flags after render
    if (battle) {
      battle.enemyHit = false;
      battle.playerHit = false;
    }
  }

  function renderGymMap(main) {
    const ownedCount = Object.keys(state.cards).length;
    main.innerHTML = `<div class="view-pad">
      <div class="gym-hero">
        <img src="assets/images/arena_hanoi.webp" alt="Arena de combate vietnamita" />
        <div class="gym-hero-overlay">
          <span class="gym-hero-kicker">Liga de Profesores de Vietnam</span>
          <h2 class="gym-hero-title">Desafía a los 6 Líderes</h2>
          <p class="gym-hero-sub">${ownedCount}/36 cartas · ${state.discoveredRecipes.length}/24 frases · Dificultad: ${esc(DATA.DIFFICULTIES[state.difficulty].name)}</p>
        </div>
      </div>

      <div class="badge-case" aria-label="Medallero">
        ${DATA.GYMS.map((g) => {
          const earned = state.badges.includes(g.id);
          return `<div class="badge-slot ${earned ? 'earned' : ''}" style="${earned ? `background:${g.color}` : ''}" title="${esc(g.badge)}">
            ${earned ? g.badgeIco : '·'}
          </div>`;
        }).join('')}
      </div>

      <div class="gym-list">
        ${DATA.GYMS.map((g, idx) => {
          const cleared = state.badges.includes(g.id);
          const unlocked = idx === 0 || state.badges.includes(DATA.GYMS[idx - 1].id);
          return `<article class="gym-card ${cleared ? 'cleared' : ''} ${!unlocked ? 'locked' : ''}">
            <img class="gym-portrait" src="${esc(g.portrait)}" alt="${esc(g.name)}" />
            <div class="gym-info">
              <div class="gym-top-row">
                <h3 class="gym-name">${g.order}. ${esc(g.name)}</h3>
                <span class="chip ${cleared ? 'chip-jade' : unlocked ? 'chip-gold' : ''}">${cleared ? '✓ Medalla' : unlocked ? `HP ${g.hp}` : '🔒'}</span>
              </div>
              <div class="gym-meta">${esc(g.title)} · ${esc(g.city)}</div>
              <div class="gym-tags">
                ${g.shield ? `<span class="chip chip-shield">🛡 Escudo</span>` : ''}
                ${g.hideHints ? `<span class="chip chip-danger">Sin pistas</span>` : ''}
                ${g.trapRate > 0 ? `<span class="chip chip-gold">Trampa tonos</span>` : ''}
                ${g.phase2 ? `<span class="chip chip-danger">2 Fases</span>` : ''}
              </div>
              <div class="gym-actions">
                <span class="gym-rewards">+${g.rewardWisdom}✦ +${g.rewardDong}₫</span>
                <button type="button" class="btn ${cleared ? 'btn-soft' : 'btn-primary'} btn-sm" data-start-gym="${esc(g.id)}" ${unlocked ? '' : 'disabled'}>
                  ${cleared ? 'Revancha' : unlocked ? 'Combatir' : 'Bloqueado'}
                </button>
              </div>
            </div>
          </article>`;
        }).join('')}
      </div>
    </div>`;

    main.querySelectorAll('[data-start-gym]').forEach((btn) => {
      btn.onclick = () => startBattle(btn.dataset.startGym);
    });
  }

  function renderBattleArena(main) {
    const gym = GYMS_MAP[battle.gymId];
    const ePct = Math.round((battle.enemyHp / battle.enemyMaxHp) * 100);
    const pPct = Math.round((battle.playerHp / battle.playerMaxHp) * 100);
    const ch = battle.challenge;
    const hideHints = gym.hideHints && !battle.hintRevealed;

    const eHpCls = ePct < 28 ? 'low' : ePct < 58 ? 'mid' : '';
    const pHpCls = pPct < 28 ? 'low' : pPct < 58 ? 'mid' : '';

    let pinnedPromptHtml = '';
    let pinnedTrayHtml = '';
    let scrollAreaHtml = '';
    let promptAudio = '';
    let promptFallback = '';

    if (battle.finished === 'win') {
      const rw = battle.winRewards;
      scrollAreaHtml = `<div class="feedback-card ok" style="text-align:center;padding:16px">
        <div style="font-size:32px">${gym.badgeIco}</div>
        <h3 style="margin:4px 0;font-family:var(--font-display);font-size:20px;color:#0e3328">¡Victoria sobre ${esc(gym.name)}!</h3>
        <p style="margin:4px 0 10px;font-size:12.5px;color:#3c544a">${rw.firstTime ? `Has ganado la <strong>${esc(gym.badge)}</strong>.` : '¡Gran repaso!'}<br>${esc(gym.unlockHint)}</p>
        <div style="display:flex;justify-content:center;gap:8px;margin-bottom:12px">
          <span class="chip chip-gold">+${rw.w} ✦</span>
          <span class="chip chip-jade">+${rw.d} ₫</span>
          <span class="chip">+${rw.e} ◈</span>
        </div>
        <div style="display:flex;gap:8px;justify-content:center">
          <button type="button" class="btn btn-primary" id="btn-battle-exit">Volver al Mapa</button>
          <button type="button" class="btn btn-gold" id="btn-battle-packs">Abrir Sobres</button>
        </div>
      </div>`;
    } else if (battle.finished === 'lose') {
      const lr = battle.loseRewards || { w: 0, d: 0 };
      scrollAreaHtml = `<div class="feedback-card bad" style="text-align:center;padding:16px">
        <h3 style="margin:4px 0;font-family:var(--font-display);font-size:20px;color:#96231a">Derrota en ${esc(gym.city)}</h3>
        <p style="margin:4px 0 10px;font-size:12.5px;color:#553532">Los profesores vietnamitas no perdonan errores. Mejora tus cartas, entrena en el Dojo y vuelve a intentarlo.</p>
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
        <button type="button" class="btn btn-gold btn-block" id="btn-next-turn">Siguiente turno →</button>
      </div>`;
    } else {
      // Active turn: compact pinned Prompt Card (with inline audio buttons)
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

      // Bottom interactive zone: Tray pinned above scrollable cards
      if (ch.kind === 'trap') {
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
          <div class="fusion-tray">
            <div class="tray-head">
              <span>${matched ? `✨ ${esc(matched.vi)} (${matched.powerMult}×)` : 'Combinación en orden'}</span>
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
              <button type="button" class="btn btn-gold btn-sm" id="btn-attack" ${battle.slots.length ? '' : 'disabled'}>⚔ Atacar</button>
              <button type="button" class="btn btn-soft btn-sm" id="btn-clear-slots">Limpiar</button>
              <button type="button" class="btn btn-soft btn-sm" id="btn-hint" title="Gasta 1 ⚡ para revelar pistas">💡</button>
              <button type="button" class="btn btn-primary btn-sm" id="btn-heal" title="Café Sữa Đá: +HP por 1 ⚡">☕</button>
            </div>
          </div>
        `;

        scrollAreaHtml = `<div class="hand-grid">
          ${battle.hand.map((cid) => {
            const card = CARDS_MAP[cid];
            const selectedIdx = battle.slots.indexOf(cid);
            return renderWordCard(card, { selectedIdx, hideHint: hideHints });
          }).join('')}
        </div>`;
      }
    }

    main.innerHTML = `<div class="view-pad battle-pad">
      <div class="battle-pinned">
        <div class="battle-topbar">
          <button type="button" class="btn btn-soft btn-sm" id="btn-leave-battle">← Salir</button>
          <span class="chip chip-jade">${esc(gym.city)}</span>
          <div style="display:flex;align-items:center;gap:4px">
            ${battle.feedback && !battle.awaitingNext && !battle.finished ? `<button type="button" class="btn btn-soft btn-sm" id="btn-last-fb" title="Ver explicación del turno anterior" style="padding:4px 7px">📖</button>` : ''}
            <span class="chip ${battle.streak >= 2 ? 'chip-gold' : ''}">Racha ${battle.streak}</span>
          </div>
        </div>

        <div class="arena-box">
          <img class="arena-bg" src="${esc(gym.arena)}" alt="Escenario de batalla en ${esc(gym.city)}" />
          <div class="arena-shade"></div>

          <div class="fighter-hud enemy-hud">
            <div class="fh-row">
              <span class="fh-name">${esc(gym.name)}</span>
              <span class="fh-hp-txt">${battle.enemyHp}/${battle.enemyMaxHp}</span>
            </div>
            <div class="hp-track"><div class="hp-fill ${eHpCls}" style="width:${ePct}%"></div></div>
            <div class="fh-status">
              ${gym.shield ? `<span class="fh-tag shield">🛡 Escudo</span>` : ''}
              ${battle.phase2Active ? `<span class="fh-tag phase2">🔥 Fase 2</span>` : ''}
            </div>
          </div>

          <div class="enemy-sprite-wrap ${battle.enemyHit ? 'anim-hit' : ''} ${battle.phase2Active ? 'phase2-glow' : ''}">
            <img src="${esc(gym.portrait)}" alt="${esc(gym.name)}" />
          </div>

          <div class="player-sprite-wrap ${battle.playerHit ? 'anim-hit' : ''}">
            <img src="assets/images/player_trainer.webp" alt="Tu entrenador" />
          </div>

          <div class="fighter-hud player-hud">
            <div class="fh-row">
              <span class="fh-name">Tú</span>
              <span class="fh-hp-txt">${battle.playerHp}/${battle.playerMaxHp}</span>
            </div>
            <div class="hp-track"><div class="hp-fill ${pHpCls}" style="width:${pPct}%"></div></div>
            <div class="fh-status">
              <span class="fh-tag">⚡ ${battle.focus}/${battle.maxFocus}</span>
              ${battle.streak >= 2 ? `<span class="fh-tag streak">🔥 ×${(1 + Math.min(0.6, battle.streak * 0.12)).toFixed(1)}</span>` : ''}
            </div>
          </div>

          ${battle.popText ? `<div class="dmg-pop ${battle.popKind}">${esc(battle.popText)}</div>` : ''}
        </div>

        ${pinnedPromptHtml}
        ${pinnedTrayHtml}
      </div>

      <div class="battle-hand-scroll">
        ${scrollAreaHtml}
      </div>
    </div>`;

    const pa = document.getElementById('btn-prompt-audio');
    const ps = document.getElementById('btn-prompt-slow');
    const fa = document.getElementById('btn-fb-audio');
    const fs = document.getElementById('btn-fb-slow');
    if (pa) pa.onclick = () => playNeuralAudio(promptAudio, 1.0, pa, promptFallback);
    if (ps) ps.onclick = () => playNeuralAudio(promptAudio, 0.72, ps, promptFallback);
    if (fa && battle.feedback && battle.feedback.audio) {
      fa.onclick = () => playNeuralAudio(battle.feedback.audio, 1.0, fa, battle.feedback.vi);
    }
    if (fs && battle.feedback && battle.feedback.audio) {
      fs.onclick = () => playNeuralAudio(battle.feedback.audio, 0.72, fs, battle.feedback.vi);
    }

    const nextTurnBtn = document.getElementById('btn-next-turn');
    if (nextTurnBtn) {
      nextTurnBtn.onclick = () => {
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
    if (leaveBtn) leaveBtn.onclick = () => { battle = null; render(); };

    const exitBtn = document.getElementById('btn-battle-exit');
    if (exitBtn) exitBtn.onclick = () => { battle = null; render(); };

    const packsBtn = document.getElementById('btn-battle-packs');
    if (packsBtn) packsBtn.onclick = () => { battle = null; setTab('packs'); };

    const retryBtn = document.getElementById('btn-battle-retry');
    if (retryBtn) retryBtn.onclick = () => startBattle(gym.id);

    const attackBtn = document.getElementById('btn-attack');
    if (attackBtn) attackBtn.onclick = submitBattleAttack;

    const clearBtn = document.getElementById('btn-clear-slots');
    if (clearBtn) clearBtn.onclick = () => { battle.slots = []; render(); };

    const hintBtn = document.getElementById('btn-hint');
    if (hintBtn) {
      hintBtn.onclick = () => {
        if (battle.hintRevealed) { toast('Las pistas ya están visibles.'); return; }
        if (battle.focus < 1) { toast('Necesitas 1 ⚡ de Concentración.'); return; }
        battle.focus -= 1;
        battle.hintRevealed = true;
        toast('💡 Pistas reveladas para este turno.');
        render();
      };
    }

    const healBtn = document.getElementById('btn-heal');
    if (healBtn) {
      healBtn.onclick = () => {
        if (battle.focus < 1) { toast('Necesitas 1 ⚡ para tomar Cà Phê Sữa Đá.'); return; }
        if (battle.playerHp >= battle.playerMaxHp) { toast('Tu HP ya está al máximo.'); return; }
        battle.focus -= 1;
        const heal = Math.round(battle.playerMaxHp * 0.28);
        battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + heal);
        playSfx('coin');
        triggerPop(`+${heal} HP`, 'heal');
        toast(`☕ Cà Phê Sữa Đá: +${heal} HP`);
        render();
      };
    }

    main.querySelectorAll('[data-trap-idx]').forEach((btn) => {
      btn.onclick = () => submitTrapChoice(Number(btn.dataset.trapIdx));
    });

    main.querySelectorAll('[data-remove-slot]').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.removeSlot);
        battle.slots.splice(idx, 1);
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
        } else if (battle.slots.length < maxLen) {
          battle.slots.push(cid);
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
          <p class="section-sub">${ownedCount}/36 cartas desbloqueadas · Toca una carta para oírla y ver sus tonos</p>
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
    const clickBonusW = 4 + Math.floor(state.badges.length * 3 + rates.wisdomPerSec * 0.25);
    const clickBonusD = 3 + Math.floor(state.badges.length * 2 + rates.dongPerSec * 0.2);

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

      <button type="button" class="practice-btn" id="btn-practice">
        <div style="text-align:left">
          <span>Practicar Pronunciación</span>
          <span class="practice-sub">Escucha una carta al azar y gana +${clickBonusW} ✦ / +${clickBonusD} ₫</span>
        </div>
        <span style="font-size:24px" aria-hidden="true">🔊</span>
      </button>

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
            <button type="button" class="btn ${canBuy ? 'btn-gold' : 'btn-soft'} btn-sm" data-buy-upg="${esc(u.id)}" ${canBuy ? '' : 'disabled'}>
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
      state.wisdom += clickBonusW;
      state.dong += clickBonusD;
      state.stats.practiceClicks += 1;
      playNeuralAudio(card.audio, 1.0, null, card.vi);
      persist();
      render();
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

  function openPack(packId) {
    const pack = DATA.PACKS.find((p) => p.id === packId);
    if (!pack || state.dong < pack.cost) return;

    state.dong -= pack.cost;
    state.essence += pack.essenceBonus;
    state.stats.packsOpened += 1;

    const tierPool = DATA.CARDS.filter((c) => pack.tiers.includes(c.tier));
    const missingPool = tierPool.filter((c) => !state.cards[c.id]);
    const pulled = [];

    for (let i = 0; i < 3; i++) {
      let chosen = null;
      if (missingPool.length > 0 && (i < 2 || Math.random() < 0.7)) {
        const idx = Math.floor(Math.random() * missingPool.length);
        chosen = missingPool.splice(idx, 1)[0];
      } else {
        chosen = tierPool[Math.floor(Math.random() * tierPool.length)];
      }
      const isNew = !state.cards[chosen.id];
      if (isNew) {
        state.cards[chosen.id] = 1;
      } else {
        state.essence += 6;
      }
      pulled.push({ card: chosen, isNew });
    }

    persist();
    updateHud();
    playSfx('combo');
    playNeuralAudio(pulled[0].card.audio, 1.0, null, pulled[0].card.vi);

    openModal(`
      <div class="modal-head">
        <div>
          <span class="chip chip-gold">${esc(pack.badge)}</span>
          <h2 class="modal-vi" style="font-size:21px;margin-top:4px">¡Sobre Abierto!</h2>
        </div>
        <button type="button" class="modal-close" id="btn-close-modal" aria-label="Cerrar">×</button>
      </div>
      <div class="reveal-grid">
        ${pulled.map((p) => `
          <button type="button" class="reveal-card" data-reveal-audio="${esc(p.card.audio)}" data-reveal-vi="${esc(p.card.vi)}">
            <span class="chip ${p.isNew ? 'chip-jade' : ''}" style="font-size:9px;margin-bottom:4px">${p.isNew ? '¡NUEVA!' : '+6 ◈'}</span>
            <div style="font-family:var(--font-display);font-size:14px;font-weight:800;color:#0e3328">${esc(p.card.vi)}</div>
            <div style="font-size:10px;color:#55483a;margin-top:3px">${esc(p.card.spoken)}</div>
          </button>
        `).join('')}
      </div>
      <div style="font-size:11.5px;color:#55483a;text-align:center;margin-bottom:10px">Toca cualquier carta para escuchar su pronunciación neuronal. Bono: +${pack.essenceBonus} ◈ Esencia</div>
      <button type="button" class="btn btn-primary btn-block" id="btn-pack-done">¡Genial!</button>
    `);

    document.getElementById('btn-close-modal').onclick = closeModal;
    document.getElementById('btn-pack-done').onclick = () => { closeModal(); render(); };
    document.querySelectorAll('[data-reveal-audio]').forEach((btn) => {
      btn.onclick = () => playNeuralAudio(btn.dataset.revealAudio, 1.0, btn, btn.dataset.revealVi);
    });
    render();
  }

  function renderPacksView(main) {
    const ownedCount = Object.keys(state.cards).length;
    main.innerHTML = `<div class="view-pad">
      <div class="section-head">
        <div>
          <h2 class="section-title">Sobres &amp; Ajustes</h2>
          <p class="section-sub">Colección: ${ownedCount}/36 cartas · Guardado local en este dispositivo</p>
        </div>
      </div>

      <div class="pack-grid">
        ${DATA.PACKS.map((p) => {
          const canBuy = state.dong >= p.cost;
          return `<article class="pack-card">
            <img class="pack-img" src="assets/images/pack_booster.webp" alt="Sobre de cartas vietnamitas" />
            <div>
              <span class="chip" style="background:${p.color};color:#fff;border:none">${esc(p.badge)}</span>
              <h3 class="pack-title">${esc(p.name)}</h3>
              <p class="pack-sub">${esc(p.subtitle)} · +${p.essenceBonus} ◈</p>
              <button type="button" class="btn ${canBuy ? 'btn-gold' : 'btn-soft'} btn-sm" data-open-pack="${esc(p.id)}" ${canBuy ? '' : 'disabled'}>
                Abrir (${p.cost} ₫)
              </button>
            </div>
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
        <p style="margin:0 0 8px;font-size:11.5px;color:#55483a">Todo tu mazo, medallas y mejoras se guardan automáticamente en este navegador sin usar cuota externa.</p>
        <div class="save-actions">
          <button type="button" class="btn btn-soft btn-sm" id="btn-export-save">Exportar JSON</button>
          <button type="button" class="btn btn-soft btn-sm" id="btn-import-save">Importar JSON</button>
          <button type="button" class="btn btn-crimson btn-sm" id="btn-reset-save">Reiniciar</button>
        </div>
      </section>
    </div>`;

    main.querySelectorAll('[data-open-pack]').forEach((btn) => {
      btn.onclick = () => openPack(btn.dataset.openPack);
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
        <textarea class="io-textarea" id="import-area" placeholder='{"version":1,...}'></textarea>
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
        <p style="font-size:12.5px;margin:0 0 12px">Se borrarán tus medallas, cartas desbloqueadas y mejoras guardadas en este navegador.</p>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn btn-soft" style="flex:1" id="btn-cancel-reset">Cancelar</button>
          <button type="button" class="btn btn-crimson" style="flex:1" id="btn-confirm-reset">Sí, reiniciar</button>
        </div>
      `);
      document.getElementById('btn-close-modal').onclick = closeModal;
      document.getElementById('btn-cancel-reset').onclick = closeModal;
      document.getElementById('btn-confirm-reset').onclick = () => {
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
        btn.classList.toggle('btn-gold', can);
        btn.classList.toggle('btn-soft', !can);
      });
    }
  }, 1000);

  // ---------------- BOOTSTRAP ----------------
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => setTab(btn.dataset.tab));
  });

  applyOfflineProgress();
  render();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();

/* VietCards Dojo — Core Game Engine, Battle System, Fusion Lab & LocalStorage Save */
(function () {
  const DATA = window.VIET_DATA;
  const SAVE_KEY = 'vietcards_save_v1';

  const CARDS_MAP = Object.fromEntries(DATA.CARDS.map((c) => [c.id, c]));
  const RECIPES_MAP = Object.fromEntries(DATA.RECIPES.map((r) => [r.id, r]));
  const GYMS_MAP = Object.fromEntries(DATA.GYMS.map((g) => [g.id, g]));
  const UPGRADES_MAP = Object.fromEntries(DATA.DOJO_UPGRADES.map((u) => [u.id, u]));
  const HEROES_MAP = Object.fromEntries((DATA.HEROES || []).map((h) => [h.id, h]));
  const COSMETICS_MAP = Object.fromEntries((DATA.COSMETICS || []).map((c) => [c.id, c]));
  const MATERIALS_MAP = Object.fromEntries((DATA.MATERIALS || []).map((m) => [m.id, m]));
  const FORGE_RECIPES_MAP = Object.fromEntries((DATA.FORGE_RECIPES || []).map((r) => [r.id, r]));
  const SUBMAPS_MAP = Object.fromEntries((DATA.SUBMAPS || []).map((s) => [s.id, s]));
  const LEAGUE_MAP = Object.fromEntries((DATA.LEAGUE_BOSSES || []).map((b) => [b.id, b]));
  const TRAPS_MAP = Object.fromEntries((DATA.TRAPS || []).map((t) => [t.id, t]));
  const DICE_TYPES_MAP = Object.fromEntries((DATA.DICE_TYPES || []).map((d) => [d.id, d]));
  const DICE_COMBOS_MAP = Object.fromEntries((DATA.DICE_COMBOS || []).map((c) => [c.id, c]));
  const ENEMY_POTENTIALS_MAP = DATA.ENEMY_POTENTIALS || {};
  const BOOSTERS_MAP = Object.fromEntries((DATA.DECK_BOOSTERS || []).map((b) => [b.id, b]));
  const softCapBonus = (m) => (m <= 3.2 ? m : 3.2 + Math.pow(m - 3.2, 0.58) * 1.1);
  const SUBBOSS_MAP = {};
  const SPECIALIST_MAP = {};
  (DATA.SUBMAPS || []).forEach((sm) => {
    (sm.stages || []).forEach((st) => {
      if (st.kind === 'subboss') SUBBOSS_MAP[st.id] = st;
      else if (st.kind === 'specialist') SPECIALIST_MAP[st.id] = st;
    });
  });

  // ---------------- STATE & LOCALSTORAGE PERSISTENCE ----------------
  function createDefaultMaterials() {
    return {
      bamboo: 2,
      coffee_bean: 1,
      copper_ore: 2,
      silver_ore: 0,
      jade_shard: 0,
      ingot_copper: 0,
      ingot_silver: 0,
      ingot_gold: 0,
      ingot_dragon: 0,
    };
  }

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
      version: 6,
      wisdom: 45,
      dong: 120,
      essence: 15,
      cards: owned,
      cardStars,
      cardCopies,
      cardForge: {},
      gymWins: {},
      gymStars: {},
      subbossWins: {},
      specialistWins: {},
      visitedRegions: ['lan'],
      visitedLeague: false,
      leagueWins: {},
      leagueCleared: [],
      leagueChampion: false,
      missedCards: {},
      starMilestonesClaimed: [],
      favCardId: null,
      items: { coffee: 1, freeze: 1, chili: 1, lantern: 1 },
      relics,
      materials: createDefaultMaterials(),
      villageAcc: {},
      discoveredRecipes: [],
      recipeLevels: {},
      recipeXp: {},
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
        clashesWon: 0,
        postureBreaks: 0,
        koFinishers: 0,
        toneResonances: 0,
        itemsForged: 0,
        chaosRolls: 0,
        diceCombos: 0,
        curses666: 0,
        curses111: 0,
      },
      boosters: {},
      dice: {
        slotsUnlocked: 1,
        owned: [{ uid: 'd_starter', type: 'dice_bamboo', upg: 0 }],
        equipped: ['d_starter'],
        unlockedCombos: ['pair_low'],
      },
      fxReduced: false,
      gacha: {
        lastFreeDate: '',
        pity: 0,
        totalPulls: 0,
        heroes: { kai: 1 },
        heroShards: {},
        heroFusions: {},
        cosmetics: ['aura_default', 'skin_default', 'title_default'],
        equippedHero: 'kai',
        equippedAura: 'aura_default',
        equippedSkin: 'skin_default',
        equippedTitle: 'title_default',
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
      const upgrades = { ...base.upgrades, ...(parsed.upgrades || {}) };
      if (upgrades.forge == null) upgrades.forge = 0;
      if (upgrades.dice_workshop == null) upgrades.dice_workshop = 0;
      const leagueCleared = Array.isArray(parsed.leagueCleared) ? parsed.leagueCleared : [];
      const subbossWins = parsed.subbossWins && typeof parsed.subbossWins === 'object' ? { ...parsed.subbossWins } : {};
      const specialistWins = parsed.specialistWins && typeof parsed.specialistWins === 'object' ? { ...parsed.specialistWins } : {};
      const visitedSet = new Set(['lan', ...(Array.isArray(parsed.visitedRegions) ? parsed.visitedRegions : [])]);
      badges.forEach((gid) => { if (SUBMAPS_MAP[gid]) visitedSet.add(gid); });
      Object.keys(gymWins).forEach((gid) => { if (gymWins[gid] > 0 && SUBMAPS_MAP[gid]) visitedSet.add(gid); });
      Object.keys(subbossWins).forEach((sid) => { const st = SUBBOSS_MAP[sid]; if (st && subbossWins[sid] > 0) visitedSet.add(st.regionId); });
      Object.keys(specialistWins).forEach((sid) => { const st = SPECIALIST_MAP[sid]; if (st && specialistWins[sid] > 0) visitedSet.add(st.regionId); });
      const visitedRegions = [...visitedSet].filter((id) => SUBMAPS_MAP[id]);
      return {
        ...base,
        ...parsed,
        version: 8,
        cards,
        cardStars,
        cardCopies,
        cardForge: parsed.cardForge && typeof parsed.cardForge === 'object' ? { ...parsed.cardForge } : {},
        gymWins,
        gymStars,
        subbossWins,
        specialistWins,
        visitedRegions,
        visitedLeague: !!parsed.visitedLeague || leagueCleared.length > 0,
        leagueWins: parsed.leagueWins && typeof parsed.leagueWins === 'object' ? { ...parsed.leagueWins } : {},
        leagueCleared,
        leagueChampion: !!parsed.leagueChampion || leagueCleared.length >= 6,
        missedCards: parsed.missedCards && typeof parsed.missedCards === 'object' ? { ...parsed.missedCards } : {},
        starMilestonesClaimed: Array.isArray(parsed.starMilestonesClaimed) ? parsed.starMilestonesClaimed : [],
        favCardId: parsed.favCardId && cards[parsed.favCardId] ? parsed.favCardId : null,
        items: parsed.items ? { coffee: 0, freeze: 0, chili: 0, lantern: 0, ...parsed.items } : { coffee: 1, freeze: 1, chili: 1, lantern: 1 },
        relics: { ...base.relics, ...(parsed.relics || {}) },
        materials: { ...createDefaultMaterials(), ...(parsed.materials && typeof parsed.materials === 'object' ? parsed.materials : {}) },
        villageAcc: parsed.villageAcc && typeof parsed.villageAcc === 'object' ? { ...parsed.villageAcc } : {},
        upgrades,
        stats: { ...base.stats, ...(parsed.stats || {}) },
        discoveredRecipes: Array.isArray(parsed.discoveredRecipes) ? parsed.discoveredRecipes : [],
        recipeLevels: parsed.recipeLevels && typeof parsed.recipeLevels === 'object' ? { ...parsed.recipeLevels } : {},
        recipeXp: parsed.recipeXp && typeof parsed.recipeXp === 'object' ? { ...parsed.recipeXp } : {},
        badges,
        difficulty: DATA.DIFFICULTIES[parsed.difficulty] ? parsed.difficulty : 'desafio',
        sfxMuted: !!parsed.sfxMuted,
        bgmMuted: !!parsed.bgmMuted,
        fastFlow: parsed.fastFlow !== false,
        fxReduced: !!parsed.fxReduced,
        gacha: (() => {
          const g = parsed.gacha && typeof parsed.gacha === 'object' ? parsed.gacha : {};
          const heroes = { kai: 1, ...(g.heroes || {}) };
          const cos = Array.isArray(g.cosmetics) ? [...new Set(['aura_default', 'skin_default', 'title_default', ...g.cosmetics])] : ['aura_default', 'skin_default', 'title_default'];
          return {
            lastFreeDate: g.lastFreeDate || '',
            pity: Number(g.pity || 0),
            totalPulls: Number(g.totalPulls || 0),
            heroes,
            heroShards: { ...(g.heroShards || {}) },
            heroFusions: { ...(g.heroFusions || {}) },
            cosmetics: cos,
            equippedHero: g.equippedHero && heroes[g.equippedHero] ? g.equippedHero : 'kai',
            equippedAura: g.equippedAura && cos.includes(g.equippedAura) ? g.equippedAura : 'aura_default',
            equippedSkin: g.equippedSkin && cos.includes(g.equippedSkin) ? g.equippedSkin : 'skin_default',
            equippedTitle: g.equippedTitle && cos.includes(g.equippedTitle) ? g.equippedTitle : 'title_default',
          };
        })(),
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
        boosters: parsed.boosters && typeof parsed.boosters === 'object' ? { ...parsed.boosters } : {},
        dice: (() => {
          const pd = parsed.dice && typeof parsed.dice === 'object' ? parsed.dice : {};
          const slotsUnlocked = Math.max(1, Math.min(3, Number(pd.slotsUnlocked || 1)));
          const owned = Array.isArray(pd.owned) && pd.owned.length
            ? pd.owned.filter((d) => d && d.uid && DICE_TYPES_MAP[d.type]).map((d) => ({ uid: String(d.uid), type: d.type, upg: Math.max(0, Math.min(5, Number(d.upg || 0))) }))
            : [{ uid: 'd_starter', type: 'dice_bamboo', upg: 0 }];
          if (!owned.length) owned.push({ uid: 'd_starter', type: 'dice_bamboo', upg: 0 });
          const ownedSet = new Set(owned.map((d) => d.uid));
          let equipped = Array.isArray(pd.equipped) ? [...new Set(pd.equipped.filter((u) => ownedSet.has(u)))].slice(0, slotsUnlocked) : [];
          if (!equipped.length) equipped = [owned[0].uid];
          const unlockedCombos = Array.isArray(pd.unlockedCombos)
            ? [...new Set(['pair_low', ...pd.unlockedCombos.filter((id) => DICE_COMBOS_MAP[id])])]
            : ['pair_low'];
          return { slotsUnlocked, owned, equipped, unlockedCombos };
        })(),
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

  function getVillageBonuses() {
    const u = state.upgrades || {};
    const scrollsLvl = u.scrolls || 0;
    const phinLvl = u.phin_cart || 0;
    const forgeLvl = u.forge || 0;
    const gongLvl = u.tone_gong || 0;
    const phoLvl = u.pho_house || 0;
    const libLvl = u.lantern_library || 0;
    const sancLvl = u.dragon_sanctuary || 0;
    const diceWorkshopLvl = u.dice_workshop || 0;
    const matSpeedMult = 1 + forgeLvl * 0.12;
    const matPerMin = {};
    DATA.DOJO_UPGRADES.forEach((b) => {
      const lv = u[b.id] || 0;
      if (b.matId && b.matPerMin && lv > 0) {
        matPerMin[b.matId] = (matPerMin[b.matId] || 0) + b.matPerMin * lv * matSpeedMult;
      }
    });
    return {
      wisdomBattleMult: 1 + scrollsLvl * 0.04,
      odChargeMult: 1 + phinLvl * 0.03,
      clashBonusSec: Math.min(0.8, gongLvl * 0.08),
      cardCoinMult: 1 + phoLvl * 0.04,
      fusionDmgMult: 1 + libLvl * 0.04,
      forgeLvl,
      matSpeedMult,
      doubleCraftChance: Math.min(0.4, forgeLvl * 0.08),
      doubleDropChance: Math.min(0.35, sancLvl * 0.03),
      diceWorkshopLvl,
      diceDiscountMult: Math.max(0.72, 1 - diceWorkshopLvl * 0.04),
      dicePowerBonus: diceWorkshopLvl * 0.02,
      workshopCurseWard: diceWorkshopLvl >= 5 ? 1 : 0,
      matPerMin,
    };
  }

  // Offline incremental earnings calculation (Village Dojo generators + owned Card Stars passive ₫/s)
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
        dongPerSec += (star - 1) * 0.35;
        wisdomPerSec += (star - 1) * 0.15;
      }
    });
    const coinRelicMult = 1 + (state.relics.luckyCoin || 0) * 0.25;
    dongPerSec *= coinRelicMult;
    return { wisdomPerSec, dongPerSec, maxHpBonus, atkBonus };
  }

  function applyOfflineProgress() {
    const now = Date.now();
    const elapsedSec = Math.min(14400, Math.max(0, Math.floor((now - (state.lastSaved || now)) / 1000)));
    if (elapsedSec >= 30) {
      const rates = computeRates();
      const vb = getVillageBonuses();
      const gainW = Math.floor(rates.wisdomPerSec * elapsedSec * 0.35);
      const gainD = Math.floor(rates.dongPerSec * elapsedSec * 0.35);
      const gainedMats = [];
      Object.entries(vb.matPerMin).forEach(([matId, perMin]) => {
        const qty = Math.floor((perMin / 60) * elapsedSec * 0.35);
        if (qty > 0) {
          state.materials[matId] = (state.materials[matId] || 0) + qty;
          gainedMats.push(`+${qty} ${MATERIALS_MAP[matId]?.name || matId}`);
        }
      });
      if (gainW > 0 || gainD > 0 || gainedMats.length) {
        state.wisdom += gainW;
        state.dong += gainD;
        persist();
        setTimeout(() => {
          const matTxt = gainedMats.length ? ` · ${gainedMats.slice(0, 2).join(', ')}` : '';
          toast(`Aldea offline: +${gainW} ✦, +${gainD} ₫${matTxt}`);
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
      } else if (kind === 'diceRoll') {
        playNoiseBurst(1600, 3.2, 0.04, 0.06);
        playTone(320, 480, 'triangle', 0, 0.05, 0.09);
        playTone(410, 590, 'triangle', 0.09, 0.05, 0.08);
        playTone(360, 520, 'triangle', 0.18, 0.06, 0.09);
      } else if (kind === 'curse666') {
        playGong();
        playTone(138, 92, 'sawtooth', 0, 0.42, 0.14);
        playTone(146, 98, 'sawtooth', 0.05, 0.46, 0.12);
        playNoiseBurst(620, 1.4, 0.25, 0.11);
      }
    } catch (_e) {}
  }

  let clashHumOsc = null;
  let clashHumGain = null;
  let clashHumFilter = null;

  function sfxDuckScale() {
    return Date.now() < bgmDuckUntil ? 0.38 : 1.0;
  }

  function playToneAttackSfx(toneId) {
    if (state.sfxMuted) return;
    try {
      unlockAudioContext();
      if (!audioCtx || audioCtx.state !== 'running') return;
      const d = sfxDuckScale();
      if (toneId === 'ngang') {
        playTone(523.25, 523.25, 'sine', 0, 0.16, 0.09 * d);
        playNoiseBurst(2100, 3.0, 0.07, 0.04 * d);
      } else if (toneId === 'huyen') {
        playTone(420, 145, 'triangle', 0, 0.2, 0.1 * d);
      } else if (toneId === 'sac') {
        playTone(280, 940, 'triangle', 0, 0.16, 0.1 * d);
        playNoiseBurst(2500, 2.2, 0.06, 0.045 * d);
      } else if (toneId === 'hoi') {
        playTone(410, 190, 'triangle', 0, 0.11, 0.09 * d);
        playTone(190, 540, 'triangle', 0.1, 0.12, 0.09 * d);
      } else if (toneId === 'nga') {
        playTone(340, 520, 'sawtooth', 0, 0.075, 0.055 * d);
        playTone(620, 1140, 'sawtooth', 0.12, 0.1, 0.055 * d);
      } else if (toneId === 'nang') {
        playTone(118, 38, 'sine', 0, 0.22, 0.2 * d);
        playNoiseBurst(300, 1.3, 0.11, 0.09 * d);
      }
    } catch (_e) {}
  }

  function playParryClang() {
    if (state.sfxMuted) return;
    try {
      unlockAudioContext();
      if (!audioCtx || audioCtx.state !== 'running') return;
      playTone(1180, 1560, 'triangle', 0, 0.16, 0.13);
      playTone(1860, 2480, 'sine', 0.02, 0.22, 0.1);
      playNoiseBurst(3200, 2.8, 0.09, 0.09);
    } catch (_e) {}
  }

  function playBreakGlass() {
    if (state.sfxMuted) return;
    try {
      unlockAudioContext();
      if (!audioCtx || audioCtx.state !== 'running') return;
      playTaiko();
      playNoiseBurst(2900, 1.4, 0.26, 0.14);
      playTone(1480, 380, 'triangle', 0.01, 0.28, 0.11);
      playTone(980, 220, 'sawtooth', 0.06, 0.24, 0.06);
    } catch (_e) {}
  }

  function startClashHum() {
    stopClashHum();
    if (state.sfxMuted) return;
    try {
      unlockAudioContext();
      if (!audioCtx || audioCtx.state !== 'running') return;
      const osc = audioCtx.createOscillator();
      const filter = audioCtx.createBiquadFilter();
      const gain = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(62, audioCtx.currentTime);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(180, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.032, audioCtx.currentTime);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      clashHumOsc = osc;
      clashHumFilter = filter;
      clashHumGain = gain;
    } catch (_e) {}
  }

  function updateClashHum(urgency01) {
    if (!clashHumFilter || !clashHumGain || !audioCtx) return;
    try {
      const t = audioCtx.currentTime;
      const duck = Date.now() < bgmDuckUntil ? 0.35 : 1.0;
      clashHumFilter.frequency.setTargetAtTime(180 + urgency01 * 560, t, 0.08);
      clashHumGain.gain.setTargetAtTime((0.024 + urgency01 * 0.03) * duck, t, 0.08);
    } catch (_e) {}
  }

  function stopClashHum() {
    if (clashHumOsc) {
      try { clashHumOsc.stop(); clashHumOsc.disconnect(); } catch (_e) {}
      clashHumOsc = null;
    }
    if (clashHumFilter) { try { clashHumFilter.disconnect(); } catch (_e) {} clashHumFilter = null; }
    if (clashHumGain) { try { clashHumGain.disconnect(); } catch (_e) {} clashHumGain = null; }
  }

  function playKoSwell() {
    if (state.sfxMuted) return;
    try {
      unlockAudioContext();
      if (!audioCtx || audioCtx.state !== 'running') return;
      playTaiko();
      playGong();
      playTone(98, 196, 'sawtooth', 0.04, 0.68, 0.055);
      playTone(523.25, 1046.5, 'triangle', 0.14, 0.62, 0.09);
      playNoiseBurst(2600, 1.5, 0.34, 0.075);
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

  // ---------------- SAKUGA ANIME FX BRIDGE (delegates to public/sakuga.js) ----------------
  function getSakuga() {
    return typeof window !== 'undefined' && window.Sakuga ? window.Sakuga : null;
  }

  function applyReducedMotionPref() {
    const sk = getSakuga();
    const sysReduce = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (sk) sk.setReducedMotion(!!(state.fxReduced || sysReduce));
  }

  const FX = {
    initGlobal() { applyReducedMotionPref(); const sk = getSakuga(); if (sk) sk.initGlobal(); },
    attachArena(canvas, climate = 'hanoi') { applyReducedMotionPref(); const sk = getSakuga(); if (sk) sk.attachArena(canvas, climate); },
    detachArena() { const sk = getSakuga(); if (sk) sk.detachArena(); },
    launchProjectile(fromPlayer, color, onImpact, dur = 240) {
      const sk = getSakuga();
      if (sk) sk.launchProjectile(fromPlayer, color, onImpact, dur);
      else if (onImpact) onImpact();
    },
    launchToneAttack(tones, fromPlayer, opts = {}) {
      const sk = getSakuga();
      if (sk) sk.launchToneAttack(tones, fromPlayer, opts);
      else if (opts.onImpact) opts.onImpact();
    },
    burstArena(fromEnemy, colors, count = 18) { const sk = getSakuga(); if (sk) sk.burstArena(fromEnemy, colors, count); },
    confetti(count = 46) { const sk = getSakuga(); if (sk) sk.confetti(count); },
    burstGlobal(x, y, color = '#ffcf4d', count = 14) { const sk = getSakuga(); if (sk) sk.burstGlobal(x, y, color, count); },
    flyCoinsFrom(el, count = 6) { const sk = getSakuga(); if (sk) sk.flyCoinsFrom(el, count); },
    speedlines(opts) { const sk = getSakuga(); if (sk) sk.speedlines(opts); },
    hitstop(ms, kind, nx, ny) { const sk = getSakuga(); if (sk) sk.hitstop(ms, kind, nx, ny); },
    animateEl(el, kf, opts) { const sk = getSakuga(); if (sk) sk.animateEl(el, kf, opts); },
    startClash(r) { const sk = getSakuga(); if (sk) sk.startClash(r); },
    setClashRatio(r) { const sk = getSakuga(); if (sk) sk.setClashRatio(r); },
    resolveClash(win) { const sk = getSakuga(); if (sk) sk.resolveClash(win); },
    stopClash() { const sk = getSakuga(); if (sk) sk.stopClash(); },
    playKoSequence(gym, phrase, onDone) {
      const sk = getSakuga();
      if (sk) sk.playKoSequence(gym, phrase, onDone);
      else if (onDone) onDone();
    },
    playVsIntro(opts) {
      const sk = getSakuga();
      if (sk && sk.playVsIntro) sk.playVsIntro(opts);
      else if (opts && opts.onDone) opts.onDone();
    },
    playAttackCinema(opts) {
      const sk = getSakuga();
      if (sk && sk.playAttackCinema) sk.playAttackCinema(opts);
      else {
        if (opts && opts.onImpact) opts.onImpact();
        if (opts && opts.onDone) opts.onDone();
      }
    },
  };

  // ---------------- CINEMATIC ANIME CUT-INS ----------------
  let cutinTimer = null;
  function hideCutin() {
    if (cutinTimer) { clearTimeout(cutinTimer); cutinTimer = null; }
    const sk = getSakuga();
    if (sk) {
      if (sk.cutinTimer) { clearTimeout(sk.cutinTimer); sk.cutinTimer = null; }
      sk.activeOverlayCleanup = null;
    }
    const root = document.getElementById('cutin-root');
    if (root) { root.classList.add('hidden'); root.innerHTML = ''; }
  }

  function showVsCutin(gym, labelOverride = null) {
    playSfx('taiko');
    haptic([20, 30, 40]);
    const sk = getSakuga();
    if (sk) {
      sk.showAnimeCutin({
        kind: 'vs',
        portrait: gym.portrait,
        viText: 'CHIẾN!',
        subText: labelOverride || `${gym.name} · ${gym.city}`,
        accent: '#ffd24c',
        dur: 680,
      });
      return;
    }
    const root = document.getElementById('cutin-root');
    if (!root) return;
    root.innerHTML = `<div class="slash-cutin"><h3>${esc(gym.name)}</h3></div>`;
    root.classList.remove('hidden');
    cutinTimer = setTimeout(hideCutin, 680);
  }

  function showSlashCutin(kind, title, sub, portraitOverride = null) {
    playSfx(kind === 'dragon' ? 'gong' : kind === 'parry' ? 'combo' : 'taiko');
    haptic([30, 20, 50]);
    const sk = getSakuga();
    const gym = battle && getActiveEncounter();
    const portrait = portraitOverride || (kind === 'dragon' || kind === 'parry' ? getEquippedHero().portrait : (gym ? gym.portrait : ''));
    const accent = kind === 'parry' ? '#00f5d4' : kind === 'break' || kind === 'dragon' ? '#ffd24c' : kind === 'phase2' ? '#ff3b30' : '#ffbe33';
    if (sk) {
      sk.showAnimeCutin({ kind, portrait, viText: title, subText: sub, accent, dur: kind === 'parry' ? 620 : 840 });
      return;
    }
    const root = document.getElementById('cutin-root');
    if (!root) return;
    root.innerHTML = `<div class="slash-cutin ${kind}"><div class="slash-cutin-title">${esc(title)}</div><div class="slash-cutin-sub">${esc(sub)}</div></div>`;
    root.classList.remove('hidden');
    if (cutinTimer) clearTimeout(cutinTimer);
    cutinTimer = setTimeout(hideCutin, 860);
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

  function getCardForgeTier(cardId) {
    const lvl = Math.max(0, Math.min(4, (state.cardForge && state.cardForge[cardId]) || 0));
    return (DATA.CARD_FORGE_TIERS && DATA.CARD_FORGE_TIERS[lvl]) || { lvl: 0, id: 'raw', name: 'Sin templar', vi: 'Thẻ Thô', icon: '', color: '#6e5f4d', atkMult: 1.0, coinMult: 1.0, ingotId: null, ingotQty: 0, dong: 0 };
  }

  function getNextCardForgeTier(cardId) {
    const cur = getCardForgeTier(cardId);
    if (!DATA.CARD_FORGE_TIERS || cur.lvl >= DATA.CARD_FORGE_TIERS.length - 1) return null;
    return DATA.CARD_FORGE_TIERS[cur.lvl + 1];
  }

  function canForgeCard(cardId) {
    if (!state.cards[cardId]) return false;
    const next = getNextCardForgeTier(cardId);
    if (!next) return false;
    const haveIngot = next.ingotId ? (state.materials[next.ingotId] || 0) : 0;
    return haveIngot >= (next.ingotQty || 0) && state.dong >= (next.dong || 0);
  }

  function getRecipeTier(recipeId) {
    const tiers = DATA.RECIPE_TIERS || [{ lvl: 1, id: 'copper', name: 'Cobre', icon: '🥉', mult: 1.0, usesNeed: 2, wCost: 90, dCost: 180, eCost: 10, ingotId: 'ingot_copper', ingotQty: 1, postureExtra: 0, coinMult: 1.0 }];
    const lvl = Math.max(1, Math.min(tiers.length, (state.recipeLevels && state.recipeLevels[recipeId]) || 1));
    const cur = tiers[lvl - 1];
    const next = lvl < tiers.length ? tiers[lvl] : null;
    const xp = (state.recipeXp && state.recipeXp[recipeId]) || 0;
    return { lvl, cur, next, xp, maxed: !next };
  }

  function grantRecipeMasteryXp(recipeId) {
    if (!recipeId) return;
    if (!state.recipeXp) state.recipeXp = {};
    state.recipeXp[recipeId] = (state.recipeXp[recipeId] || 0) + 1;
    const info = getRecipeTier(recipeId);
    if (info.next && state.recipeXp[recipeId] === info.cur.usesNeed) {
      const r = RECIPES_MAP[recipeId];
      toast(`⭐ «${r ? r.vi : recipeId}» lista para subir a ${info.next.name} en Frases`);
    }
  }

  function canUpgradeRecipe(recipeId) {
    if (!state.discoveredRecipes.includes(recipeId)) return false;
    const info = getRecipeTier(recipeId);
    if (info.maxed) return false;
    const c = info.cur;
    const haveIngot = c.ingotId ? (state.materials[c.ingotId] || 0) : 0;
    return info.xp >= c.usesNeed && state.wisdom >= c.wCost && state.dong >= c.dCost && state.essence >= c.eCost && haveIngot >= (c.ingotQty || 0);
  }

  function upgradeRecipeManual(recipeId) {
    if (!canUpgradeRecipe(recipeId)) return false;
    const info = getRecipeTier(recipeId);
    const c = info.cur;
    state.wisdom -= c.wCost;
    state.dong -= c.dCost;
    state.essence -= c.eCost;
    if (c.ingotId && c.ingotQty) {
      state.materials[c.ingotId] = Math.max(0, (state.materials[c.ingotId] || 0) - c.ingotQty);
    }
    recordQuestProgress('spend', c.dCost);
    const newLvl = info.lvl + 1;
    state.recipeLevels[recipeId] = newLvl;
    const nextTier = info.next;
    let skinUnlocked = '';
    if (newLvl >= 4 && !state.gacha.cosmetics.includes('skin_gold_master')) {
      state.gacha.cosmetics.push('skin_gold_master');
      skinUnlocked = ' · ¡Skin Oro Maestro desbloqueada!';
    } else if (newLvl >= 5 && !state.gacha.cosmetics.includes('skin_platinum_master')) {
      state.gacha.cosmetics.push('skin_platinum_master');
      skinUnlocked = ' · ¡Skin Platino Imperial desbloqueada!';
    } else if (newLvl >= 6 && !state.gacha.cosmetics.includes('skin_diamond_master')) {
      state.gacha.cosmetics.push('skin_diamond_master');
      skinUnlocked = ' · ¡Skin Diamante Maestro desbloqueada!';
    }
    playSfx('gong');
    FX.confetti(44);
    FX.speedlines({ cx: 0.5, cy: 0.45, color: '#fff8d6', accent: '#ffd24c', count: 36, dur: 520 });
    persist();
    updateHud();
    const r = RECIPES_MAP[recipeId];
    toast(`${nextTier.icon} ¡«${r ? r.vi : recipeId}» subió a ${nextTier.name} (×${nextTier.mult})!${skinUnlocked}`);
    return true;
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
    const starMult = Math.pow(1.22, star - 1);
    const ft = getCardForgeTier(cardId);
    return Math.round(card.basePower * (1 + (lvl - 1) * 0.13) * starMult * ft.atkMult);
  }

  function getCardCoinYield(cardId) {
    if (!state.cards[cardId]) return 0;
    const lvl = state.cards[cardId] || 1;
    const star = state.cardStars[cardId] || 1;
    const relicMult = 1 + (state.relics.luckyCoin || 0) * 0.25;
    const vb = getVillageBonuses();
    const ft = getCardForgeTier(cardId);
    return Math.max(2, Math.round((1 + star * 1.6 + lvl * 0.45) * relicMult * vb.cardCoinMult * ft.coinMult));
  }

  function getMergeCost(cardId) {
    const card = CARDS_MAP[cardId];
    const star = state.cardStars[cardId] || 1;
    let ingotId = null;
    let ingotQty = 0;
    if (star === 2) { ingotId = 'ingot_copper'; ingotQty = 1; }
    else if (star === 3) { ingotId = 'ingot_silver'; ingotQty = 1; }
    else if (star === 4) { ingotId = 'ingot_gold'; ingotQty = 1; }
    const copyTable = [3, 6, 10, 15];
    const dongTable = [120, 320, 760, 1650];
    return {
      star,
      maxed: star >= 5,
      copiesNeeded: copyTable[Math.min(3, Math.max(0, star - 1))],
      dongCost: dongTable[Math.min(3, Math.max(0, star - 1))] * card.tier,
      ingotId,
      ingotQty: star === 4 ? 2 : (ingotId ? 1 : 0),
    };
  }

  function canMergeCard(cardId) {
    if (!state.cards[cardId]) return false;
    const mc = getMergeCost(cardId);
    if (mc.maxed) return false;
    const copies = state.cardCopies[cardId] || 0;
    const haveIngot = mc.ingotId ? (state.materials[mc.ingotId] || 0) : 0;
    return copies >= mc.copiesNeeded && state.dong >= mc.dongCost && haveIngot >= mc.ingotQty;
  }

  function getRelicCost(relic) {
    const lvl = state.relics[relic.id] || 0;
    return {
      dong: Math.round(relic.baseDong * Math.pow(1.9, lvl)),
      essence: Math.round(relic.baseEss * Math.pow(1.75, lvl)),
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
      wisdom: Math.round(45 * Math.pow(1.74, lvl - 1)),
      essence: Math.round(5 * Math.pow(1.52, lvl - 1)),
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
    const noAids = !!opts.noAids;
    const lvl = state.cards[card.id] || 0;
    const star = state.cardStars[card.id] || 1;
    const copies = state.cardCopies[card.id] || 0;
    const mc = getMergeCost(card.id);
    const mergeReady = unlocked && !inBattle && canMergeCard(card.id);
    const type = DATA.TYPES[card.type];
    const selectedIdx = opts.selectedIdx != null ? opts.selectedIdx : -1;
    const hideHint = !!opts.hideHint || noAids;
    const isBorrowed = inBattle && !unlocked;
    const isLantern = !!opts.lanternHighlight;
    const isWeak = !!opts.weakHit && !noAids;
    const isFav = state.favCardId === card.id;
    const isElim = !!opts.eliminated;
    const isFoil = unlocked && star >= 2;
    const dealIdx = opts.dealIdx;
    const fanRot = opts.fanIdx != null ? ((opts.fanIdx % 3) - 1) * 1.45 : 0;

    if (noAids) {
      const noAidsCls = [
        'v-card tcg-card card-no-aids',
        selectedIdx >= 0 ? 'selected' : '',
        isLantern ? 'lantern-glow' : '',
        isElim ? 'eliminated' : '',
        dealIdx != null ? 'card-deal-in' : '',
      ].filter(Boolean).join(' ');
      const noAidsStyle = `--fan-rot:${fanRot}deg;${dealIdx != null ? `--deal-i:${dealIdx};` : ''}`;
      return `<button type="button" class="${noAidsCls}" style="${noAidsStyle}" data-card-id="${esc(card.id)}" ${opts.disabled || isElim ? 'disabled' : ''}>
        ${selectedIdx >= 0 ? `<span class="vc-order-badge">${selectedIdx + 1}</span>` : ''}
        <img class="vc-blank-bg" src="assets/images/card_master_blank.webp" alt="" aria-hidden="true" />
        <div class="vc-blank-content">
          <div class="vc-vi">${esc(card.vi)}</div>
        </div>
        <span class="vc-noaids-pwr">⚔ ${getCardPower(card.id, true)}</span>
      </button>`;
    }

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
      ? 'background:linear-gradient(90deg, #4b697c, #2f4b5e)'
      : unlocked
        ? `background:linear-gradient(90deg, ${type.color}, ${type.color}cc)`
        : 'background:linear-gradient(90deg, #625c50, #464138)';

    const showCopyBar = !inBattle && unlocked;
    const copyPct = mc.maxed ? 100 : Math.min(100, Math.round((copies / mc.copiesNeeded) * 100));
    const styleVars = `--card-accent:${type.color};--card-bg:${type.bg};--fan-rot:${fanRot}deg;${dealIdx != null ? `--deal-i:${dealIdx};` : ''}`;
    const mainToneId = card.tones && card.tones[0] ? card.tones[0] : 'ngang';
    const mainTone = DATA.TONES[mainToneId];
    const toneWaveSvg = mainTone
      ? `<svg class="vc-tone-wave" viewBox="0 0 60 36" aria-hidden="true"><polyline points="${mainTone.points}" fill="none" stroke="${mainTone.color}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      : '';

    return `<button type="button" class="v-card tcg-card ${extraCls}" data-type="${esc(card.type)}" style="${styleVars}" data-card-id="${esc(card.id)}" ${opts.disabled || isElim ? 'disabled' : ''}>
      ${selectedIdx >= 0 ? `<span class="vc-order-badge">${selectedIdx + 1}</span>` : ''}
      ${mergeReady ? `<span class="merge-badge">⬆ FUSIONAR</span>` : ''}
      <div class="vc-strip" style="${stripBg}">
        <span class="vc-strip-left"><span class="vc-gem">${isFav ? '⭐' : type.icon}</span><span class="vc-type-lbl">${esc(type.name)}</span>${isWeak ? '<span class="weak-dot">×1.3</span>' : ''}</span>
        <span class="vc-stars" title="${unlocked ? `Rango ${star}/5` : `Tier ${card.tier}`}">${isBorrowed ? 'Prestada' : unlocked ? `${starsStr}${inBattle ? ` Nv.${lvl}` : ''}` : `T${card.tier}`}</span>
      </div>
      <div class="vc-body">
        <div class="vc-art-box">
          <img class="vc-art-img" src="assets/images/cards/${esc(card.id)}.webp" alt="${esc(card.spoken)}" loading="lazy" />
          <div class="vc-art-text">
            <div class="vc-vi">${opts.themeGym && !noAids ? highlightThemeText(card.vi, opts.themeGym, noAids) : esc(card.vi)}</div>
            ${toneWaveSvg}
          </div>
        </div>
        <div class="vc-plate">
          <div class="vc-hint ${hideHint ? 'masked' : ''}">${esc(hintText)}</div>
          ${!hideHint && (unlocked || inBattle) && card.phonetic ? `<div class="vc-phon" title="${esc(card.phonetic)}">🗣 ${esc(inBattle ? card.phonetic.split('(')[0].trim() : card.phonetic)}</div>` : ''}
          ${showCopyBar ? `<div class="copy-bar-wrap">
            <div class="copy-bar-track"><div class="copy-bar-fill" style="width:${copyPct}%"></div></div>
            <div class="copy-bar-txt"><span>Nv.${lvl} · +${getCardCoinYield(card.id)}₫</span><span>${mc.maxed ? 'MAX ★' : `${copies}/${mc.copiesNeeded}`}</span></div>
          </div>` : ''}
        </div>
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
  let activeSubmapId = null; // null | 'lan'..'bao' | 'league'
  let selectedStageId = null;
  let deckFilter = 'all';
  let labSlots = [];
  let labFeedback = null;
  let lastPracticeCard = null;
  let feverCount = 0;
  let feverExpiresAt = 0;
  let feverTimer = null;
  let dojoQuiz = null;
  let dojoSubTab = 'map';
  let selectedBuildingId = 'scrolls';
  let battle = null; // Active battle state object
  let battleTickId = null;
  let battleMounted = false;
  let lastHud = { wisdom: -1, dong: -1, essence: -1 };
  let lastAtbTickStep = -1;

  function getVisitedRegionIds() {
    const order = DATA.GYMS.map((g) => g.id);
    const set = new Set(['lan', ...(Array.isArray(state.visitedRegions) ? state.visitedRegions : [])]);
    return order.filter((id) => set.has(id) && SUBMAPS_MAP[id]);
  }

  function markRegionVisited(regionId) {
    if (!regionId || !SUBMAPS_MAP[regionId]) return;
    if (!Array.isArray(state.visitedRegions)) state.visitedRegions = ['lan'];
    if (!state.visitedRegions.includes(regionId)) {
      state.visitedRegions.push(regionId);
      persist();
    }
  }

  function getTournamentPool() {
    const visitedIds = getVisitedRegionIds();
    const encounters = [];
    const cardSet = new Set(Object.keys(state.cards || {}));
    const recSet = new Set();
    const trapSet = new Set();

    visitedIds.forEach((rid) => {
      const sm = SUBMAPS_MAP[rid];
      if (!sm) return;
      (sm.reviewCards || []).forEach((id) => { if (CARDS_MAP[id]) cardSet.add(id); });
      (sm.reviewRecipes || []).forEach((id) => { if (RECIPES_MAP[id]) recSet.add(id); });
      if (sm.delicateTopic && Array.isArray(sm.delicateTopic.trapIds)) {
        sm.delicateTopic.trapIds.forEach((id) => { if (TRAPS_MAP[id]) trapSet.add(id); });
      }
      (sm.stages || []).forEach((st) => {
        if (st.kind === 'gym') {
          const g = GYMS_MAP[st.gymRef || st.id];
          if (g) {
            encounters.push({ ...g, kind: 'gym', regionId: rid });
            (g.allowedCards || []).forEach((id) => { if (CARDS_MAP[id]) cardSet.add(id); });
            (g.allowedRecipes || []).forEach((id) => { if (RECIPES_MAP[id]) recSet.add(id); });
            (g.focusTraps || []).forEach((id) => { if (TRAPS_MAP[id]) trapSet.add(id); });
          }
        } else {
          encounters.push({ ...st, regionId: rid });
          (st.allowedCards || []).forEach((id) => { if (CARDS_MAP[id]) cardSet.add(id); });
          (st.allowedRecipes || []).forEach((id) => { if (RECIPES_MAP[id]) recSet.add(id); });
          (st.focusTraps || []).forEach((id) => { if (TRAPS_MAP[id]) trapSet.add(id); });
        }
      });
    });

    if (isLeagueUnlocked() && state.visitedLeague) {
      (DATA.LEAGUE_BOSSES || []).forEach((lb) => {
        encounters.push({ ...lb, kind: 'league', regionId: lb.regionId || 'bao' });
      });
    }

    return {
      visitedIds,
      encounters: encounters.length ? encounters : [{ ...DATA.GYMS[0], kind: 'gym', regionId: 'lan' }],
      allowedCards: [...cardSet].filter((id) => CARDS_MAP[id]),
      allowedRecipes: [...recSet].filter((id) => RECIPES_MAP[id]),
      focusTraps: [...trapSet].filter((id) => TRAPS_MAP[id]),
    };
  }

  function buildTournamentWaveEncounter(wave = 1, prevId = null) {
    const pool = getTournamentPool();
    const wc = DATA.getEndlessWaveConfig ? DATA.getEndlessWaveConfig(wave) : null;
    let candidates = pool.encounters.filter((e) => (wave >= 5 ? true : e.kind !== 'league'));
    if (!candidates.length) candidates = pool.encounters;
    if (candidates.length > 1 && prevId) {
      const filtered = candidates.filter((e) => e.id !== prevId);
      if (filtered.length) candidates = filtered;
    }
    const pick = candidates[Math.floor(Math.random() * candidates.length)] || candidates[0];
    const role = pick.kind || (pick.isLeague ? 'league' : 'gym');
    const isBossRole = role === 'gym' || role === 'league';
    const useNoAids = (wc && wc.noAids) || (wave >= 4 && isBossRole);
    const tierCap = wc ? wc.cardTierCap : 6;
    const cappedCards = pool.allowedCards.filter((id) => (CARDS_MAP[id]?.tier || 1) <= tierCap);
    const allowedCards = cappedCards.length >= 6 ? cappedCards : (pool.allowedCards.length ? pool.allowedCards : (pick.allowedCards || []));
    const allowedRecipes = (pool.allowedRecipes.length ? pool.allowedRecipes : (pick.allowedRecipes || [])).filter((id) => {
      const r = RECIPES_MAP[id];
      if (!r) return false;
      if (wave < 5 && r.cards.length >= 4) return false;
      return true;
    });
    return {
      ...pick,
      allowedCards,
      allowedRecipes: allowedRecipes.length ? allowedRecipes : (pool.allowedRecipes || pick.allowedRecipes || []),
      focusTraps: role === 'specialist' && pick.focusTraps && pick.focusTraps.length ? pick.focusTraps : pool.focusTraps,
      trapRate: Math.max(0.32, pick.trapRate || 0.32),
      atbSec: wc ? wc.atbSec : (pick.atbSec || 14),
      clashSec: wc ? wc.clashSec : (pick.clashSec || 3.6),
      noAids: useNoAids,
      hideHints: useNoAids,
      tournamentRole: role,
      isWaveBoss: !!(wc && wc.isBossWave),
      waveConfig: wc,
    };
  }

  function resolveEncounter(encounterId, mode = 'gym') {
    if (mode === 'endless') return buildTournamentWaveEncounter(1, null);
    if (mode === 'subboss') return SUBBOSS_MAP[encounterId] || null;
    if (mode === 'specialist') return SPECIALIST_MAP[encounterId] || null;
    if (mode === 'league') return LEAGUE_MAP[encounterId] || LEAGUE_MAP[`league_${encounterId}`] || null;
    return GYMS_MAP[encounterId] || null;
  }

  function getActiveEncounter() {
    if (!battle) return DATA.GYMS[0];
    if (battle.encounter) return battle.encounter;
    return resolveEncounter(battle.gymId, battle.mode) || GYMS_MAP[battle.gymId] || DATA.GYMS[0];
  }

  function isSubmapStageUnlocked(submap, stageIdx) {
    if (!submap) return false;
    const regionIdx = DATA.GYMS.findIndex((g) => g.id === submap.id);
    if (regionIdx < 0) return false;
    const regionGate = getGymGateStatus(DATA.GYMS[regionIdx], regionIdx);
    if (!regionGate.unlocked) return false;
    // Retrocompatible: already earned the badge -> all stages open
    if (state.badges.includes(submap.id)) return true;
    if (stageIdx === 0) return true;
    const prev = submap.stages[stageIdx - 1];
    if (!prev) return true;
    if (prev.kind === 'subboss') return (state.subbossWins[prev.id] || 0) >= 1;
    if (prev.kind === 'specialist') return (state.specialistWins[prev.id] || 0) >= 1;
    return state.badges.includes(prev.id);
  }

  function getSubmapProgress(submap) {
    if (!submap) return { done: 0, total: 4 };
    let done = 0;
    submap.stages.forEach((st) => {
      if (st.kind === 'subboss' && (state.subbossWins[st.id] || 0) >= 1) done += 1;
      else if (st.kind === 'specialist' && (state.specialistWins[st.id] || 0) >= 1) done += 1;
      else if (st.kind === 'gym' && state.badges.includes(st.gymRef || st.id)) done += 1;
    });
    return { done, total: submap.stages.length };
  }

  function isLeagueUnlocked() {
    return (state.badges || []).length >= 6;
  }

  function markMissedCard(cardId) {
    if (!cardId || !CARDS_MAP[cardId]) return;
    state.missedCards = state.missedCards || {};
    state.missedCards[cardId] = (state.missedCards[cardId] || 0) + 1;
  }

  function clearMissedCard(cardId) {
    if (!cardId || !state.missedCards) return;
    delete state.missedCards[cardId];
  }

  function isBattleLocked() {
    return !battle
      || !!battle.finished
      || battle.phase !== 'player'
      || !!battle.busyAction
      || !!battle.cinemaOpen
      || !!battle.vsIntroOpen
      || !!battle.choosingBlessing;
  }

  function stopBattleTicker() {
    if (battleTickId) {
      clearInterval(battleTickId);
      battleTickId = null;
    }
    if (battle && battle.autoNextTimer) {
      clearTimeout(battle.autoNextTimer);
      battle.autoNextTimer = null;
    }
    if (battle && battle.npcResolveTimer) {
      clearTimeout(battle.npcResolveTimer);
      battle.npcResolveTimer = null;
    }
    if (battle && battle.diceTimer) {
      clearTimeout(battle.diceTimer);
      battle.diceTimer = null;
    }
    if (battle && Array.isArray(battle.enemyTurnTimers)) {
      battle.enemyTurnTimers.forEach((tid) => clearTimeout(tid));
      battle.enemyTurnTimers = [];
    }
    const throwStage = document.getElementById('npc-throw-stage');
    if (throwStage) throwStage.innerHTML = '';
    const diceStage = document.getElementById('dice-stage-overlay');
    if (diceStage) { diceStage.innerHTML = ''; diceStage.classList.add('hidden'); }
    clearBossSpeech();
    stopClashHum();
    FX.stopClash();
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
    if (rEl) { const tName = getEquippedTitleName(); rEl.textContent = `${tName ? tName : getRankName()} · ${state.badges.length}/6`; }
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
      FX.detachArena();
      hideCutin();
      stopBattleTicker();
      if (battle && !battle.finished) {
        battle.busyAction = false;
        battle.cinemaOpen = false;
        battle.vsIntroOpen = false;
        if (battle.phase === 'clash' && battle.clash && !battle.clash.resolved) {
          battle.clash.remainingMs = Math.max(1200, battle.clash.durMs - Math.max(0, Date.now() - battle.clash.startedAt));
        }
      }
      battleMounted = false;
    }
    currentTab = tab;
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    render();
    if (tab === 'battle' && battle && !battle.finished) {
      if (battle.phase === 'clash' && battle.clash && !battle.clash.resolved) {
        battle.clash.startedAt = Date.now();
        battle.clash.durMs = battle.clash.remainingMs || battle.clash.durMs;
        FX.startClash(0.52);
      }
      startBattleTicker();
    }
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
        <div style="display:flex;align-items:center;gap:10px;min-width:0">
          <img class="modal-card-art" src="assets/images/cards/${esc(card.id)}.webp" alt="${esc(card.spoken)}" />
          <div style="min-width:0">
            <span class="vc-type" style="background:${type.bg};color:${type.color}">${type.icon} ${esc(type.name)} · Tier ${card.tier}</span>
            <h2 class="modal-vi" style="margin-top:3px">${esc(card.vi)} ${unlocked ? `<span style="color:#d89617;font-size:17px">${'★'.repeat(star)}</span>` : ''}</h2>
            <div style="font-size:11.5px;color:#0a543d;margin-top:2px">🗣 <strong>${esc(card.phonetic)}</strong></div>
          </div>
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
          ${(() => {
            const ft = getCardForgeTier(cardId);
            const nextFt = getNextCardForgeTier(cardId);
            const canForge = canForgeCard(cardId);
            const ingObj = nextFt && nextFt.ingotId ? MATERIALS_MAP[nextFt.ingotId] : null;
            const haveIng = nextFt && nextFt.ingotId ? (state.materials[nextFt.ingotId] || 0) : 0;
            const mergeIngObj = mc.ingotId ? MATERIALS_MAP[mc.ingotId] : null;
            const mergeHaveIng = mc.ingotId ? (state.materials[mc.ingotId] || 0) : 0;
            return `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                <div>
                  <div style="font-size:12px;font-weight:800">Rango ${'★'.repeat(star)} (${star}/5) · ${mc.maxed ? '¡Máximo!' : `${copies}/${mc.copiesNeeded} copias`}</div>
                  <div style="font-size:11px;color:#4f3e2d">${mc.maxed ? `Rinde +${getCardCoinYield(cardId)} ₫ por golpe` : `Fusionar: ${mc.copiesNeeded} cop. + ${mc.dongCost} ₫${mergeIngObj ? ` + ${mc.ingotQty} ${mergeIngObj.name} (${mergeHaveIng}/${mc.ingotQty})` : ''} (×1.22 ⚔)`}</div>
                </div>
                <button type="button" class="btn ${canMerge ? 'btn-arcade' : 'btn-soft'} btn-sm" id="btn-merge-card" ${canMerge ? '' : 'disabled'}>
                  ${mc.maxed ? 'MAX' : '⚡ Fusionar'}
                </button>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                <div>
                  <div style="font-size:12px;font-weight:800">Nivel ${lvl}/10 · ⚔ ${getCardPower(cardId)} · +${getCardCoinYield(cardId)}₫</div>
                  <div style="font-size:11px;color:#4f3e2d">${lvl >= 10 ? '¡Nivel máximo!' : `Mejorar: ${upgCost.wisdom} ✦ + ${upgCost.essence} ◈`}</div>
                </div>
                <button type="button" class="btn btn-gold btn-sm" id="btn-upgrade-card" ${canUpgrade ? '' : 'disabled'}>
                  ${lvl >= 10 ? 'Máx.' : 'Subir Nivel'}
                </button>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:6px;border-top:1px dashed #d3be96">
                <div>
                  <div style="font-size:12px;font-weight:800">${ft.icon ? `${ft.icon} ` : '🔥 '}${esc(ft.name)} <span style="font-size:10px;color:#6e5235">(${esc(ft.vi)})</span></div>
                  <div style="font-size:11px;color:#4f3e2d">${nextFt ? `Siguiente: ${esc(nextFt.name)} (${Math.round((nextFt.atkMult - 1) * 100)}% ⚔ / +${Math.round((nextFt.coinMult - 1) * 100)}% ₫) · ${nextFt.ingotQty} ${ingObj ? ingObj.name : ''} (${haveIng}/${nextFt.ingotQty}) + ${nextFt.dong} ₫` : '¡Templado Diamante máximo!'}</div>
                </div>
                <button type="button" class="btn ${canForge ? 'btn-arcade' : 'btn-soft'} btn-sm" id="btn-forge-card" ${canForge ? '' : 'disabled'}>
                  ${nextFt ? '🔥 Templar' : 'MAX'}
                </button>
              </div>
            `;
          })()}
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
        if (mc.ingotId && mc.ingotQty) {
          state.materials[mc.ingotId] = Math.max(0, (state.materials[mc.ingotId] || 0) - mc.ingotQty);
        }
        recordQuestProgress('spend', mc.dongCost);
        state.cardStars[cardId] = star + 1;
        state.stats.mergesDone = (state.stats.mergesDone || 0) + 1;
        persist();
        updateHud();
        showMergeCeremony(cardId, oldPwr, getCardPower(cardId), oldYield, getCardCoinYield(cardId), star + 1);
      };
    }

    const forgeBtn = document.getElementById('btn-forge-card');
    if (forgeBtn) {
      forgeBtn.onclick = () => {
        if (!canForgeCard(cardId)) return;
        const nextFt = getNextCardForgeTier(cardId);
        if (!nextFt) return;
        if (nextFt.ingotId && nextFt.ingotQty) {
          state.materials[nextFt.ingotId] = Math.max(0, (state.materials[nextFt.ingotId] || 0) - nextFt.ingotQty);
        }
        state.dong -= nextFt.dong;
        recordQuestProgress('spend', nextFt.dong);
        if (!state.cardForge) state.cardForge = {};
        state.cardForge[cardId] = nextFt.lvl;
        playSfx('gong');
        FX.confetti(34);
        persist();
        updateHud();
        toast(`${nextFt.icon} ¡«${card.vi}» templada a ${nextFt.name}!`);
        showCardModal(cardId);
        if (currentTab === 'deck') render();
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

  // ---------------- BATTLE ENGINE (v6.0 Duelo Sakuga: Aliento, Postura & Choque) ----------------
  function getActiveWeakType(gym) {
    if (battle && battle.phase2Active && gym.phase2WeakType) return gym.phase2WeakType;
    return gym.weakType;
  }

  function animateSpriteHit(id, fromPlayer = false) {
    const el = document.getElementById(id);
    if (!el) return;
    const dir = fromPlayer ? -1 : 1;
    FX.animateEl(el, [
      { transform: 'translate3d(0,0,0) scale(1)', filter: 'brightness(2.4) saturate(0.25)' },
      { transform: `translate3d(${dir * 12}px,-4px,0) scale(0.92)`, filter: 'brightness(1.5)' },
      { transform: `translate3d(${dir * -5}px,2px,0) scale(1.03)`, filter: 'brightness(1)' },
      { transform: 'translate3d(0,0,0) scale(1)', filter: 'brightness(1)' },
    ], { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  }

  function animateSpriteLunge(id, isPlayer = true) {
    const el = document.getElementById(id);
    if (!el) return;
    const dx = isPlayer ? 22 : -22;
    const dy = isPlayer ? -14 : 14;
    FX.animateEl(el, [
      { transform: 'translate3d(0,0,0) scale(1)' },
      { transform: `translate3d(${dx * -0.25}px,${dy * -0.25}px,0) scale(0.94)` },
      { transform: `translate3d(${dx}px,${dy}px,0) scale(1.08)` },
      { transform: 'translate3d(0,0,0) scale(1)' },
    ], { duration: 280, easing: 'cubic-bezier(0.22, 1.35, 0.36, 1)' });
  }

  function logTurnEntry(entry) {
    if (!battle || !entry || !entry.vi) return;
    const exists = battle.turnLog.find((x) => x.vi === entry.vi);
    if (exists) {
      if (entry.missed) exists.missed = true;
      return;
    }
    battle.turnLog.unshift({
      vi: entry.vi,
      es: entry.es || '',
      audio: entry.audio || '',
      tone: entry.tone || null,
      missed: !!entry.missed,
    });
    if (battle.turnLog.length > 12) battle.turnLog.pop();
  }

  function computeToneSynergy(playedIds) {
    const counts = {};
    playedIds.forEach((cid) => {
      const c = CARDS_MAP[cid];
      if (!c || !Array.isArray(c.tones)) return;
      c.tones.forEach((t) => { counts[t] = (counts[t] || 0) + 1; });
    });
    const inTurnCounts = {};
    (battle ? battle.tonesUsedInExchange : []).forEach((t) => {
      inTurnCounts[t] = (inTurnCounts[t] || 0) + 1;
    });
    let matchedTone = null;
    for (const t of Object.keys(counts)) {
      if (counts[t] >= 2 || (inTurnCounts[t] && inTurnCounts[t] >= 1)) {
        matchedTone = t;
        break;
      }
    }
    return matchedTone;
  }

  function getHandSharedTone() {
    if (!battle || !battle.hand) return null;
    const map = {};
    for (const cid of battle.hand) {
      const c = CARDS_MAP[cid];
      if (!c) continue;
      for (const t of new Set(c.tones || [])) {
        map[t] = (map[t] || 0) + 1;
        if (map[t] >= 2) return t;
      }
    }
    return null;
  }

  // ---------------- v9.0 DICE, CHAOS, COMBOS & ENEMY POTENTIALS ENGINE ----------------
  function getPlayerEquippedDice() {
    const ds = state.dice || { slotsUnlocked: 1, owned: [{ uid: 'd_starter', type: 'dice_bamboo', upg: 0 }], equipped: ['d_starter'] };
    const ownedMap = Object.fromEntries((ds.owned || []).map((d) => [d.uid, d]));
    const list = (ds.equipped || []).slice(0, ds.slotsUnlocked || 1)
      .map((uid) => ownedMap[uid])
      .filter((d) => d && DICE_TYPES_MAP[d.type])
      .map((d) => ({ ...d, def: DICE_TYPES_MAP[d.type] }));
    if (!list.length) {
      const def = DICE_TYPES_MAP.dice_bamboo || DATA.DICE_TYPES[0];
      return [{ uid: 'd_starter', type: def.id, upg: 0, def }];
    }
    return list;
  }

  function getEnemyCombatProfile(gym, mode = 'gym', wave = 1) {
    if (mode === 'endless' && DATA.getEndlessWaveConfig) {
      const wc = DATA.getEndlessWaveConfig(wave);
      return {
        dice: (wc.dice || []).map((d) => ({ type: d.type, upg: d.upg || 0, def: DICE_TYPES_MAP[d.type] || DATA.DICE_TYPES[0] })),
        potentials: [...(wc.potentials || [])],
        waveConfig: wc,
      };
    }
    const lo = (DATA.ENEMY_DICE_LOADOUTS && DATA.ENEMY_DICE_LOADOUTS[gym && gym.id]) || { dice: [{ type: 'dice_bamboo', upg: 0 }], potentials: [] };
    return {
      dice: (lo.dice || []).map((d) => ({ type: d.type, upg: d.upg || 0, def: DICE_TYPES_MAP[d.type] || DATA.DICE_TYPES[0] })),
      potentials: [...(lo.potentials || [])],
      waveConfig: null,
    };
  }

  function hasEnemyPotential(potId) {
    return !!(battle && Array.isArray(battle.enemyPotentials) && battle.enemyPotentials.includes(potId));
  }

  function formatDiceSummary(diceArr) {
    if (!Array.isArray(diceArr) || !diceArr.length) return '1× Bambú';
    const first = diceArr[0];
    const def = first.def || DICE_TYPES_MAP[first.type];
    const shortName = def ? def.name.replace('Dado de ', '').replace('Dado ', '').replace(' Imperial', '') : 'Bambú';
    const allSame = diceArr.every((d) => d.type === first.type && (d.upg || 0) === (first.upg || 0));
    if (allSame) return `${diceArr.length}× ${shortName}${first.upg ? ` +${first.upg}` : ''}`;
    return `${diceArr.length}× Mix`;
  }

  function renderBossLoadoutChips(gym, mode = 'gym') {
    const prof = getEnemyCombatProfile(gym, mode, 1);
    const potHtml = prof.potentials.map((pid) => {
      const pot = ENEMY_POTENTIALS_MAP[pid];
      if (!pot) return '';
      return `<span class="potential-chip" title="${esc(pot.name)} (${esc(pot.viName)}): ${esc(pot.desc)}">${pot.icon} ${esc(pot.name)}</span>`;
    }).join('');
    return `<div class="boss-loadout-row"><span class="potential-chip dice-chip">🎲 ${esc(formatDiceSummary(prof.dice))}</span>${potHtml}</div>`;
  }

  function evaluateDiceCombo(faces, unlockedSet) {
    const n = faces.length;
    if (n < 2) return null;
    const sorted = [...faces].sort((a, b) => a - b);
    const sum = faces.reduce((a, b) => a + b, 0);
    const counts = {};
    faces.forEach((f) => { counts[f] = (counts[f] || 0) + 1; });
    const hasPair = Object.values(counts).some((c) => c >= 2);
    const isUnlocked = (id) => {
      const def = DICE_COMBOS_MAP[id];
      if (!def) return false;
      if (def.alwaysActive) return true;
      return unlockedSet ? unlockedSet.has(id) : true;
    };

    // Priority: curse_666 -> curse_111 -> dragon_456 -> triple_mid -> straight_dragon -> seal_14 -> yin_yang -> pair_high -> pair_low -> lucky_seven
    if (n >= 3 && counts[6] >= 3) return DICE_COMBOS_MAP.curse_666;
    if (n >= 3 && counts[1] >= 3) return DICE_COMBOS_MAP.curse_111;
    if (n >= 3 && sorted[0] === 4 && sorted[1] === 5 && sorted[2] === 6 && isUnlocked('dragon_456')) return DICE_COMBOS_MAP.dragon_456;
    if (n >= 3 && [2, 3, 4, 5].some((v) => counts[v] >= 3) && isUnlocked('triple_mid')) return DICE_COMBOS_MAP.triple_mid;
    if (n >= 3 && sorted[1] === sorted[0] + 1 && sorted[2] === sorted[1] + 1 && isUnlocked('straight_dragon')) return DICE_COMBOS_MAP.straight_dragon;
    if (n >= 3 && (sum === 14 || sum === 15) && isUnlocked('seal_14')) return DICE_COMBOS_MAP.seal_14;
    if (n >= 3 && !Object.values(counts).some((c) => c >= 3) && (faces.every((f) => f % 2 === 0) || faces.every((f) => f % 2 === 1)) && isUnlocked('yin_yang')) return DICE_COMBOS_MAP.yin_yang;
    if (((counts[5] >= 2 || counts[6] >= 2) || (n === 2 && sum >= 11)) && isUnlocked('pair_high')) return DICE_COMBOS_MAP.pair_high;
    if (hasPair && isUnlocked('pair_low')) return DICE_COMBOS_MAP.pair_low;
    let hasSeven = false;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (faces[i] + faces[j] === 7) hasSeven = true;
    if (hasSeven && isUnlocked('lucky_seven')) return DICE_COMBOS_MAP.lucky_seven;
    return null;
  }

  function rollDicePool(diceList, opts = {}) {
    const vb = getVillageBonuses();
    const list = (diceList && diceList.length) ? diceList : getPlayerEquippedDice();
    const faces = [];
    let sumUpg = 0;
    let dmgBonus = 0, coinBonus = 0, defBonus = 0, odBonus = 0, fusionBonus = 0, critBonus = 0, highPosture = 0, curseWard = 0;
    list.forEach((item) => {
      const def = item.def || DICE_TYPES_MAP[item.type] || DATA.DICE_TYPES[0];
      const fArr = Array.isArray(def.faces) && def.faces.length === 6 ? def.faces : [1, 2, 3, 4, 5, 6];
      let f = fArr[Math.floor(Math.random() * 6)];
      if (opts.loadedDice && f === 1) f = 2;
      if (opts.compass) f = Math.min(6, f + 1);
      faces.push(f);
      const u = Number(item.upg || 0);
      sumUpg += u;
      if (def.dmgBonus) dmgBonus += def.dmgBonus + u * 0.01;
      if (def.coinBonus) coinBonus += def.coinBonus + u * 0.01;
      if (def.defBonus) defBonus += def.defBonus + u * 0.008;
      if (def.odBonus) odBonus += def.odBonus;
      if (def.fusionBonus) fusionBonus += def.fusionBonus + u * 0.015;
      if (def.critBonus) critBonus += def.critBonus + u * 0.02;
      if (def.highPosture && (f === 5 || f === 6)) highPosture += def.highPosture;
      if (def.curseWard) curseWard += def.curseWard;
    });
    if (!opts.isEnemy && vb.workshopCurseWard) curseWard += vb.workshopCurseWard;
    if (opts.guardActive) curseWard += 1;

    if (opts.dragonReroll && faces.length) {
      let minI = 0;
      for (let i = 1; i < faces.length; i++) if (faces[i] < faces[minI]) minI = i;
      const dDef = list[minI]?.def || DICE_TYPES_MAP[list[minI]?.type] || DATA.DICE_TYPES[0];
      const reroll = (dDef.faces || [1, 2, 3, 4, 5, 6])[Math.floor(Math.random() * 6)];
      if (reroll > faces[minI]) faces[minI] = reroll;
    }
    const avgFace = faces.reduce((a, b) => a + b, 0) / faces.length;
    const avgUpg = sumUpg / list.length;
    const effAvg = Math.max(1, Math.min(6, avgFace + (opts.confused ? -1 : 0)));
    const unlockedSet = opts.isEnemy
      ? null
      : new Set((state.dice && state.dice.unlockedCombos) || ['pair_low']);
    const combo = evaluateDiceCombo(faces, unlockedSet);

    let rawDiceMult = 0.75 + ((effAvg - 1) / 5) * 0.60 + avgUpg * 0.02 + (opts.isEnemy ? 0 : vb.dicePowerBonus);
    if (opts.imperialAura) rawDiceMult *= 1.10;
    let comboBonusMult = (combo && !combo.curse) ? (combo.bonusMult || 0) : 0;
    let diceMult = Math.max(0.60, Math.min(1.85, rawDiceMult + comboBonusMult));
    if (combo && combo.id === 'curse_111' && !opts.compass && !opts.curseImmune) diceMult = 0.60;

    let penaltyRoll = 0;
    let curseHpPct = 0;
    if (combo && combo.id === 'curse_666') {
      const rawPen = 1 + Math.floor(Math.random() * 6);
      penaltyRoll = Math.max(1, rawPen - curseWard);
      curseHpPct = penaltyRoll * 0.05;
    }

    const defMit = Math.min(0.32, ((effAvg - 1) / 5) * 0.25 + avgUpg * 0.014 + defBonus);
    return {
      dice: list,
      faces,
      avgFace,
      avgUpg,
      combo,
      diceMult,
      defMit,
      dmgBonus,
      coinBonus: coinBonus + (combo?.coinBonus || 0),
      odBonus: odBonus + (combo?.odBonus || 0),
      fusionBonus,
      critBonus,
      highPosture,
      penaltyRoll,
      curseHpPct,
      curseWard,
    };
  }

  function renderDiePipsSvg(face, pipColor = '#2a1606') {
    const f = Math.max(1, Math.min(6, Math.floor(face || 1)));
    const map = {
      1: [[50, 50]],
      2: [[28, 28], [72, 72]],
      3: [[28, 28], [50, 50], [72, 72]],
      4: [[28, 28], [72, 28], [28, 72], [72, 72]],
      5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
      6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
    };
    const circles = (map[f] || map[1]).map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="10.5" fill="${pipColor}" />`).join('');
    return `<svg viewBox="0 0 100 100" class="die-pips-svg" aria-hidden="true">${circles}</svg>`;
  }

  function playDiceSequence(opts, onDone) {
    const stage = document.getElementById('dice-stage-overlay');
    if (!battle || !stage) { if (onDone) onDone(); return; }
    const bRef = battle;
    if (battle.diceTimer) { clearTimeout(battle.diceTimer); battle.diceTimer = null; }
    const isChaos = !!opts.isChaos;
    const isCurse666 = !!(opts.roll && opts.roll.combo && opts.roll.combo.id === 'curse_666');
    const reduced = !!state.fxReduced;
    const isPosCombo = !!(opts.roll && opts.roll.combo && !opts.roll.combo.curse);
    const is111 = !!(opts.roll && opts.roll.combo && opts.roll.combo.id === 'curse_111');
    const tumbleMs = reduced ? 160 : isChaos ? 650 : isCurse666 ? 620 : is111 ? 520 : opts.compact ? 480 : isPosCombo ? 580 : 520;
    const holdMs = reduced ? 650 : isChaos ? 1350 : isCurse666 ? 2180 : is111 ? 1150 : opts.compact ? 1050 : isPosCombo ? 1350 : 950;
    const baseMs = tumbleMs + holdMs;
    let finishedDice = false;
    const closeDice = () => {
      if (finishedDice) return;
      finishedDice = true;
      if (battle && battle.diceTimer) { clearTimeout(battle.diceTimer); battle.diceTimer = null; }
      stage.classList.remove('can-skip');
      stage.onclick = null;
      stage.innerHTML = '';
      stage.classList.add('hidden');
      if (battle === bRef && onDone) onDone();
    };

    stage.classList.remove('hidden', 'can-skip');
    stage.onclick = null;
    playSfx(isCurse666 ? 'curse666' : 'diceRoll');

    const buildCube = (face, def, upg = 0, extraCls = '', idx = 0) => {
      const cls = def ? def.cssCls : 'die-chaos';
      const pip = def ? def.pipColor : '#fff4d6';
      const upgCls = upg >= 5 ? 'upg-5' : upg >= 3 ? 'upg-3' : '';
      return `<div class="die-cube ${cls} ${upgCls} ${extraCls}" style="--d-idx:${idx}">${renderDiePipsSvg(face, pip)}</div>`;
    };

    if (isChaos) {
      const fx = opts.chaosEffect || { face: 1, name: 'Caos', desc: '' };
      stage.innerHTML = `<div class="dice-stage-card is-chaos">
        <div class="dice-stage-title">🎲 DADO DEL CAOS · ${esc(fx.name)}</div>
        <div class="dice-cubes-row">${buildCube(fx.face, null, 0, 'die-chaos-big rolling', 0)}</div>
        <div class="dice-stage-sub">${esc(opts.sub || fx.desc)}</div>
      </div>`;
    } else if (opts.compact) {
      const eRoll = opts.enemyRoll;
      const pRoll = opts.playerRoll;
      const eCubes = eRoll ? eRoll.faces.map((f, i) => buildCube(f, eRoll.dice[i]?.def, eRoll.dice[i]?.upg || 0, 'die-sm rolling', i)).join('') : '';
      const pCubes = pRoll ? pRoll.faces.map((f, i) => buildCube(f, pRoll.dice[i]?.def, pRoll.dice[i]?.upg || 0, 'die-sm rolling', i)).join('') : '';
      stage.innerHTML = `<div class="dice-stage-card is-compact">
        <div class="dice-vs-row">
          <div class="dice-side"><span class="ds-lbl">Rival ×${(eRoll?.diceMult || 1).toFixed(2)}</span><div class="dice-cubes-row">${eCubes}</div></div>
          <span class="dice-vs-mid">⚔</span>
          <div class="dice-side"><span class="ds-lbl">🛡 -${Math.round((pRoll?.defMit || 0) * 100)}%</span><div class="dice-cubes-row">${pCubes}</div></div>
        </div>
        ${opts.sub ? `<div class="dice-stage-sub">${esc(opts.sub)}</div>` : ''}
      </div>`;
    } else {
      const r = opts.roll;
      const cubes = r.faces.map((f, i) => buildCube(f, r.dice[i]?.def, r.dice[i]?.upg || 0, isCurse666 ? 'die-curse-666 rolling' : 'rolling', i)).join('');
      const comboLbl = r.combo ? ` · ${r.combo.curse ? '💀 ' : '✨ '}${r.combo.name}` : '';
      const penHtml = isCurse666
        ? `<div class="die-penalty-drop">${buildCube(r.penaltyRoll, null, 0, 'die-chaos-big', 0)}<span>-${Math.round(r.curseHpPct * 100)}% HP MÁX</span></div>`
        : '';
      stage.innerHTML = `<div class="dice-stage-card ${isCurse666 ? 'is-curse' : r.combo && !r.combo.curse ? 'is-combo' : ''}">
        <div class="dice-stage-title">${esc(opts.title || '🎲 TIRADA')} · ×${r.diceMult.toFixed(2)}${esc(comboLbl)}</div>
        <div class="dice-cubes-row">${cubes}</div>
        ${penHtml}
        ${opts.sub ? `<div class="dice-stage-sub">${esc(opts.sub)}</div>` : ''}
      </div>`;
    }

    // Lock-in visual flash + tap-to-skip enabled strictly AFTER tumbling completes
    setTimeout(() => {
      if (battle !== bRef || finishedDice || !stage.isConnected) return;
      stage.querySelectorAll('.die-cube.rolling').forEach((el) => el.classList.remove('rolling'));
      stage.classList.add('can-skip');
      const cardEl = stage.querySelector('.dice-stage-card');
      if (cardEl && !cardEl.querySelector('.dice-skip-hint')) {
        const hint = document.createElement('div');
        hint.className = 'dice-skip-hint';
        hint.textContent = 'Toca para seguir ›';
        cardEl.appendChild(hint);
      }
      stage.onclick = () => closeDice();
    }, tumbleMs);

    battle.diceTimer = setTimeout(() => {
      closeDice();
    }, baseMs);
  }

  function applyEnemyCurseIfNeeded(gym, eRoll) {
    if (!battle || !eRoll || !eRoll.combo) return '';
    if (eRoll.combo.id === 'curse_666') {
      const penDmg = Math.max(1, Math.round(battle.enemyMaxHp * eRoll.curseHpPct));
      battle.prevEnemyPct = Math.round((battle.enemyHp / battle.enemyMaxHp) * 100);
      battle.enemyHp = Math.max(1, battle.enemyHp - penDmg);
      state.stats.curses666 = (state.stats.curses666 || 0) + 1;
      playSfx('curse666');
      return ` · 💀 6-6-6 Rival -${penDmg}`;
    }
    if (eRoll.combo.id === 'curse_111') {
      battle.enemyConfusedTurns = 1;
      state.stats.curses111 = (state.stats.curses111 || 0) + 1;
      return ' · 😵 Rival 1-1-1';
    }
    return '';
  }

  function startBattle(gymId, mode = 'gym') {
    const isEndless = mode === 'endless';
    const gym = resolveEncounter(gymId, mode);
    if (!gym) return;
    const regionId = gym.regionId || (DATA.SUBMAPS && SUBMAPS_MAP[gym.id] ? gym.id : 'lan');
    if (!isEndless && regionId) markRegionVisited(regionId);
    stopBattleTicker();
    hideCutin();
    battleMounted = false;
    const diff = DATA.DIFFICULTIES[state.difficulty] || DATA.DIFFICULTIES.desafio;
    const rates = computeRates();
    const hb = getHeroBonuses();
    const prof = getEnemyCombatProfile(gym, isEndless ? 'endless' : mode, 1);
    const hasDragonWard = prof.potentials.includes('dragon_ward');
    const playerMaxHp = Math.round((130 + state.badges.length * 22 + rates.maxHpBonus) * diff.hpMult * hb.hpMult * 1.30);
    const pMax = Math.min(8, (gym.postureMax || (gym.shield ? 5 : 3)) + (mode === 'subboss' ? 0 : 1) + (hasDragonWard ? 1 : 0));

    const rematchMult = mode === 'gym' ? (1 + Math.max(0, state.badges.length - gym.order) * 0.10) : (isEndless ? (prof.waveConfig ? prof.waveConfig.hpMult : 0.92) : 1.0);
    const pacingMult = mode === 'subboss' ? 2.35 : mode === 'specialist' ? 2.75 : mode === 'league' ? 2.40 : isEndless ? 2.10 : 3.30;
    const enemyMaxHp = Math.round(gym.hp * rematchMult * pacingMult);
    battle = {
      mode: isEndless ? 'endless' : mode,
      encounter: gym,
      regionId,
      noAids: !!gym.noAids,
      tournamentRegions: isEndless ? getVisitedRegionIds().length : 0,
      isLeague: mode === 'league' || !!gym.isLeague,
      wave: isEndless ? 1 : 0,
      endlessBlessings: { fusionMult: 1, atbAdd: 0, goldMult: 1, odMult: 1, extraEnergy: 0, clashAddSec: 0 },
      choosingBlessing: false,
      blessingChoices: [],
      gymId: gym.id,
      enemyHp: enemyMaxHp,
      enemyMaxHp,
      playerHp: playerMaxHp,
      playerMaxHp,
      phase: 'player', // 'player' | 'clash' | 'ko_seq'
      vsIntroOpen: true,
      cinemaOpen: false,
      energy: 2,
      maxEnergy: 4,
      turnEnergyStart: 2,
      nextBonusEnergy: 0,
      posture: pMax,
      maxPosture: pMax,
      breakStunned: false,
      mistCleared: false,
      guardActive: false,
      oneMoreUsed: false,
      tonesUsedInExchange: [],
      lastWinningPhrase: '',
      turnLog: [],
      parriesInBattle: 0,
      breaksInBattle: 0,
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
      mission: null,
      clash: null,
      clashFeedback: null,
      feedback: null,
      awaitingNext: false,
      comboRibbon: null,
      autoNextTimer: null,
      usedRecipeIds: new Set(),
      usedWordIds: new Set(),
      usedTrapIds: new Set(),
      usedClashWordIds: new Set(),
      lastMissionKey: '',
      lastTrapId: '',
      lastClashWordId: '',
      lastHandIds: [],
      npcDuel: { plan: [], placed: 0, thresholds: [], revealed: false, outcome: null, note: '' },
      npcResolveTimer: null,
      diceTimer: null,
      enemyDice: prof.dice,
      enemyPotentials: prof.potentials,
      playerConfusedTurns: 0,
      enemyConfusedTurns: 0,
      enemyToneEchoArmed: false,
      playerYinYangGuard: false,
      enemyTurnTimers: [],
      enemyShieldTurns: 0,
      enemyLoadedTurn: false,
      enemyIgnoreGuard: false,
      enemyCurseImmune: false,
      enemyDiceBoost: 0,
      enemyChiliNext: false,
      playerVeilActive: false,
      playerCompassActive: false,
      playerHueIronActive: false,
      playerImperialWard: false,
      playerDragonSealActive: false,
      lastMissionWasContrast: false,
      activeSixTone: 'ngang',
      enemyTurnProgress: 0,
      enemyTurnPlannedCount: 0,
      enemyTurnShown: [],
      enemyStaggeredTurn: false,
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
      duelRank: 'B',
      chestOpened: false,
      firstTimeWin: false,
      busyAction: false,
    };

    if (isEndless) {
      state.endless.runs = (state.endless.runs || 0) + 1;
      persist();
    }

    currentTab = 'battle';
    dealTacticalTurn(true);
    render();
    startBattleTicker();
    playSfx('taiko');
    haptic([20, 30, 40]);
    playNeuralAudio(gym.introAudio, 1.0, null, '');
    const heroIntro = getEquippedHero();
    const introSpeechMode = getSpeechMode(gym);
    FX.playVsIntro({
      gym,
      hero: heroIntro,
      tokens: gym.introSpeech || [],
      speechMode: introSpeechMode,
      onReplayAudio: () => playNeuralAudio(gym.introAudio, 1.0, null, ''),
      onDone: () => {
        if (!battle) return;
        battle.vsIntroOpen = false;
        battle.pauseUntil = Date.now() + 2600;
        if (gym.introSpeech && !battle.finished) {
          showBossSpeech(gym.introSpeech, { stepMs: 250, holdMs: 1800 });
        }
      },
    });
  }

  function startEndlessBattle() {
    const regCount = getVisitedRegionIds().length;
    startBattle('__tournament__', 'endless');
    toast(`🐉 Torneo Mixto: ${regCount} reg. visitada${regCount === 1 ? '' : 's'} · Subjefes, Especialistas y Líderes`);
  }

  function advanceEndlessWave() {
    if (!battle || battle.mode !== 'endless') return;
    clearBossSpeech();
    stopClashHum();
    FX.stopClash();
    battle.wave += 1;
    state.stats.endlessWaves = (state.stats.endlessWaves || 0) + 1;
    if (battle.wave - 1 > (state.endless.bestWave || 0)) state.endless.bestWave = battle.wave - 1;
    recordQuestProgress('wave', 1);
    const nextGym = buildTournamentWaveEncounter(battle.wave, battle.gymId);
    if (battle.npcResolveTimer) { clearTimeout(battle.npcResolveTimer); battle.npcResolveTimer = null; }
    if (battle.diceTimer) { clearTimeout(battle.diceTimer); battle.diceTimer = null; }
    if (Array.isArray(battle.enemyTurnTimers)) { battle.enemyTurnTimers.forEach((t) => clearTimeout(t)); battle.enemyTurnTimers = []; }
    const wProf = getEnemyCombatProfile(nextGym, 'endless', battle.wave);
    const wc = wProf.waveConfig;
    const pMax = Math.min(8, (nextGym.postureMax || 4) + (wc ? wc.postureBonus : 0) + (wProf.potentials.includes('dragon_ward') ? 1 : 0));
    battle.gymId = nextGym.id;
    battle.encounter = nextGym;
    battle.regionId = nextGym.regionId || 'lan';
    battle.noAids = !!nextGym.noAids;
    battle.enemyDice = wProf.dice;
    battle.enemyPotentials = wProf.potentials;
    battle.enemyConfusedTurns = 0;
    battle.enemyToneEchoArmed = false;
    battle.enemyShieldTurns = 0;
    battle.enemyTurnProgress = 0;
    battle.enemyMaxHp = Math.round(nextGym.hp * 0.78 * (wc ? wc.hpMult : 1) * 2.10);
    battle.enemyHp = battle.enemyMaxHp;
    battle.prevEnemyPct = 100;
    battle.posture = pMax;
    battle.maxPosture = pMax;
    battle.breakStunned = false;
    battle.mistCleared = false;
    battle.phase2Active = false;
    battle.bossCharge = 0;
    battle.enemyAtb = 0;
    battle.phase = 'player';
    battle.clash = null;
    battle.clashFeedback = null;
    battle.busyAction = false;
    battle.cinemaOpen = false;
    battle.comboRibbon = null;
    battle.awaitingNext = false;
    battle.vsIntroOpen = true;
    const heal = Math.round(battle.playerMaxHp * 0.25);
    battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + heal);
    battle.focus = Math.min(battle.maxFocus, battle.focus + 1);
    battle.energy = Math.min(battle.maxEnergy + (battle.endlessBlessings.extraEnergy || 0), 3 + (battle.endlessBlessings.extraEnergy || 0));
    battle.choosingBlessing = false;
    FX.attachArena(document.getElementById('arena-fx-canvas'), nextGym.theme || 'hanoi');
    const arenaBox = document.getElementById('arena-box');
    if (arenaBox) {
      arenaBox.className = `arena-box arena-theme-${nextGym.theme || 'hanoi'}`;
      const bg = arenaBox.querySelector('.arena-bg');
      if (bg) bg.src = nextGym.arena;
      const spr = arenaBox.querySelector('.enemy-sprite-wrap img');
      if (spr) spr.src = nextGym.portrait;
    }
    toast(`🌊 ¡Oleada ${battle.wave}! (+${heal} HP)`);
    battle.turn += 1;
    dealTacticalTurn(true);
    persist();
    patchBattleUI();
    playSfx('taiko');
    playNeuralAudio(nextGym.introAudio, 1.0, null, '');
    FX.playVsIntro({
      gym: nextGym,
      hero: getEquippedHero(),
      tokens: nextGym.introSpeech || [],
      speechMode: getSpeechMode(nextGym),
      onReplayAudio: () => playNeuralAudio(nextGym.introAudio, 1.0, null, ''),
      onDone: () => {
        if (!battle) return;
        battle.vsIntroOpen = false;
        battle.pauseUntil = Date.now() + 2600;
      },
    });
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
    if (gym && gym.noAids) return 'none';
    if (state.difficulty === 'maestro') return 'none';
    if (gym && gym.hideHints && battle && !battle.hintRevealed && !battle.mistCleared) return 'none';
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
    const gym = getActiveEncounter();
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
      battle.clashFeedback = null;
      if (battle.phase === 'clash') {
        startNewPlayerAssault();
      } else {
        patchBattleUI();
      }
    }, delayMs);
  }

  function getMissionTargetIds(mission) {
    if (!mission) return [];
    if (mission.kind === 'recipe' && mission.recipe && Array.isArray(mission.recipe.cards)) return mission.recipe.cards.filter((id) => CARDS_MAP[id]);
    if (mission.kind === 'word' && mission.card && CARDS_MAP[mission.card.id]) return [mission.card.id];
    return [];
  }

  function pickWithoutRepeat(items, usedSet, getId, avoidId = '') {
    if (!Array.isArray(items) || !items.length) return null;
    const isFresh = (it) => !usedSet.has(getId(it));
    let pool = items.filter((it) => isFresh(it) && (items.length <= 1 || getId(it) !== avoidId));
    if (!pool.length) {
      usedSet.clear();
      pool = items.filter((it) => items.length <= 1 || getId(it) !== avoidId);
    }
    if (!pool.length) pool = items;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    usedSet.add(getId(chosen));
    return chosen;
  }

  function evaluateBoardCards(cardIds, targetIds) {
    const tSet = new Set(targetIds || []);
    let good = 0;
    let bad = 0;
    (cardIds || []).forEach((id) => {
      if (tSet.has(id)) good += 1;
      else bad += 1;
    });
    return { good, bad };
  }

  function getNpcMistakeRate(gym) {
    if (!battle) return 0.2;
    let rate = battle.mode === 'subboss'
      ? 0.38
      : battle.mode === 'specialist'
        ? 0.26
        : battle.isLeague
          ? 0.13
          : battle.mode === 'endless'
            ? (DATA.getEndlessWaveConfig ? DATA.getEndlessWaveConfig(battle.wave || 1).mistakeRate : Math.max(0.06, 0.34 - ((battle.wave || 1) - 1) * 0.024))
            : 0.20;
    if (hasEnemyPotential('cold_mind')) rate -= 0.06;
    if (battle.enemyHp < battle.enemyMaxHp * 0.35) rate += 0.08;
    return Math.max(0.05, Math.min(0.55, rate));
  }

  function resetNpcDuelState(gym, mission) {
    if (!battle) return;
    const targetIds = getMissionTargetIds(mission);
    const gymWrong = (gym && Array.isArray(gym.allowedCards) ? gym.allowedCards : []).filter((id) => CARDS_MAP[id] && !targetIds.includes(id));
    const wrongPool = gymWrong.length ? gymWrong : DATA.CARDS.map((c) => c.id).filter((id) => !targetIds.includes(id));
    const willMistake = Math.random() < getNpcMistakeRate(gym);
    let plan = [];
    if (!willMistake || !wrongPool.length) {
      plan = targetIds.map((id) => ({ cardId: id, isGood: true }));
    } else if (targetIds.length <= 1) {
      const badId = wrongPool[Math.floor(Math.random() * wrongPool.length)];
      plan = [{ cardId: badId, isGood: false }];
    } else {
      plan = targetIds.map((id) => ({ cardId: id, isGood: true }));
      const swapCount = (targetIds.length >= 3 && Math.random() < 0.35) ? 2 : 1;
      const usedBad = new Set();
      const idxs = plan.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, swapCount);
      idxs.forEach((pos) => {
        const cands = wrongPool.filter((id) => !usedBad.has(id));
        const pick = (cands.length ? cands : wrongPool)[Math.floor(Math.random() * (cands.length ? cands.length : wrongPool.length))];
        usedBad.add(pick);
        plan[pos] = { cardId: pick, isGood: false };
      });
    }
    const len = plan.length;
    const thresholds = len <= 1 ? [54] : len === 2 ? [34, 72] : len === 3 ? [26, 55, 82] : [20, 42, 64, 84].slice(0, len);
    battle.npcDuel = { plan, placed: 0, thresholds, revealed: false, outcome: null, note: '' };
  }

  // ---------------- v10.0 THEMATIC SPECIALISTS, DECK BOOSTERS & BALATRO CALC ----------------
  const _VOWEL_RE = /[ơờởỡợớưừửữựứăằẳẵặắâầẩẫậấôồổỗộố]/i;
  const _DD_RE = /[đd]|gi/i;
  const _MARKET_IDS = new Set(['ban', 'ban_v', 'mua', 're', 'dat', 'bao_nhieu', 'tien', 'ca_phe', 'sua_da', 'cho', 'ngon', 'dep']);
  const _SIX_TONES_SEQ = ['ngang', 'huyen', 'sac', 'hoi', 'nga', 'nang'];

  function cardMatchesSpecialistTheme(card, gym, activeSixTone = 'ngang') {
    if (!card || !gym || !gym.themeRule) return true;
    const k = gym.themeRule.kind;
    const tones = card.tones || [];
    if (k === 'tones_basic') return tones.some((t) => t === 'huyen' || t === 'sac');
    if (k === 'vowels') return _VOWEL_RE.test(card.vi || '');
    if (k === 'market_pairs') return _MARKET_IDS.has(card.id) || tones.some((t) => t === 'sac' || t === 'nang');
    if (k === 'dd_consonants') return _DD_RE.test(card.vi || '');
    if (k === 'hoi_nga') return tones.some((t) => t === 'hoi' || t === 'nga' || t === 'nang');
    if (k === 'six_tones') return tones.includes(activeSixTone || 'ngang');
    return true;
  }

  function highlightThemeText(vi, gym, noAids = false) {
    if (noAids || !gym || !gym.themeRule || !vi) return esc(vi);
    const k = gym.themeRule.kind;
    const safe = esc(vi);
    if (k === 'vowels') {
      return safe.replace(/([ơờởỡợớưừửữựứăằẳẵặắâầẩẫậấôồổỗộố])/gi, '<mark class="theme-mark">$1</mark>');
    }
    if (k === 'dd_consonants') {
      return safe
        .replace(/(đ)/gi, '<mark class="theme-mark tm-cyan">$1</mark>')
        .replace(/(gi|\bd)/gi, '<mark class="theme-mark tm-amber">$1</mark>');
    }
    if (k === 'tones_basic') {
      return safe.replace(/([àáèéìíòóùúỳýằắầấềếồốờớừứ])/gi, '<mark class="theme-mark">$1</mark>');
    }
    if (k === 'hoi_nga') {
      return safe.replace(/([ảãạẩẫậẳẵặẻẽẹểễệỉĩịỏõọổỗộởỡợủũụửữựỷỹỵ])/gi, '<mark class="theme-mark">$1</mark>');
    }
    return safe;
  }

  function renderBoosterHandCard(booster, lvl = 1, dealIdx = null, fanIdx = null) {
    const dealStyle = dealIdx != null ? `--deal-i:${dealIdx};` : '';
    const fanRot = fanIdx != null ? ((fanIdx % 3) - 1) * 1.45 : 0;
    return `<button type="button" class="v-card tcg-card is-booster-card ${dealIdx != null ? 'card-deal-in' : ''}" style="--bst-color:${esc(booster.color || '#8a4fff')};--fan-rot:${fanRot}deg;${dealStyle}" data-booster-id="${esc(booster.id)}">
      <div class="bst-strip">
        <span class="bst-tag">✨ Nv.${lvl}</span>
        <span class="bst-cost">0⚡</span>
      </div>
      <div class="bst-body">
        <div class="bst-icon">${booster.icon}</div>
        <div class="bst-name">${esc(booster.name)}</div>
        <div class="bst-eff">${esc(booster.shortEff || booster.playerDesc)}</div>
      </div>
    </button>`;
  }

  function activatePlayerBooster(bstId) {
    if (isBattleLocked() || !battle) return;
    const b = BOOSTERS_MAP[bstId];
    if (!b) return;
    const info = (state.boosters && state.boosters[bstId]) || { qty: 1, lvl: 1 };
    const lvl = Math.max(1, info.lvl || 1);
    const scale = 1 + (lvl - 1) * 0.05;
    const gym = getActiveEncounter();

    // Remove booster from hand slot
    const idx = battle.hand.indexOf(bstId);
    if (idx >= 0) battle.hand.splice(idx, 1);
    playSfx('fusionReady');
    haptic([18, 14, 24]);
    FX.burstArena(false, [b.color || '#ffd24c', '#fff6d9'], 18);

    if (bstId === 'bst_lotus_tea') {
      const heal = Math.round(battle.playerMaxHp * 0.18 * scale);
      battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + heal);
      battle.playerConfusedTurns = 0;
      toast(`🍵 Té de Loto: +${heal} HP y sin Confusión`);
    } else if (bstId === 'bst_jade_bell') {
      const targets = getMissionTargetIds(battle.mission);
      if (targets.length) battle.lanternTargetId = targets[0];
      battle.hintRevealed = true;
      battle.posture = Math.max(0, battle.posture - 1);
      toast('🔔 Campana de Tonos: Pista revelada y -1 Postura');
      if (battle.posture <= 0 && !battle.breakStunned && battle.enemyHp > 0) triggerPostureBreak(gym);
    } else if (bstId === 'bst_phin_surge') {
      battle.energy = Math.min(battle.maxEnergy + 2, battle.energy + 2);
      toast('☕ Expreso Phin: +2⚡ de energía este turno');
    } else if (bstId === 'bst_street_chili') {
      battle.chiliActive = true;
      toast('🌶️ Chile Callejero: próx. ataque ×1.45 y perfora escudo');
    } else if (bstId === 'bst_lantern_veil') {
      battle.playerVeilActive = true;
      toast('🏮 Velo de Linterna: -45% daño en el próximo Turno Rival');
    } else if (bstId === 'bst_silk_swap') {
      state.dong += Math.round(15 * scale);
      battle.slots = [];
      battle.dealKey += 1;
      battle.hand = buildTacticalHand(gym, battle.mission);
      updateHud();
      toast(`🧣 Regateo de Seda: mano renovada +${Math.round(15 * scale)}₫`);
    } else if (bstId === 'bst_bay_compass') {
      battle.playerCompassActive = true;
      toast('🧭 Brújula de Bahía: +1 a tus dados y evita 1-1-1');
    } else if (bstId === 'bst_hue_iron') {
      battle.playerHueIronActive = true;
      toast('⚔️ Sello de Huế: +35% daño y -2 Postura en próx. ataque');
    } else if (bstId === 'bst_imperial_ward') {
      battle.playerImperialWard = true;
      toast('🛡️ Manto Imperial: bloquea 100% del próximo Caos o 6-6-6');
    } else if (bstId === 'bst_dragon_seal') {
      chargeOverdrive(Math.round(40 * scale));
      battle.playerDragonSealActive = true;
      toast('🐉 Sello del Dragón: +40% OD · reroll dado bajo · +25% fusión 4');
    }
    patchBattleUI();
  }

  function computeLivePreview(gym) {
    const slots = (battle && Array.isArray(battle.slots)) ? battle.slots : [];
    const cost = (slots.length >= 3 && !(battle && battle.dragonTurns > 0)) ? 2 : 1;
    if (!slots.length) return { chips: 0, mult: 1.0, kind: 'LISTO', cost: 1, matched: null, isInvalid: false };
    const matched = slots.length >= 2 ? findExactRecipe(slots) : null;
    const isInvalid = slots.length >= 2 && !matched;
    const chips = slots.reduce((sum, id) => sum + (CARDS_MAP[id] ? getCardPower(id, true) : 0), 0);
    if (isInvalid) return { chips: Math.round(chips / slots.length), mult: 0, kind: 'CAOS d6', cost: 1, matched: null, isInvalid: true };
    const activeWeak = getActiveWeakType(gym);
    const hasWeak = slots.some((id) => CARDS_MAP[id] && CARDS_MAP[id].type === activeWeak);
    const resTone = computeToneSynergy(slots);
    let m = 1.0;
    if (matched) {
      const rt = getRecipeTier(matched.id);
      const isMis = battle.mission && battle.mission.kind === 'recipe' && battle.mission.recipe && battle.mission.recipe.id === matched.id;
      m *= matched.powerMult * rt.cur.mult * (isMis ? 1.45 : 1.25) * (hasWeak ? 1.25 : 1.0);
    } else {
      const isMis = battle.mission && battle.mission.kind === 'word' && battle.mission.card && battle.mission.card.id === slots[0];
      m *= (isMis ? 1.6 : 1.0) * (hasWeak ? 1.3 : 1.0);
    }
    if (resTone) m *= 1.25;
    if (battle.chiliActive) m *= 1.45;
    if (battle.playerHueIronActive) m *= 1.35;
    if (battle.breakStunned) m *= 1.6;
    if (battle.dragonTurns > 0) m *= 1.5;
    if (gym && gym.themeRule) {
      const okTheme = slots.some((id) => cardMatchesSpecialistTheme(CARDS_MAP[id], gym, battle.activeSixTone));
      m *= okTheme ? 1.35 : 0.75;
    }
    return { chips, mult: softCapBonus(m), kind: matched ? 'FUSIÓN' : 'CARTA', cost, matched, isInvalid: false };
  }

  function resolveSpecialistContrast(idx) {
    if (isBattleLocked() || !battle || !battle.mission || battle.mission.kind !== 'contrast') return;
    const gym = getActiveEncounter();
    const m = battle.mission;
    const bRef = battle;
    const turnRef = battle.turn;
    battle.energy = Math.max(0, battle.energy - 1);
    const isOk = idx === m.answerIdx;

    if (isOk) {
      const pRoll = rollDicePool(getPlayerEquippedDice(), { confused: battle.playerConfusedTurns > 0, guardActive: battle.guardActive, compass: battle.playerCompassActive, dragonReroll: battle.playerDragonSealActive });
      battle.playerCompassActive = false;
      battle.playerDragonSealActive = false;
      const baseDmg = 34 + state.badges.length * 14 + computeRates().atkBonus * 0.7;
      const dmg = Math.max(18, Math.round(baseDmg * 1.45 * pRoll.diceMult * (battle.breakStunned ? 1.6 : 1.0)));
      battle.busyAction = true;
      pauseAtbBrief(2500);
      playDiceSequence({ title: '🎯 ¡CONTRASTE!', roll: pRoll, sub: '¡DOMINIO TEMÁTICO ×1.45!' }, () => {
        if (battle !== bRef || battle.finished) return;
        battle.cinemaOpen = true;
        playToneAttackSfx(m.answer.tone || 'ngang');
        playNeuralAudio(m.answer.audio, 1.0, null, m.answer.vi);
        battle.prevEnemyPct = Math.round((battle.enemyHp / battle.enemyMaxHp) * 100);
        battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
        battle.posture = Math.max(0, battle.posture - 2);
        battle.streak += 1;
        state.stats.correctHits += 1;
        chargeOverdrive(26);
        animateSpriteHit('enemy-sprite', false);
        FX.burstArena(true, ['#ffd24c', '#38e6b4'], 22);
        triggerFx(`-${dmg}!`, 'fusion', 'slash', '🎯 ¡DOMINIO TEMÁTICO!', 'fusion', null);
        battle.busyAction = false;
        battle.cinemaOpen = false;
        if (checkVictory(gym)) return;
        if (battle.posture <= 0 && !battle.breakStunned && battle.enemyHp > 0) triggerPostureBreak(gym);
        if (battle.energy > 0) {
          battle.dealKey += 1;
          assignNextMission(gym, false);
          battle.hand = buildTacticalHand(gym, battle.mission);
          patchBattleUI();
        } else {
          setTimeout(() => { if (battle === bRef && battle.turn === turnRef) endPlayerAssault(); }, 420);
        }
      });
    } else {
      battle.mistakesInBattle += 1;
      state.stats.mistakes += 1;
      battle.streak = 0;
      battle.playerHp = Math.max(1, battle.playerHp - 6);
      playSfx('error');
      playNeuralAudio(m.answer.audio, 0.9, null, m.answer.vi);
      animateSpriteHit('player-sprite', true);
      triggerFx('-6', 'enemy', null, `Era: ${m.answer.vi}`, '', null);
      toast(`❌ Era «${m.answer.vi}» (${DATA.TONES[m.answer.tone]?.name || ''})`);
      if (battle.energy > 0) {
        battle.dealKey += 1;
        assignNextMission(gym, false);
        battle.hand = buildTacticalHand(gym, battle.mission);
        patchBattleUI();
      } else {
        setTimeout(() => { if (battle === bRef && battle.turn === turnRef) endPlayerAssault(); }, 620);
      }
    }
  }

  function assignNextMission(gym, isFirstTurn = false) {
    if (!battle) return;
    if (!battle.usedRecipeIds) battle.usedRecipeIds = new Set();
    if (!battle.usedWordIds) battle.usedWordIds = new Set();
    const isSpec = !!(gym && (gym.kind === 'specialist' || battle.mode === 'specialist'));
    if (isSpec && gym.themeRule && gym.themeRule.kind === 'six_tones') {
      battle.activeSixTone = _SIX_TONES_SEQ[(battle.turn - 1) % _SIX_TONES_SEQ.length];
    }
    if (isSpec && !isFirstTurn && !battle.lastMissionWasContrast && Array.isArray(gym.focusTraps) && gym.focusTraps.length) {
      const traps = gym.focusTraps.map((id) => TRAPS_MAP[id]).filter(Boolean);
      if (traps.length) {
        if (!battle.usedTrapIds) battle.usedTrapIds = new Set();
        const trap = pickWithoutRepeat(traps, battle.usedTrapIds, (t) => t.id, battle.lastTrapId || '');
        battle.lastTrapId = trap.id;
        battle.lastMissionWasContrast = true;
        const answerIdx = Math.floor(Math.random() * trap.options.length);
        const answer = trap.options[answerIdx];
        battle.mission = { kind: 'contrast', trap, answerIdx, answer, audio: answer.audio, audioOnly: false };
        const bRefC = battle; const turnRefC = battle.turn;
        setTimeout(() => {
          if (battle === bRefC && battle.turn === turnRefC && battle.phase === 'player' && !battle.finished && battle.mission && battle.mission.kind === 'contrast') {
            playNeuralAudio(answer.audio, 1.0, null, answer.vi);
          }
        }, 220);
        resetNpcDuelState(gym, battle.mission);
        return;
      }
    }
    battle.lastMissionWasContrast = false;
    const gymRecipes = gym.allowedRecipes.map((id) => RECIPES_MAP[id]).filter(Boolean);
    let cands = gym.allowedCards.map((id) => CARDS_MAP[id]).filter(Boolean);
    if (isSpec && gym.themeRule) {
      const themed = cands.filter((c) => cardMatchesSpecialistTheme(c, gym, battle.activeSixTone));
      if (themed.length >= 3) cands = themed;
    }
    const freshRecipes = gymRecipes.filter((r) => !battle.usedRecipeIds.has(r.id));
    const freshWords = cands.filter((c) => !battle.usedWordIds.has(c.id));

    let pickRecipe = false;
    if (gymRecipes.length > 0) {
      if (isFirstTurn) {
        pickRecipe = gym.order >= 2 || (!!gym.mixed && Math.random() < 0.6);
      } else if (freshRecipes.length && freshWords.length) {
        pickRecipe = Math.random() < 0.62;
      } else if (freshRecipes.length) {
        pickRecipe = Math.random() < 0.85;
      } else if (freshWords.length) {
        pickRecipe = Math.random() < 0.25;
      } else {
        pickRecipe = Math.random() < 0.62;
      }
    }

    const bRef = battle;
    const turnRef = battle.turn;
    if (pickRecipe) {
      const avoidId = (battle.lastMissionKey || '').startsWith('r:') ? battle.lastMissionKey.slice(2) : '';
      const recipe = pickWithoutRepeat(gymRecipes, battle.usedRecipeIds, (r) => r.id, avoidId);
      battle.lastMissionKey = 'r:' + recipe.id;
      const audioOnly = !battle.noAids && !isFirstTurn && Math.random() < gym.audioOnlyRate * 0.7;
      battle.mission = { kind: 'recipe', recipe, audioOnly };
      if (audioOnly) {
        setTimeout(() => {
          if (battle === bRef && battle.turn === turnRef && battle.phase === 'player' && !battle.finished && battle.mission && battle.mission.recipe === recipe) {
            playNeuralAudio(recipe.audio, 1.0, null, recipe.vi);
          }
        }, 220);
      }
    } else {
      const avoidId = (battle.lastMissionKey || '').startsWith('w:') ? battle.lastMissionKey.slice(2) : '';
      const wordPool = cands.length ? cands : [DATA.CARDS[0]];
      const card = pickWithoutRepeat(wordPool, battle.usedWordIds, (c) => c.id, avoidId);
      battle.lastMissionKey = 'w:' + card.id;
      const audioOnly = !battle.noAids && !isFirstTurn && Math.random() < gym.audioOnlyRate * 0.6;
      battle.mission = { kind: 'word', card, audioOnly };
      if (audioOnly) {
        setTimeout(() => {
          if (battle === bRef && battle.turn === turnRef && battle.phase === 'player' && !battle.finished && battle.mission && battle.mission.card === card) {
            playNeuralAudio(card.audio, 1.0, null, card.vi);
          }
        }, 220);
      }
    }
    resetNpcDuelState(gym, battle.mission);
  }

  function renderNpcPlayBar() {
    const rail = document.getElementById('enemy-table-cards');
    const titleEl = document.getElementById('enemy-slab-title');
    const cntEl = document.getElementById('enemy-slab-counter');
    if (!rail || !battle) return;
    const gym = getActiveEncounter();
    const isEnemyTurn = battle.phase === 'enemy_turn';
    const shown = Array.isArray(battle.enemyTurnShown) ? battle.enemyTurnShown : [];
    const estCards = battle.enemyStaggeredTurn
      ? 1
      : (battle.mode === 'subboss' ? 2 : battle.mode === 'specialist' ? 2 : battle.isLeague ? 4 : 3);
    const planLen = isEnemyTurn ? Math.max(1, battle.enemyTurnPlannedCount || shown.length || estCards) : estCards;

    if (titleEl) {
      titleEl.textContent = battle.enemyStaggeredTurn
        ? '💫 MESA TAMBALEANTE'
        : isEnemyTurn
          ? '🃏 CARTAS EN JUEGO'
          : `🃏 MESA DE ${(gym.name || 'RIVAL').toUpperCase()}`;
    }
    if (cntEl) {
      cntEl.textContent = isEnemyTurn ? `${shown.length}/${planLen} · 1s/carta` : (battle.breakStunned ? 'Aturdido (1 carta)' : `${planLen} cartas`);
      cntEl.className = `slab-counter ${isEnemyTurn ? 'is-live' : ''}`;
    }

    rail.dataset.count = String(planLen);
    rail.innerHTML = Array.from({ length: planLen }).map((_, i) => {
      const entry = isEnemyTurn ? shown[i] : null;
      if (!entry) {
        return `<div class="rival-slot-pending"><span>${i + 1}</span></div>`;
      }
      if (entry.kind === 'booster') {
        const b = BOOSTERS_MAP[entry.boosterId];
        return `<div class="rival-card-25d is-booster slam-in" style="--bst-color:${esc(b?.color || '#7c3aed')}">
          <div class="rc-top"><span>★ POTENCIADOR</span></div>
          <div class="rc-bst-ico">${b ? b.icon : '★'}</div>
          <div class="rc-vi">${b ? esc(b.name) : 'Bono'}</div>
          <div class="rc-es">${b ? esc(b.enemyDesc || b.shortEff || '') : ''}</div>
          <div class="rc-stamp is-bst">★ ACTIVO</div>
        </div>`;
      }
      const c = CARDS_MAP[entry.cardId];
      const mainTone = c && c.tones && c.tones[0] ? c.tones[0] : 'ngang';
      const esTxt = (!battle.noAids && c && c.spoken) ? `<div class="rc-es">${esc(c.spoken)}</div>` : '';
      return `<div class="rival-card-25d ${entry.isGood ? 'is-good' : 'is-bad'} slam-in">
        <div class="rc-art-wrap">
          ${c ? `<img src="assets/images/cards/${esc(c.id)}.webp" alt="" />` : ''}
          <span class="rc-tone">${renderMiniToneSvg(mainTone)}</span>
        </div>
        <div class="rc-vi">${c ? esc(c.vi) : '?'}</div>
        ${esTxt}
        <div class="rc-stamp ${entry.isGood ? 'ok' : 'bad'}">${entry.isGood ? '✓ ACERTÓ' : '✕ FALLÓ'}</div>
      </div>`;
    }).join('');
  }

  function spawnNpcFaceDownFlight() {
    const stage = document.getElementById('npc-throw-stage');
    if (!stage) return;
    const fly = document.createElement('div');
    fly.className = 'npc-fly-back';
    fly.innerHTML = '<img src="assets/images/card_back.webp" alt="" />';
    stage.appendChild(fly);
    setTimeout(() => { if (fly.isConnected) fly.remove(); }, 540);
  }

  function spawnNpcRevealBurst(entries, variant, bannerText, subText = '') {
    const stage = document.getElementById('npc-throw-stage');
    if (!stage) return;
    const wrap = document.createElement('div');
    wrap.className = `npc-reveal-burst ${variant || ''}`;
    const cardsHtml = (entries || []).map((e, idx) => {
      const c = CARDS_MAP[e.cardId];
      const txt = c ? esc(c.vi) : '?';
      return `<div class="npc-flip-card ${e.isGood ? 'is-good' : 'is-bad'}" style="--flip-delay:${idx * 90}ms">
        <div class="npc-fc-inner">
          <div class="npc-fc-back"><img src="assets/images/card_back.webp" alt="" /></div>
          <div class="npc-fc-front"><span class="npc-fc-vi">${txt}</span><span class="npc-fc-mark">${e.isGood ? '✓' : '✕'}</span></div>
        </div>
      </div>`;
    }).join('');
    wrap.innerHTML = `<div class="npc-reveal-banner"><strong>${esc(bannerText)}</strong>${subText ? `<span>${esc(subText)}</span>` : ''}</div><div class="npc-reveal-cards">${cardsHtml}</div>`;
    stage.appendChild(wrap);
    setTimeout(() => { if (wrap.isConnected) wrap.remove(); }, 1380);
  }

  function buildTacticalHand(gym, mission) {
    const ownedIds = Object.keys(state.cards);
    const activeWeak = getActiveWeakType(gym);
    const handSet = new Set();

    // 1. Guarantee mission cards
    if (mission && mission.kind === 'recipe' && mission.recipe) {
      mission.recipe.cards.forEach((id) => { if (CARDS_MAP[id]) handSet.add(id); });
    } else if (mission && mission.kind === 'word' && mission.card) {
      handSet.add(mission.card.id);
    }

    // 2. Prioritize favorite companion card
    if (state.favCardId && CARDS_MAP[state.favCardId] && handSet.size < 6) {
      handSet.add(state.favCardId);
    }

    const basePool = [...new Set([...gym.allowedCards, ...ownedIds].filter((id) => CARDS_MAP[id]))];
    const shuffle = (arr) => {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };

    const prevHand = new Set(battle && Array.isArray(battle.lastHandIds) ? battle.lastHandIds : []);
    const preferFresh = (arr) => [
      ...shuffle(arr.filter((id) => !prevHand.has(id))),
      ...shuffle(arr.filter((id) => prevHand.has(id))),
    ];

    // 3. Guarantee at least one weakType card (preferring fresh cards)
    const weakPool = preferFresh(basePool.filter((id) => CARDS_MAP[id].type === activeWeak && !handSet.has(id)));
    if (weakPool.length && !Array.from(handSet).some((id) => CARDS_MAP[id].type === activeWeak) && handSet.size < 6) {
      handSet.add(weakPool[0]);
    }

    // 4. Guarantee at least one tone pair for Resonancia Tonal (preferring fresh cards)
    if (handSet.size < 6) {
      const existingTones = new Set();
      handSet.forEach((id) => (CARDS_MAP[id].tones || []).forEach((t) => existingTones.add(t)));
      const pairCandidate = preferFresh(basePool.filter((id) => !handSet.has(id) && (CARDS_MAP[id].tones || []).some((t) => existingTones.has(t))));
      if (pairCandidate.length) handSet.add(pairCandidate[0]);
    }

    // 5. Fill remaining slots up to 6 (tactical 3x2 grid, preferring fresh distractors)
    for (const id of preferFresh(basePool)) {
      if (handSet.size >= 6) break;
      handSet.add(id);
    }
    for (const c of DATA.CARDS) {
      if (handSet.size >= 6) break;
      handSet.add(c.id);
    }

    let finalHand = shuffle(Array.from(handSet)).slice(0, 6);
    // Guarantee >=4 thematic cards for specialists
    if (gym && gym.themeRule) {
      const isThemed = (id) => CARDS_MAP[id] && cardMatchesSpecialistTheme(CARDS_MAP[id], gym, battle?.activeSixTone);
      const missionIds = new Set(getMissionTargetIds(mission));
      let countThemed = finalHand.filter(isThemed).length;
      if (countThemed < 4) {
        const extraThemed = shuffle(basePool.filter((id) => isThemed(id) && !finalHand.includes(id)));
        for (let i = 0; i < finalHand.length && countThemed < 4 && extraThemed.length; i++) {
          if (!isThemed(finalHand[i]) && !missionIds.has(finalHand[i])) {
            finalHand[i] = extraThemed.shift();
            countThemed += 1;
          }
        }
      }
    }
    // Inject at most 1 owned collectible Booster card into a non-mission distractor slot
    const ownedBstIds = Object.keys(state.boosters || {}).filter((id) => BOOSTERS_MAP[id] && (state.boosters[id]?.qty || 0) > 0);
    if (ownedBstIds.length && (!mission || mission.kind !== 'contrast')) {
      const pickBst = ownedBstIds[Math.floor(Math.random() * ownedBstIds.length)];
      const bstLvl = (state.boosters[pickBst]?.lvl) || 1;
      const baseChance = ownedBstIds.length <= 2 ? 0.18 : ownedBstIds.length <= 5 ? 0.26 : 0.34;
      const chance = Math.min(0.42, baseChance + bstLvl * 0.02);
      if (Math.random() < chance) {
        const missionIds = new Set(getMissionTargetIds(mission));
        const replaceIdx = finalHand.findIndex((id) => !missionIds.has(id) && CARDS_MAP[id] && CARDS_MAP[id].type !== activeWeak);
        if (replaceIdx >= 0) finalHand[replaceIdx] = pickBst;
      }
    }
    if (battle) battle.lastHandIds = [...finalHand];
    return finalHand;
  }

  function dealTacticalTurn(isFirstTurn = false) {
    if (!battle) return;
    const gym = getActiveEncounter();
    const gymRecipes = gym.allowedRecipes.map((id) => RECIPES_MAP[id]).filter(Boolean);

    battle.phase = 'player';
    battle.slots = [];
    battle.eliminatedIds = [];
    battle.hintRevealed = false;
    battle.lanternTargetId = null;
    battle.oneMoreUsed = false;
    battle.tonesUsedInExchange = [];
    battle.clash = null;
    battle.clashFeedback = null;
    battle.tauntShownForTurn = false;
    battle.dealKey += 1;
    battle.busyAction = false;
    battle.enemyAtb = 0;
    battle.enemyTurnShown = [];
    battle.enemyTurnPlannedCount = 0;
    battle.enemyStaggeredTurn = false;

    const heroStartE = isFirstTurn ? (getHeroBonuses().startBonusEnergy || 0) : 0;
    const bonus = (battle.nextBonusEnergy || 0) + heroStartE + (battle.mode === 'endless' ? (battle.endlessBlessings.extraEnergy || 0) : 0);
    battle.nextBonusEnergy = 0;
    battle.turnEnergyStart = Math.min(Math.max(3, battle.maxEnergy + (battle.endlessBlessings.extraEnergy || 0)), 2 + bonus);
    battle.energy = battle.turnEnergyStart;
    lastAtbTickStep = -1;
    pauseAtbBrief(isFirstTurn ? 4400 : 2000);

    assignNextMission(gym, isFirstTurn);
    battle.hand = buildTacticalHand(gym, battle.mission);
  }

  function startNewPlayerAssault() {
    if (!battle || battle.finished) return;
    stopClashHum();
    FX.stopClash();
    clearComboRibbon();
    battle.turn += 1;
    battle.guardActive = false;
    battle.awaitingNext = false;
    battle.clashFeedback = null;
    dealTacticalTurn(false);
    patchBattleUI();
  }

  function redrawTacticalHand() {
    if (isBattleLocked()) return;
    const bRef = battle;
    const turnRef = battle.turn;
    const free = battle.dragonTurns > 0;
    if (!free && battle.energy < 1) {
      endPlayerAssault();
      return;
    }
    if (!free) battle.energy -= 1;
    const gym = getActiveEncounter();
    battle.slots = [];
    battle.eliminatedIds = [];
    battle.dealKey += 1;
    battle.hand = buildTacticalHand(gym, battle.mission);
    playSfx('cardFlip');
    haptic(12);
    toast(free ? '🐉 Mano renovada gratis.' : '🔄 Nuevas 6 cartas repartidas (-1⚡).');
    patchBattleUI();
    if (battle.energy <= 0) {
      setTimeout(() => {
        if (battle === bRef && battle.turn === turnRef && battle.phase === 'player' && !battle.busyAction && !battle.finished) {
          endPlayerAssault();
        }
      }, 460);
    }
  }

  function useGuardStance() {
    if (isBattleLocked()) return;
    const bRef = battle;
    const turnRef = battle.turn;
    if (battle.guardActive) { toast('🛡 Tu Guardia de Loto ya está activa.'); return; }
    if (battle.energy < 1) { toast('Necesitas 1 ⚡ para levantar Guardia.'); return; }
    battle.energy -= 1;
    battle.guardActive = true;
    playSfx('shield');
    haptic(18);
    FX.burstArena(false, ['#38e6b4', '#fffde6'], 14);
    toast('🛡 Guardia activa: -60 % daño frente al turno rival.');
    patchBattleUI();
    if (battle.energy <= 0) {
      setTimeout(() => {
        if (battle === bRef && battle.turn === turnRef && battle.phase === 'player' && !battle.busyAction && !battle.finished) {
          endPlayerAssault();
        }
      }, 460);
    }
  }

  function unleashDragonOverdrive() {
    if (isBattleLocked() || !battle.overdriveReady) return;
    const gym = getActiveEncounter();
    battle.overdriveReady = false;
    battle.overdrive = 0;
    battle.dragonTurns = 2;
    battle.busyAction = true;
    battle.cinemaOpen = true;
    state.stats.dragonUnleashed = (state.stats.dragonUnleashed || 0) + 1;
    persist();

    // Pick strongest discovered recipe (or fallback starter recipe)
    const discovered = state.discoveredRecipes.map((id) => RECIPES_MAP[id]).filter(Boolean).sort((a, b) => b.cards.length - a.cards.length || b.powerMult - a.powerMult);
    const sig = discovered[0] || RECIPES_MAP.xin_chao_ban || DATA.RECIPES[0];
    const sigTier = getRecipeTier(sig.id);
    battle.lastWinningPhrase = sig.vi;

    playSfx('gong');
    playNeuralAudio(sig.audio, 1.0, null, sig.vi);
    const tones = sig.cards.flatMap((id) => (CARDS_MAP[id] ? CARDS_MAP[id].tones : ['ngang'])).slice(0, 4);
    const dmg = Math.round((58 + gym.order * 18) * sigTier.cur.mult * (battle.breakStunned ? 1.5 : 1.0));
    const speechMode = getSpeechMode(gym);

    FX.playAttackCinema({
      hero: getEquippedHero(),
      gym,
      cards: sig.cards.map((id) => CARDS_MAP[id]).filter(Boolean),
      viText: sig.vi,
      esText: sig.spoken,
      literalText: sig.literal || '',
      phonText: sig.phonetic,
      dmgText: `-${dmg}!`,
      badgeText: battle.noAids ? '✓ COMPOSICIÓN CONFIRMADA · DRAGÓN' : '🐉 ALIENTO DEL DRAGÓN',
      toneWeapon: 'OVERDRIVE · ×1.5 daño y ×2 ₫ (2T)',
      toneColor: '#ffd24c',
      recipeTierId: sigTier.cur.id,
      enemyReplyTokens: [{ vi: 'Mạnh quá!', es: '¡qué poder!' }],
      speechMode,
      showCardMeanings: true,
      revealConfirm: !!battle.noAids,
      isCrit: true,
      onImpact: () => {
        if (!battle || battle.finished) return;
        battle.prevEnemyPct = Math.round((battle.enemyHp / battle.enemyMaxHp) * 100);
        battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
        battle.posture = Math.max(0, battle.posture - 3);
        animateSpriteHit('enemy-sprite', false);
        FX.burstArena(true, ['#ffd24c', '#38e6b4', '#fff6d9'], 26);
        FX.confetti(28);
        triggerFx(`-${dmg}!`, 'fusion', 'fusion', '🐉 ¡DRAGÓN!', 'fusion', '+2T AURA');
        rewardHitCoins(sig.cards, 1.5 * (sigTier.cur.coinMult || 1));
        logTurnEntry({ vi: sig.vi, es: sig.spoken, audio: sig.audio, tone: tones[0], missed: false });
      },
      onDone: () => {
        if (!battle) return;
        battle.busyAction = false;
        battle.cinemaOpen = false;
        if (checkVictory(gym)) return;
        if (battle.posture <= 0 && !battle.breakStunned && battle.enemyHp > 0) {
          triggerPostureBreak(gym);
        }
        patchBattleUI();
      },
    });
    patchBattleUI();
  }

  function triggerPostureBreak(gym) {
    if (!battle || battle.breakStunned) return;
    const bRef = battle;
    battle.breakStunned = true;
    battle.mistCleared = true;
    battle.posture = 0;
    battle.breaksInBattle += 1;
    state.stats.postureBreaks = (state.stats.postureBreaks || 0) + 1;
    if (battle.phase === 'clash') {
      battle.nextBonusEnergy = (battle.nextBonusEnergy || 0) + 1;
    } else {
      battle.energy = Math.min(battle.maxEnergy + (battle.endlessBlessings.extraEnergy || 0), battle.energy + 1);
    }
    playBreakGlass();
    haptic([35, 25, 60]);
    FX.hitstop(120, 'break', 0.8, 0.32);
    FX.speedlines({ cx: 0.78, cy: 0.28, color: '#fff3c4', accent: '#ffcf4d', count: 42, dur: 450 });
    const cutinBusy = !document.getElementById('cutin-root')?.classList.contains('hidden');
    if (cutinBusy) {
      setTimeout(() => {
        if (battle === bRef && !battle.finished) {
          showSlashCutin('break', 'PHÁ KHIÊN!', '¡POSTURA ROTA! ×1.6 DAÑO · +1⚡', gym.portrait);
        }
      }, 700);
    } else {
      showSlashCutin('break', 'PHÁ KHIÊN!', '¡POSTURA ROTA! ×1.6 DAÑO · +1⚡', gym.portrait);
    }
    showBossSpeech([{ vi: 'Không thể', es: '¡no puede' }, { vi: 'nào…!', es: 'ser!' }], { stepMs: 220, holdMs: 1700 });
    if (hasEnemyPotential('dragon_ward')) {
      const wardBonus = Math.max(20, Math.round((gym.rewardDong || 120) * 0.20));
      state.dong += wardBonus;
      updateHud();
      toast(`💥 ¡QUIEBRE! Escama rota +${wardBonus} ₫ · ×1.6 daño · +1⚡`);
    } else {
      toast('💥 ¡QUIEBRE! Rival tambaleándose (1 carta débil) · ×1.6 daño · +1⚡');
    }
    persist();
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

  function triggerInvalidFusionChaos(gym, playedIds) {
    if (!battle || battle.finished) return;
    const bRef = battle;
    const turnRef = battle.turn;
    battle.busyAction = true;
    battle.mistakesInBattle += 1;
    state.stats.mistakes += 1;
    state.stats.chaosRolls = (state.stats.chaosRolls || 0) + 1;
    playedIds.forEach(markMissedCard);
    if (hasEnemyPotential('tone_echo')) battle.enemyToneEchoArmed = true;

    if (battle.playerImperialWard) {
      battle.playerImperialWard = false;
      toast('🛡️ ¡Manto Imperial absorbió el Dado del Caos!');
      triggerFx('🛡 ANULADO', 'heal', null, '🛡️ MANTO IMPERIAL', 'fusion', null);
      if (battle.energy <= 0) setTimeout(() => { if (battle === bRef && battle.turn === turnRef) endPlayerAssault(); }, 480);
      else patchBattleUI();
      return;
    }
    const face = 1 + Math.floor(Math.random() * 6);
    const fx = (DATA.CHAOS_DIE_EFFECTS && DATA.CHAOS_DIE_EFFECTS[face - 1]) || { face, id: 'reduced', name: 'Daño Reducido', dmgMult: 0.45, desc: '45% daño base' };
    const avgPwr = playedIds.reduce((sum, id) => sum + getCardPower(id, true), 0) / Math.max(1, playedIds.length);
    const hasHex = hasEnemyPotential('hex_mirror');

    playDiceSequence({ isChaos: true, chaosEffect: fx, sub: fx.desc }, () => {
      if (battle !== bRef || battle.finished) return;
      battle.busyAction = false;

      if (face === 1) {
        battle.streak = 0;
        if (battle.enemyHp < battle.enemyMaxHp * 0.85) {
          const healPct = hasHex ? 0.08 : 0.06;
          const healAmt = Math.max(8, Math.round(battle.enemyMaxHp * healPct));
          battle.enemyHp = Math.min(battle.enemyMaxHp, battle.enemyHp + healAmt);
          triggerFx(`+${healAmt} HP`, 'enemy', null, '🔄 ¡EFECTO CONTRARIO!', 'enemy', null);
          toast(`🎲 Caos 1: ¡Efecto contrario! El rival se cura +${healAmt} HP.`);
        } else {
          const refDmg = Math.max(5, Math.round((gym.enemyAtk || 14) * 0.75));
          battle.prevPlayerPct = Math.round((battle.playerHp / battle.playerMaxHp) * 100);
          battle.playerHp = Math.max(1, battle.playerHp - refDmg);
          animateSpriteHit('player-sprite', true);
          triggerFx(`-${refDmg}`, 'enemy', 'slash', '🔄 ¡REFLEJO!', 'enemy', null);
          toast(`🎲 Caos 1: ¡Te sale el tiro por la culata! -${refDmg} HP.`);
        }
      } else if (face === 2) {
        const dmg = Math.max(1, Math.round(avgPwr * 0.10));
        battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
        battle.streak = 0;
        battle.playerConfusedTurns = hasHex ? 2 : 1;
        animateSpriteHit('enemy-sprite', false);
        triggerFx(`-${dmg}`, 'enemy', null, '😵 ¡CONFUSIÓN!', '', null);
        toast(`🎲 Caos 2: ¡Confusión! -1 a tus dados por ${battle.playerConfusedTurns} turno(s).`);
      } else if (face === 3) {
        const dmg = Math.max(2, Math.round(avgPwr * 0.20));
        battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
        animateSpriteHit('enemy-sprite', false);
        triggerFx(`-${dmg}`, 'shield', null, 'DAÑO MINIMIZADO (20%)', '', null);
        toast(`🎲 Caos 3: Daño minimizado (-${dmg}).`);
      } else if (face === 4) {
        const dmg = Math.max(4, Math.round(avgPwr * 0.45));
        battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
        animateSpriteHit('enemy-sprite', false);
        triggerFx(`-${dmg}`, '', 'slash', 'DAÑO REDUCIDO (45%)', '', null);
        toast(`🎲 Caos 4: Daño reducido (-${dmg}).`);
      } else if (face === 5) {
        const dmg = Math.max(5, Math.round(avgPwr * 0.65));
        battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
        const targets = getMissionTargetIds(battle.mission);
        if (targets.length) battle.lanternTargetId = targets[0];
        animateSpriteHit('enemy-sprite', false);
        triggerFx(`-${dmg}`, 'eff', 'slash', '✨ CHISPA + PISTA', 'fusion', null);
        toast('🎲 Caos 5: ¡Chispa caótica! 1.ª carta correcta iluminada.');
      } else {
        const dmg = Math.max(6, Math.round(avgPwr * 0.85));
        battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
        animateSpriteHit('enemy-sprite', false);
        triggerFx(`-${dmg}`, 'eff', 'slash', '🍀 GOLPE AFORTUNADO', 'fusion', null);
        toast('🎲 Caos 6: ¡Suerte! 85% daño (sin crítico ni postura).');
      }

      if (checkVictory(gym)) return;
      if (battle.energy <= 0) {
        setTimeout(() => { if (battle === bRef && battle.turn === turnRef) endPlayerAssault(); }, 480);
      } else {
        patchBattleUI();
      }
    });
  }

  function submitBattleAttack() {
    if (isBattleLocked() || battle.comboRibbon) return;
    if (battle.energy <= 0) {
      endPlayerAssault();
      return;
    }
    if (battle.slots.length === 0) {
      const btn = document.getElementById('btn-attack');
      if (btn) FX.animateEl(btn, [{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], { duration: 180 });
      haptic(18);
      toast('Elige 1 carta o arma una frase primero.');
      return;
    }

    const bRef = battle;
    const turnRef = battle.turn;
    const gym = getActiveEncounter();
    const rates = computeRates();
    const playedIds = [...battle.slots];
    const activeWeak = getActiveWeakType(gym);
    const hasWeak = playedIds.some((id) => CARDS_MAP[id] && CARDS_MAP[id].type === activeWeak);
    const favType = state.favCardId && CARDS_MAP[state.favCardId] ? CARDS_MAP[state.favCardId].type : null;
    const favMult = favType && playedIds.some((id) => CARDS_MAP[id] && CARDS_MAP[id].type === favType) ? 1.15 : 1.0;
    const dragonMult = battle.dragonTurns > 0 ? 1.5 : 1.0;
    const chiliMult = battle.chiliActive ? 2.0 : 1.0;
    const breakMult = battle.breakStunned ? 1.6 : 1.0;
    const amuletMult = 1 + (state.relics.dragonAmulet || 0) * 0.2;
    const endFusMult = battle.mode === 'endless' ? (battle.endlessBlessings.fusionMult || 1) : 1;
    const resonanceTone = computeToneSynergy(playedIds);
    const hbAtk = getHeroBonuses();
    const resonanceMult = resonanceTone ? (1.25 * hbAtk.resonanceMult) : 1.0;

    const energyCost = (playedIds.length >= 3 && battle.dragonTurns <= 0) ? 2 : 1;
    if (battle.energy < energyCost) {
      toast(`Necesitas ${energyCost} ⚡ para una fusión de ${playedIds.length} cartas (o usa 1–2 cartas).`);
      return;
    }
    // 1. Multi-card play (2-4 cards) -> Free Fusion OR Mission Fusion!
    if (playedIds.length >= 2) {
      const exact = findExactRecipe(playedIds);
      battle.energy = Math.max(0, battle.energy - energyCost);
      battle.slots = [];

      if (!exact) {
        triggerInvalidFusionChaos(gym, playedIds);
        return;
      }

      let isNewPhrase = false;
      if (!state.discoveredRecipes.includes(exact.id)) {
        state.discoveredRecipes.push(exact.id);
        state.wisdom += 35;
        isNewPhrase = true;
        toast(`¡Nueva frase descubierta: ${exact.vi}! (+35 ✦)`);
      }

      const vbAtk = getVillageBonuses();
      const rt = getRecipeTier(exact.id);
      const isMissionHit = battle.mission && battle.mission.kind === 'recipe' && battle.mission.recipe && battle.mission.recipe.id === exact.id;
      const missionMult = isMissionHit ? 1.45 : 1.22;
      let baseSum = 0;
      playedIds.forEach((id) => {
        baseSum += getCardPower(id, true);
      });
      const specTonesF = gym.specialty && Array.isArray(gym.specialty.bonusTones) ? gym.specialty.bonusTones : null;
      const specHitF = !!specTonesF && playedIds.some((id) => ((CARDS_MAP[id] && CARDS_MAP[id].tones) || []).some((t) => specTonesF.includes(t)));
      const npcOnTableF = (battle.npcDuel && Array.isArray(battle.npcDuel.plan)) ? battle.npcDuel.plan.slice(0, battle.npcDuel.placed || 0) : [];
      const npcGoodF = npcOnTableF.filter((x) => x.isGood).length;
      const npcBadF = npcOnTableF.filter((x) => !x.isGood).length;
      const npcGuardMultF = 1 - Math.min(0.36, npcGoodF * 0.12);
      const npcVulnMultF = 1 + Math.min(0.45, npcBadF * 0.15);
      const boardDmgMultF = Math.max(0.60, Math.min(1.50, npcGuardMultF * npcVulnMultF));
      let boardNoteF = '';
      if (npcOnTableF.length > 0) {
        const pctDiffF = Math.round((boardDmgMultF - 1) * 100);
        if (npcGoodF > 0 && npcBadF === 0) boardNoteF = `🛡 Rival ${pctDiffF}%`;
        else if (npcBadF > 0 && npcGoodF === 0) boardNoteF = `💥 Error rival +${pctDiffF}%`;
        else boardNoteF = `⚖ Mesa ${pctDiffF >= 0 ? '+' : ''}${pctDiffF}%`;
        battle.npcDuel.revealed = true;
        battle.npcDuel.outcome = npcBadF > 0 && npcGoodF === 0 ? 'miss' : 'info';
        battle.npcDuel.note = boardNoteF;
        playSfx('cardFlip');
      }
      const pRollF = rollDicePool(getPlayerEquippedDice(), { confused: battle.playerConfusedTurns > 0, guardActive: battle.guardActive, compass: battle.playerCompassActive, dragonReroll: battle.playerDragonSealActive, curseImmune: battle.playerImperialWard });
      battle.playerCompassActive = false;
      if (battle.playerConfusedTurns > 0) battle.playerConfusedTurns -= 1;
      if (pRollF.combo && !pRollF.combo.curse) state.stats.diceCombos = (state.stats.diceCombos || 0) + 1;
      if (pRollF.combo && pRollF.combo.id === 'curse_666') {
        if (battle.playerImperialWard) { battle.playerImperialWard = false; toast('🛡️ ¡Manto Imperial bloqueó 6-6-6!'); }
        else {
          state.stats.curses666 = (state.stats.curses666 || 0) + 1;
          const penDmg = Math.max(1, Math.round(battle.playerMaxHp * pRollF.curseHpPct));
          battle.prevPlayerPct = Math.round((battle.playerHp / battle.playerMaxHp) * 100);
          battle.playerHp = Math.max(1, battle.playerHp - penDmg);
        }
      } else if (pRollF.combo && pRollF.combo.id === 'curse_111') {
        state.stats.curses111 = (state.stats.curses111 || 0) + 1;
        battle.playerConfusedTurns = 1;
      }
      if (pRollF.combo && pRollF.combo.healPct) {
        battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + Math.round(battle.playerMaxHp * pRollF.combo.healPct));
      }
      if (pRollF.combo && pRollF.combo.grantGuard30) battle.playerYinYangGuard = true;
      if (pRollF.combo && pRollF.combo.energyBonus) battle.energy = Math.min(battle.maxEnergy + (battle.endlessBlessings.extraEnergy || 0), battle.energy + pRollF.combo.energyBonus);
      const is111F = !!(pRollF.combo && pRollF.combo.id === 'curse_111');
      const diceCritF = (isMissionHit || !!resonanceTone) ? (1 + pRollF.critBonus) : 1.0;
      const hueMultF = battle.playerHueIronActive ? 1.35 : 1.0;
      const dragon4Mult = (battle.playerDragonSealActive && playedIds.length >= 4) ? 1.25 : 1.0;
      battle.playerDragonSealActive = false;
      const themeMultF = gym.themeRule ? (playedIds.some((id) => cardMatchesSpecialistTheme(CARDS_MAP[id], gym, battle.activeSixTone)) ? 1.35 : 0.75) : 1.0;
      const effChiliF = battle.chiliActive ? 1.45 : 1.0;
      const rawBonusF = vbAtk.fusionDmgMult * missionMult * resonanceMult * amuletMult * endFusMult * hbAtk.atkMult * hbAtk.fusionMult * (hasWeak ? 1.25 : 1.0) * (specHitF ? 1.2 : 1.0) * favMult * breakMult * dragonMult * effChiliF * boardDmgMultF * hueMultF * dragon4Mult * themeMultF;
      const eShieldMultF = battle.enemyShieldTurns > 0 ? 0.65 : 1.0;
      const dmg = Math.round((baseSum * 0.36 + rates.atkBonus) * exact.powerMult * rt.cur.mult * softCapBonus(rawBonusF) * pRollF.diceMult * (1 + pRollF.fusionBonus + pRollF.dmgBonus) * diceCritF * eShieldMultF);
      const huePostureF = battle.playerHueIronActive ? 2 : 0;
      battle.playerHueIronActive = false;
      const postureDmg = is111F ? 0 : exact.cards.length + (isMissionHit ? 1 : 0) + (specHitF ? 1 : 0) + (rt.cur.postureExtra || 0) + (pRollF.combo?.postureBonus || 0) + pRollF.highPosture + huePostureF;
      const tones = playedIds.flatMap((id) => (CARDS_MAP[id] ? CARDS_MAP[id].tones : ['ngang'])).slice(0, 4);
      const mainToneInfo = DATA.TONES[tones[0] || 'ngang'] || { name: 'Ngang', glowColor: '#ffd24c' };
      const speechMode = getSpeechMode(gym);

      battle.busyAction = true;
      battle.lastWinningPhrase = exact.vi;
      playedIds.forEach((id) => (CARDS_MAP[id].tones || []).forEach((t) => battle.tonesUsedInExchange.push(t)));
      if (resonanceTone) state.stats.toneResonances = (state.stats.toneResonances || 0) + 1;
      pauseAtbBrief(3000);
      patchBattleUI();

      let fusionOneMoreMsg = '';
      let fusionHitCoins = 0;
      const launchFusionCinema = () => {
        if (battle !== bRef || battle.finished) return;
        battle.cinemaOpen = true;
        playToneAttackSfx(tones[0] || 'ngang');
        playNeuralAudio(exact.audio, 1.0, null, exact.vi);
        haptic(isMissionHit ? [25, 20, 45] : 22);
        FX.playAttackCinema({
        hero: getEquippedHero(),
        gym,
        cards: playedIds.map((id) => CARDS_MAP[id]).filter(Boolean),
        viText: exact.vi,
        esText: exact.spoken,
        literalText: exact.literal || '',
        phonText: exact.phonetic,
        dmgText: `-${dmg}!`,
        badgeText: battle.noAids ? '✓ COMPOSICIÓN CONFIRMADA' : (isMissionHit ? `¡CRÍTICO ${rt.cur.name.toUpperCase()}!` : `${rt.cur.icon} ${rt.cur.name.toUpperCase()} · FUSIÓN`),
        toneWeapon: resonanceTone ? `RESONANCIA ${DATA.TONES[resonanceTone].name.toUpperCase()} ×1.25` : `×${(exact.powerMult * rt.cur.mult).toFixed(2)}`,
        toneColor: isMissionHit ? '#ffd24c' : (mainToneInfo.glowColor || '#38e6b4'),
        recipeTierId: rt.cur.id,
        enemyReplyTokens: [{ vi: 'Câu hay!', es: '¡buena frase!' }],
        speechMode,
        showCardMeanings: true,
        revealConfirm: !!battle.noAids,
        isCrit: isMissionHit || !!resonanceTone,
        onImpact: () => {
          if (!battle || battle.finished) return;
          battle.prevEnemyPct = Math.round((battle.enemyHp / battle.enemyMaxHp) * 100);
          battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
          battle.posture = Math.max(0, battle.posture - postureDmg);
          battle.bossCharge = Math.max(0, battle.bossCharge - 1);
          battle.streak += 1;
          battle.maxStreak = Math.max(battle.maxStreak, battle.streak);
          if (battle.mode === 'endless' && battle.streak > (state.endless.bestCombo || 0)) state.endless.bestCombo = battle.streak;
          if (battle.streak >= 4) recordQuestProgress('streak4', 1);
          recordQuestProgress('fusion', 1);
          state.stats.correctHits += 1;
          battle.chiliActive = false;
          grantRecipeMasteryXp(exact.id);

          if ((isMissionHit || hasWeak) && !is111F && !battle.oneMoreUsed) {
            battle.oneMoreUsed = true;
            battle.energy = Math.min(battle.maxEnergy + (battle.endlessBlessings.extraEnergy || 0), battle.energy + 1);
            fusionOneMoreMsg = ' · ⚡¡1 MORE!';
          }

          animateSpriteHit('enemy-sprite', false);
          FX.burstArena(true, resonanceTone ? ['#ff4da0', '#ffd24c', '#38e6b4'] : ['#ffd24c', '#38e6b4', '#fff6d9'], 24);
          fusionHitCoins = rewardHitCoins(playedIds, (isMissionHit ? 1.45 : 1.15) * (rt.cur.coinMult || 1) * (1 + pRollF.coinBonus));
          chargeOverdrive(Math.round((isMissionHit ? 38 : 28) * (1 + pRollF.odBonus)));
          const bannerBaseF = isMissionHit ? '¡CRÍTICO FRASE!' : specHitF ? '🎯 ¡DOMINIO DEL TEMA!' : resonanceTone ? `✨ RES. ${DATA.TONES[resonanceTone].name.toUpperCase()}` : '¡FUSIÓN LIBRE!';
          const banner = boardNoteF ? `${bannerBaseF} · ${boardNoteF}` : bannerBaseF;
          triggerFx(`-${dmg}!`, 'fusion', 'fusion', `${banner}${fusionOneMoreMsg}`, 'fusion', fusionHitCoins > 0 ? `+${fusionHitCoins} ₫` : null);
          showBossSpeech([{ vi: 'Câu hay!', es: '¡buena frase!' }], { stepMs: 200, holdMs: 1200 });
          logTurnEntry({ vi: exact.vi, es: exact.spoken, audio: exact.audio, tone: tones[0], missed: false });
        },
        onDone: () => {
          if (battle !== bRef) return;
          battle.busyAction = false;
          battle.cinemaOpen = false;
          if (checkVictory(gym)) return;
          if (battle.posture <= 0 && !battle.breakStunned && battle.enemyHp > 0) {
            triggerPostureBreak(gym);
          }
          if (isNewPhrase) toast(`📘 Guardada: ${exact.vi}`);
          if (isMissionHit) {
            battle.enemyAtb = 0;
            if (npcOnTableF.length > 0) chargeOverdrive(8);
            if (battle.energy > 0) {
              battle.eliminatedIds = [];
              battle.lanternTargetId = null;
              battle.hintRevealed = false;
              battle.dealKey += 1;
              assignNextMission(gym, false);
              battle.hand = buildTacticalHand(gym, battle.mission);
            }
          } else {
            battle.enemyAtb = Math.max(0, battle.enemyAtb - 18);
            if (npcOnTableF.length > 0 && battle.npcDuel) {
              setTimeout(() => {
                if (battle !== bRef || battle.finished || battle.busyAction || battle.phase !== 'player') return;
                battle.npcDuel.revealed = false;
                battle.npcDuel.note = '';
                battle.npcDuel.outcome = null;
                battle.npcDuel.placed = battle.npcDuel.thresholds.filter((t) => battle.enemyAtb >= t).length;
                renderNpcPlayBar();
              }, 900);
            }
          }
          if (battle.energy <= 0) {
            setTimeout(() => { if (battle === bRef && battle.turn === turnRef) endPlayerAssault(); }, 520);
          } else {
            patchBattleUI();
          }
        },
      });
      };
      playDiceSequence({ title: '🎲 FUSIÓN', roll: pRollF, sub: pRollF.combo ? pRollF.combo.desc : '' }, launchFusionCinema);
      return;
    }

    // 2. Single card play -> Tactical Strike (ALWAYS valid, never punished!)
    const cid = playedIds[0];
    const card = CARDS_MAP[cid];
    if (!card) return;
    battle.energy = Math.max(0, battle.energy - 1);
    battle.slots = [];

    const isMissionHit = battle.mission && battle.mission.kind === 'word' && battle.mission.card && battle.mission.card.id === cid;
    const isShielded = gym.shield && !battle.breakStunned && battle.posture > 0 && !hasWeak && !battle.chiliActive;
    const targetIdsS = getMissionTargetIds(battle.mission);
    const npcOnTableS = (battle.npcDuel && Array.isArray(battle.npcDuel.plan)) ? battle.npcDuel.plan.slice(0, battle.npcDuel.placed || 0) : [];
    const npcGoodS = npcOnTableS.filter((x) => x.isGood).length;
    const npcBadS = npcOnTableS.filter((x) => !x.isGood).length;
    const playerGoodS = targetIdsS.includes(cid) ? 1 : 0;
    const shouldNpcCounter = npcOnTableS.length > 0 && (npcGoodS > playerGoodS || (npcGoodS >= 2 && !isMissionHit));
    const npcGuardMultS = 1 - Math.min(0.36, npcGoodS * 0.12);
    const npcVulnMultS = 1 + Math.min(0.45, npcBadS * 0.15);
    const boardDmgMultS = Math.max(0.60, Math.min(1.50, npcGuardMultS * npcVulnMultS));
    let boardNoteS = '';
    if (npcOnTableS.length > 0) {
      const pctDiffS = Math.round((boardDmgMultS - 1) * 100);
      if (npcGoodS > 0 && npcBadS === 0) boardNoteS = `🛡 Rival ${pctDiffS}%`;
      else if (npcBadS > 0 && npcGoodS === 0) boardNoteS = `💥 Error rival +${pctDiffS}%`;
      else boardNoteS = `⚖ Mesa ${pctDiffS >= 0 ? '+' : ''}${pctDiffS}%`;
      battle.npcDuel.revealed = true;
      battle.npcDuel.outcome = npcBadS > 0 && npcGoodS === 0 ? 'miss' : 'info';
      battle.npcDuel.note = boardNoteS;
      playSfx('cardFlip');
    }
    const pRollS = rollDicePool(getPlayerEquippedDice(), { confused: battle.playerConfusedTurns > 0, guardActive: battle.guardActive, compass: battle.playerCompassActive, dragonReroll: battle.playerDragonSealActive, curseImmune: battle.playerImperialWard });
    battle.playerCompassActive = false;
    battle.playerDragonSealActive = false;
    if (battle.playerConfusedTurns > 0) battle.playerConfusedTurns -= 1;
    if (pRollS.combo && !pRollS.combo.curse) state.stats.diceCombos = (state.stats.diceCombos || 0) + 1;
    if (pRollS.combo && pRollS.combo.id === 'curse_666') {
      if (battle.playerImperialWard) { battle.playerImperialWard = false; toast('🛡️ ¡Manto Imperial bloqueó 6-6-6!'); }
      else {
        state.stats.curses666 = (state.stats.curses666 || 0) + 1;
        const penDmg = Math.max(1, Math.round(battle.playerMaxHp * pRollS.curseHpPct));
        battle.prevPlayerPct = Math.round((battle.playerHp / battle.playerMaxHp) * 100);
        battle.playerHp = Math.max(1, battle.playerHp - penDmg);
      }
    } else if (pRollS.combo && pRollS.combo.id === 'curse_111') {
      state.stats.curses111 = (state.stats.curses111 || 0) + 1;
      battle.playerConfusedTurns = 1;
    }
    if (pRollS.combo && pRollS.combo.healPct) {
      battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + Math.round(battle.playerMaxHp * pRollS.combo.healPct));
    }
    if (pRollS.combo && pRollS.combo.grantGuard30) battle.playerYinYangGuard = true;
    if (pRollS.combo && pRollS.combo.energyBonus) battle.energy = Math.min(battle.maxEnergy + (battle.endlessBlessings.extraEnergy || 0), battle.energy + pRollS.combo.energyBonus);
    const is111S = !!(pRollS.combo && pRollS.combo.id === 'curse_111');
    const effShielded = isShielded && !(pRollS.combo && pRollS.combo.pierceShield) && !battle.chiliActive;
    const hueMultS = battle.playerHueIronActive ? 1.35 : 1.0;
    const huePostureS = battle.playerHueIronActive ? 2 : 0;
    const bronzeMult = (hasEnemyPotential('bronze_seal') && !battle.playerHueIronActive) ? 0.85 : 1.0;
    battle.playerHueIronActive = false;
    const themeOkS = gym.themeRule ? cardMatchesSpecialistTheme(card, gym, battle.activeSixTone) : true;
    const themeMultS = gym.themeRule ? (themeOkS ? 1.35 : 0.75) : 1.0;
    if (gym.themeRule && !themeOkS) toast(`💡 ${gym.themeRule.tip}`);
    const effChiliS = battle.chiliActive ? 1.45 : 1.0;
    const diceCritS = (isMissionHit || hasWeak) ? (1 + pRollS.critBonus) : 1.0;
    const pwr = getCardPower(cid, true);
    const rawBonusS = (isMissionHit ? 1.6 : 1.0) * (hasWeak ? 1.3 : 1.0) * resonanceMult * favMult * breakMult * dragonMult * effChiliS * hbAtk.atkMult * (gym.specialty && Array.isArray(gym.specialty.bonusTones) && ((card.tones || []).some((t) => gym.specialty.bonusTones.includes(t))) ? 1.2 : 1.0) * boardDmgMultS * bronzeMult * hueMultS * themeMultS;
    const eShieldMultS = battle.enemyShieldTurns > 0 ? 0.65 : 1.0;
    const dmg = Math.max(8, Math.round(
      (pwr + rates.atkBonus * 0.55)
      * softCapBonus(rawBonusS)
      * (effShielded ? 0.38 : 1.0)
      * pRollS.diceMult
      * (1 + pRollS.dmgBonus)
      * diceCritS
      * eShieldMultS
    ));
    const specHitS = !!(gym.specialty && Array.isArray(gym.specialty.bonusTones) && (card.tones || []).some((t) => gym.specialty.bonusTones.includes(t)));
    const postureDmg = (effShielded || is111S) ? 0 : (isMissionHit || hasWeak ? 2 : 1) + (specHitS ? 1 : 0) + (themeOkS && gym.themeRule ? 1 : 0) + (pRollS.combo?.postureBonus || 0) + pRollS.highPosture + huePostureS;
    const mainTone = (card.tones && card.tones[0]) || 'ngang';
    const toneColor = (DATA.TONES[mainTone] && DATA.TONES[mainTone].glowColor) || '#38e6b4';
    const cardForge = getCardForgeTier(cid);
    const speechMode = getSpeechMode(gym);

    battle.busyAction = true;
    battle.lastWinningPhrase = card.vi;
    (card.tones || []).forEach((t) => battle.tonesUsedInExchange.push(t));
    if (resonanceTone) state.stats.toneResonances = (state.stats.toneResonances || 0) + 1;
    pauseAtbBrief(2500);
    patchBattleUI();

    const launchSingleCinema = () => {
      if (battle !== bRef || battle.finished) return;
      battle.cinemaOpen = true;
      playToneAttackSfx(mainTone);
      playNeuralAudio(card.audio, 1.0, null, card.vi);
      haptic(isMissionHit || hasWeak ? [18, 16, 30] : 14);
      FX.playAttackCinema({
      hero: getEquippedHero(),
      gym,
      cards: [card],
      viText: card.vi,
      esText: card.spoken,
      literalText: card.literal || '',
      phonText: card.phonetic,
      dmgText: isShielded ? `🛡 -${dmg}` : `-${dmg}!`,
      badgeText: battle.noAids ? '✓ PALABRA CONFIRMADA' : (isShielded ? 'ESCUDO · USA FRASE' : isMissionHit ? '¡OBJETIVO!' : hasWeak ? '¡DÉBIL ×1.3!' : (DATA.TYPES[card.type]?.name || 'ATAQUE').toUpperCase()),
      toneWeapon: `TONO ${(DATA.TONES[mainTone]?.name || 'NGANG').toUpperCase()}`,
      toneColor,
      recipeTierId: cardForge.lvl > 0 ? cardForge.id : 'copper',
      enemyReplyTokens: isShielded ? [{ vi: 'Chưa đủ!', es: '¡no basta!' }] : [{ vi: 'Ái!', es: '¡ay!' }],
      speechMode,
      showCardMeanings: true,
      revealConfirm: !!battle.noAids,
      isCrit: isMissionHit || hasWeak,
      onImpact: () => {
        if (!battle || battle.finished) return;
        battle.prevEnemyPct = Math.round((battle.enemyHp / battle.enemyMaxHp) * 100);
        battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
        battle.posture = Math.max(0, battle.posture - postureDmg);
        battle.streak += 1;
        battle.maxStreak = Math.max(battle.maxStreak, battle.streak);
        if (battle.streak >= 4) recordQuestProgress('streak4', 1);
        state.stats.correctHits += 1;
        battle.chiliActive = false;

        let oneMoreMsg = '';
        if ((isMissionHit || hasWeak) && !is111S && !battle.oneMoreUsed) {
          battle.oneMoreUsed = true;
          battle.energy = Math.min(battle.maxEnergy + (battle.endlessBlessings.extraEnergy || 0), battle.energy + 1);
          oneMoreMsg = ' · ⚡¡1 MORE!';
        }

        animateSpriteHit('enemy-sprite', false);
        FX.burstArena(true, [toneColor, '#fff6d9'], effShielded ? 10 : 18);
        const hitCoins = rewardHitCoins([cid], (isMissionHit ? 1.35 : 1.0) * (1 + pRollS.coinBonus));
        chargeOverdrive(Math.round((isMissionHit ? 26 : 18) * (1 + pRollS.odBonus)));
        const bannerBaseS = isShielded ? 'ESCUDO · USA FRASE' : isMissionHit ? '¡OBJETIVO!' : specHitS ? '🎯 ¡DOMINIO DEL TEMA!' : resonanceTone ? `✨ RES. ${DATA.TONES[resonanceTone].name.toUpperCase()}` : hasWeak ? '¡DÉBIL ×1.3!' : '';
        const banner = [bannerBaseS, boardNoteS].filter(Boolean).join(' · ') || null;
        triggerFx(isShielded ? `🛡 -${dmg}` : `-${dmg}`, isShielded ? 'shield' : '', 'slash', banner ? `${banner}${oneMoreMsg}` : (oneMoreMsg ? oneMoreMsg.slice(3) : null), isMissionHit || resonanceTone ? 'fusion' : '', hitCoins > 0 ? `+${hitCoins} ₫` : null);
        logTurnEntry({ vi: card.vi, es: card.spoken, audio: card.audio, tone: mainTone, missed: false });
      },
      onDone: () => {
        if (battle !== bRef) return;
        battle.busyAction = false;
        battle.cinemaOpen = false;
        if (checkVictory(gym)) return;
        if (battle.posture <= 0 && !battle.breakStunned && battle.enemyHp > 0) {
          triggerPostureBreak(gym);
        }
        if (shouldNpcCounter && !battle.breakStunned && battle.posture > 0 && battle.enemyHp > 0) {
          triggerNpcCounterattack(gym, npcOnTableS, isMissionHit);
          return;
        }
        if (isMissionHit) {
          battle.enemyAtb = 0;
          if (npcOnTableS.length > 0) chargeOverdrive(8);
          if (battle.energy > 0) {
            battle.eliminatedIds = [];
            battle.lanternTargetId = null;
            battle.hintRevealed = false;
            battle.dealKey += 1;
            assignNextMission(gym, false);
            battle.hand = buildTacticalHand(gym, battle.mission);
          }
        } else {
          battle.enemyAtb = Math.max(0, battle.enemyAtb - 18);
          if (npcOnTableS.length > 0 && battle.npcDuel) {
            setTimeout(() => {
              if (battle !== bRef || battle.finished || battle.busyAction || battle.phase !== 'player') return;
              battle.npcDuel.revealed = false;
              battle.npcDuel.note = '';
              battle.npcDuel.outcome = null;
              battle.npcDuel.placed = battle.npcDuel.thresholds.filter((t) => battle.enemyAtb >= t).length;
              renderNpcPlayBar();
            }, 900);
          }
        }
        if (battle.energy <= 0) {
          setTimeout(() => { if (battle === bRef && battle.turn === turnRef) endPlayerAssault(); }, 480);
        } else {
          patchBattleUI();
        }
      },
    });
    };
    playDiceSequence({ title: '🎲 ATAQUE', roll: pRollS, sub: pRollS.combo ? pRollS.combo.desc : (hasEnemyPotential('bronze_seal') ? 'Sello de Bronce rival (-15% 1 carta)' : '') }, launchSingleCinema);
  }

  function endPlayerAssault() {
    if (isBattleLocked()) return;
    const gym = getActiveEncounter();
    if (battle.enemyHp <= 0) {
      checkVictory(gym);
      return;
    }
    if (battle.dragonTurns > 0) battle.dragonTurns -= 1;

    // If boss is frozen by Ice item -> skip clash!
    if (Date.now() < (battle.freezeUntil || 0)) {
      toast('❄ ¡Rival congelado! Recuperas tu turno.');
      startNewPlayerAssault();
      return;
    }

    // Even on Posture Break, ALWAYS pan camera to the Rival board so player sees them staggered!
    runEnemyFaceUpTurn({ staggered: !!battle.breakStunned });
  }

  function runEnemyFaceUpTurn(opts = {}) {
    if (!battle || battle.finished) return;
    const gym = getActiveEncounter();
    const bRef = battle;
    const staggered = !!opts.staggered;
    battle.phase = 'enemy_turn';
    battle.busyAction = true;
    battle.enemyStaggeredTurn = staggered;
    battle.slots = [];
    battle.enemyShieldTurns = Math.max(0, (battle.enemyShieldTurns || 0) - 1);
    battle.enemyLoadedTurn = false;
    battle.enemyIgnoreGuard = false;
    battle.enemyCurseImmune = false;
    battle.enemyDiceBoost = 0;
    battle.enemyChiliNext = false;

    const baseN = staggered
      ? 1
      : (battle.mode === 'subboss' ? 2 : battle.mode === 'specialist' ? (Math.random() < 0.5 ? 2 : 3) : battle.isLeague ? 4 : (battle.mode === 'endless' && battle.wave >= 7 ? 4 : 3));
    const pool = (gym.allowedCards || []).filter((id) => CARDS_MAP[id]);
    const mistakeRate = staggered ? Math.min(0.65, getNpcMistakeRate(gym) + 0.25) : getNpcMistakeRate(gym);
    const plan = [];
    for (let i = 0; i < baseN; i++) {
      const cid = pool.length ? pool[Math.floor(Math.random() * pool.length)] : DATA.CARDS[0].id;
      plan.push({ kind: 'word', cardId: cid, isGood: Math.random() >= mistakeRate });
    }
    const bPool = (DATA.ENEMY_BOOSTER_POOLS && DATA.ENEMY_BOOSTER_POOLS[battle.regionId]) || [];
    const bChance = staggered ? 0 : (battle.mode === 'subboss' ? 0.15 : battle.mode === 'specialist' ? 0.25 : battle.isLeague ? 0.40 : battle.mode === 'endless' ? Math.min(0.48, 0.20 + battle.wave * 0.025) : 0.32);
    let enemyBoosterId = null;
    if (bPool.length && Math.random() < bChance) {
      enemyBoosterId = bPool[Math.floor(Math.random() * bPool.length)];
      plan.push({ kind: 'booster', boosterId: enemyBoosterId });
      if (enemyBoosterId === 'bst_phin_surge') {
        const extraId = pool.length ? pool[Math.floor(Math.random() * pool.length)] : DATA.CARDS[0].id;
        plan.push({ kind: 'word', cardId: extraId, isGood: true });
      }
    }

    battle.enemyTurnShown = [];
    battle.enemyTurnPlannedCount = plan.length;
    battle.enemyTurnProgress = 0;
    if (Array.isArray(battle.enemyTurnTimers)) {
      battle.enemyTurnTimers.forEach((id) => clearTimeout(id));
    }
    battle.enemyTurnTimers = [];
    if (staggered) {
      showBossSpeech([{ vi: 'Chóng mặt…', es: 'mareado…' }], { stepMs: 220, holdMs: 1450 });
    }
    patchBattleUI();

    const finishStaggerRecovery = () => {
      if (!staggered || !battle) return;
      battle.breakStunned = false;
      battle.mistCleared = false;
      battle.posture = battle.maxPosture;
      battle.enemyStaggeredTurn = false;
    };

    const camDelay = 480;
    plan.forEach((entry, idx) => {
      const tid = setTimeout(() => {
        if (battle !== bRef || battle.finished || battle.phase !== 'enemy_turn') return;
        battle.enemyTurnShown.push(entry);
        battle.enemyTurnProgress = Math.round(((idx + 1) / plan.length) * 100);
        playSfx(entry.kind === 'booster' ? 'fusionReady' : 'cardFlip');
        if (entry.kind === 'booster' && BOOSTERS_MAP[entry.boosterId]) {
          const b = BOOSTERS_MAP[entry.boosterId];
          toast(`★ ${gym.name} usa ${b.icon} ${b.name}: ${b.enemyDesc}`);
        }
        patchBattleUI();
      }, camDelay + idx * 1000);
      battle.enemyTurnTimers.push(tid);
    });

    const resolveTid = setTimeout(() => {
      if (battle !== bRef || battle.finished || battle.phase !== 'enemy_turn') return;
      const words = plan.filter((x) => x.kind === 'word');
      let triggerTrapClash = false;

      if (enemyBoosterId) {
        if (enemyBoosterId === 'bst_lotus_tea') {
          const h = Math.round(battle.enemyMaxHp * 0.08);
          battle.enemyHp = Math.min(battle.enemyMaxHp, battle.enemyHp + h);
        } else if (enemyBoosterId === 'bst_jade_bell') triggerTrapClash = true;
        else if (enemyBoosterId === 'bst_street_chili') battle.enemyChiliNext = true;
        else if (enemyBoosterId === 'bst_lantern_veil') battle.enemyShieldTurns = 1;
        else if (enemyBoosterId === 'bst_silk_swap') {
          const badW = words.find((w) => !w.isGood);
          if (badW) badW.isGood = true;
        } else if (enemyBoosterId === 'bst_bay_compass') battle.enemyLoadedTurn = true;
        else if (enemyBoosterId === 'bst_hue_iron') battle.enemyIgnoreGuard = true;
        else if (enemyBoosterId === 'bst_imperial_ward') battle.enemyCurseImmune = true;
        else if (enemyBoosterId === 'bst_dragon_seal') { battle.enemyDiceBoost = 0.20; battle.bossCharge = Math.min(3, battle.bossCharge + 1); }
      }

      const goodCount = words.filter((w) => w.isGood).length;
      const badCount = words.filter((w) => !w.isGood).length;
      if (goodCount === 0) {
        if (!staggered) battle.posture = Math.max(0, battle.posture - 1);
        battle.nextBonusEnergy = (battle.nextBonusEnergy || 0) + 1;
        playSfx('error');
        triggerFx('¡FALLO!', 'eff', 'parry', staggered ? '💫 ¡MAREADO! +1⚡' : '😅 ¡TURNO FALLIDO! +1⚡', 'fusion', null);
        toast(staggered ? `💫 ${gym.name} falló su carta mareado. Recupera postura · +1⚡.` : `😅 ${gym.name} falló todas sus cartas. +1⚡ en tu próximo turno.`);
        battle.playerVeilActive = false;
        finishStaggerRecovery();
        const waitFail = setTimeout(() => {
          if (battle !== bRef || battle.finished) return;
          battle.busyAction = false;
          if (!staggered && battle.posture <= 0 && !battle.breakStunned && battle.enemyHp > 0) triggerPostureBreak(gym);
          startNewPlayerAssault();
        }, 780);
        battle.enemyTurnTimers.push(waitFail);
        return;
      }

      const diff = DATA.DIFFICULTIES[state.difficulty] || DATA.DIFFICULTIES.desafio;
      const waveScale = battle.mode === 'endless' ? 1 + (battle.wave - 1) * 0.08 : 1;
      const phaseMult = battle.phase2Active ? 1.15 : 1.0;
      const missPenalty = Math.max(0.45, 1 - badCount * 0.18);
      const staggerMult = staggered ? 0.50 : 1.0;
      const eRoll = rollDicePool(battle.enemyDice, {
        loadedDice: hasEnemyPotential('loaded_dice') || battle.enemyLoadedTurn,
        imperialAura: hasEnemyPotential('imperial_aura'),
        confused: battle.enemyConfusedTurns > 0,
        curseImmune: battle.enemyCurseImmune,
        isEnemy: true,
      });
      if (battle.enemyConfusedTurns > 0) battle.enemyConfusedTurns -= 1;
      const pDef = rollDicePool(getPlayerEquippedDice(), { guardActive: battle.guardActive });
      const eCurseTxt = battle.enemyCurseImmune ? '' : applyEnemyCurseIfNeeded(gym, eRoll);
      const echoMult = battle.enemyToneEchoArmed ? 1.2 : 1.0;
      battle.enemyToneEchoArmed = false;
      const chiliE = battle.enemyChiliNext ? 1.35 : 1.0;
      const rawBase = gym.enemyAtk * 0.88 * diff.enemyAtkMult * phaseMult * waveScale * missPenalty * staggerMult * chiliE * (1 + battle.enemyDiceBoost) * echoMult * eRoll.diceMult * (1 - pDef.defMit);
      let dmg = Math.max(4, Math.round(rawBase));
      let guardNotes = [];
      if (staggered) guardNotes.push('💫 ×0.5');
      if (battle.playerVeilActive) { dmg = Math.max(3, Math.round(dmg * 0.55)); guardNotes.push('🏮 Velo'); battle.playerVeilActive = false; }
      if (battle.playerYinYangGuard) { dmg = Math.max(3, Math.round(dmg * 0.70)); guardNotes.push('☯'); battle.playerYinYangGuard = false; }
      if (battle.guardActive) {
        const gMult = battle.enemyIgnoreGuard ? 0.70 : 0.40;
        dmg = Math.max(3, Math.round(dmg * gMult));
        guardNotes.push('🛡');
        battle.guardActive = false;
      }

      playDiceSequence({ compact: true, enemyRoll: eRoll, playerRoll: pDef, sub: `Rival ${goodCount}✓/${badCount}✕${guardNotes.length ? ' · ' + guardNotes.join(' ') : ''}${eCurseTxt}` }, () => {
        if (battle !== bRef || battle.finished) return;
        battle.prevPlayerPct = Math.round((battle.playerHp / battle.playerMaxHp) * 100);
        battle.playerHp = Math.max(0, battle.playerHp - dmg);
        battle.bossCharge = Math.min(3, battle.bossCharge + 1);
        playSfx('hit');
        animateSpriteLunge('enemy-sprite', false);
        animateSpriteHit('player-sprite', true);
        FX.burstArena(false, ['#ff5c5c', '#ffd24c'], 16);
        triggerFx(`-${dmg}`, 'enemy', 'slash', `${goodCount}✓ ${badCount ? badCount + '✕' : ''}${guardNotes.join('')}`, 'enemy', null);
        finishStaggerRecovery();
        patchBattleUI();
        if (battle.playerHp <= 0) {
          battle.busyAction = false;
          handleDefeat(gym);
          patchBattleUI();
          return;
        }
        const postHitTid = setTimeout(() => {
          if (battle !== bRef || battle.finished) return;
          battle.busyAction = false;
          if (!staggered && (triggerTrapClash || (battle.bossCharge >= 3 && gym.trapRate > 0)) && !battle.noAids) {
            battle.bossCharge = 0;
            startEnemyClash();
            return;
          }
          startNewPlayerAssault();
        }, 520);
        battle.enemyTurnTimers.push(postHitTid);
      });
    }, camDelay + plan.length * 1000 + 620);
    battle.enemyTurnTimers.push(resolveTid);
  }

  function triggerNpcCounterattack(gym, npcOnTable, wasMissionHit) {
    if (!battle || battle.finished) return;
    battle.busyAction = true;
    const bRef = battle;
    const npcGood = (npcOnTable || []).filter((x) => x.isGood).length;
    const diff = DATA.DIFFICULTIES[state.difficulty] || DATA.DIFFICULTIES.desafio;
    const waveScale = battle.mode === 'endless' ? 1 + (battle.wave - 1) * 0.08 : 1;
    const phaseMult = battle.phase2Active ? 1.15 : 1.0;

    battle.npcDuel.revealed = true;
    battle.npcDuel.outcome = 'counter';
    battle.npcDuel.note = '⚡ CONTRAATAQUE';
    renderNpcPlayBar();
    spawnNpcRevealBurst(npcOnTable, 'npc-counter', '⚡ ¡CONTRAATAQUE RIVAL!', `${npcGood} buena${npcGood === 1 ? '' : 's'} en mesa`);
    playSfx('cardFlip');
    playSfx('hit');
    animateSpriteLunge('enemy-sprite', false);
    animateSpriteHit('player-sprite', true);
    const firstGood = (npcOnTable || []).find((x) => x.isGood && CARDS_MAP[x.cardId]);
    if (firstGood && CARDS_MAP[firstGood.cardId].audio) {
      playNeuralAudio(CARDS_MAP[firstGood.cardId].audio, 1.0, null, CARDS_MAP[firstGood.cardId].vi);
    }

    const eRollC = rollDicePool(battle.enemyDice, { loadedDice: hasEnemyPotential('loaded_dice'), imperialAura: hasEnemyPotential('imperial_aura'), confused: battle.enemyConfusedTurns > 0, isEnemy: true });
    if (battle.enemyConfusedTurns > 0) battle.enemyConfusedTurns -= 1;
    const pDefC = rollDicePool(getPlayerEquippedDice(), { guardActive: battle.guardActive });
    const echoMultC = battle.enemyToneEchoArmed ? 1.2 : 1.0;
    battle.enemyToneEchoArmed = false;
    const eCurseC = applyEnemyCurseIfNeeded(gym, eRollC);
    let raw = Math.max(7, Math.round(gym.enemyAtk * diff.enemyAtkMult * phaseMult * waveScale * (0.55 + npcGood * 0.18) * eRollC.diceMult * echoMultC * (1 - pDefC.defMit)));
    if (battle.playerYinYangGuard) { raw = Math.max(3, Math.round(raw * 0.7)); battle.playerYinYangGuard = false; }
    if (battle.guardActive) {
      raw = Math.max(3, Math.round(raw * 0.4));
      battle.guardActive = false;
    }
    playDiceSequence({ compact: true, enemyRoll: eRollC, playerRoll: pDefC, sub: `Contraataque${eCurseC}` });
    battle.prevPlayerPct = Math.round((battle.playerHp / battle.playerMaxHp) * 100);
    battle.playerHp = Math.max(0, battle.playerHp - raw);
    battle.streak = 0;
    FX.burstArena(false, ['#ff6b4a', '#ffd24c'], 16);
    triggerFx(`-${raw}`, 'enemy', 'slash', '⚡ ¡CONTRAATAQUE RIVAL!', 'enemy', null);
    showBossSpeech([{ vi: 'Phản công!', es: '¡contraataque!' }], { stepMs: 200, holdMs: 1200 });
    patchBattleUI();

    battle.npcResolveTimer = setTimeout(() => {
      if (battle !== bRef || battle.finished) return;
      battle.busyAction = false;
      battle.npcResolveTimer = null;
      if (battle.playerHp <= 0) {
        handleDefeat(gym);
        patchBattleUI();
        return;
      }
      battle.enemyAtb = 0;
      if (wasMissionHit && battle.energy > 0) {
        battle.eliminatedIds = [];
        battle.lanternTargetId = null;
        battle.hintRevealed = false;
        battle.dealKey += 1;
        assignNextMission(gym, false);
        battle.hand = buildTacticalHand(gym, battle.mission);
      } else {
        resetNpcDuelState(gym, battle.mission);
      }
      if (battle.energy <= 0) {
        endPlayerAssault();
        return;
      }
      pauseAtbBrief(1500);
      patchBattleUI();
    }, 1250);
  }

  function resolveNpcCardAttack() {
    if (!battle || battle.finished || battle.phase !== 'player' || battle.busyAction || battle.cinemaOpen || battle.vsIntroOpen) return;
    const gym = getActiveEncounter();
    const bRef = battle;
    battle.busyAction = true;

    if (!battle.npcDuel || !battle.npcDuel.plan || !battle.npcDuel.plan.length) {
      resetNpcDuelState(gym, battle.mission);
    }
    const npcDuel = battle.npcDuel;
    npcDuel.placed = npcDuel.plan.length;
    npcDuel.revealed = true;
    const npcOnTable = npcDuel.plan;
    const npcGood = npcOnTable.filter((x) => x.isGood).length;
    const npcBad = npcOnTable.filter((x) => !x.isGood).length;
    const targetIds = getMissionTargetIds(battle.mission);
    const { good: playerGood, bad: playerBad } = evaluateBoardCards(battle.slots, targetIds);
    const diff = DATA.DIFFICULTIES[state.difficulty] || DATA.DIFFICULTIES.desafio;
    const waveScale = battle.mode === 'endless' ? 1 + (battle.wave - 1) * 0.08 : 1;
    const phaseMult = battle.phase2Active ? 1.2 : 1.0;

    if (npcBad > 0) {
      // NPC made a mistake!
      npcDuel.outcome = 'miss';
      npcDuel.note = '😅 ¡ERROR RIVAL!';
      renderNpcPlayBar();
      playSfx('cardFlip');
      playSfx('error');
      animateSpriteHit('enemy-sprite', false);
      spawnNpcRevealBurst(npcOnTable, 'npc-miss', '😅 ¡EL RIVAL SE EQUIVOCÓ!', '+1⚡ · Postura rival -1');
      showBossSpeech([{ vi: 'Ôi!', es: '¡uy!' }, { vi: 'Nhầm rồi!', es: '¡me equivoqué!' }], { stepMs: 200, holdMs: 1350 });
      battle.posture = Math.max(0, battle.posture - 1);
      battle.energy = Math.min(battle.maxEnergy + (battle.endlessBlessings.extraEnergy || 0), battle.energy + 1);
      chargeOverdrive(12);

      if (playerGood > npcGood) {
        const counterDmg = Math.round(24 + playerGood * 15);
        battle.prevEnemyPct = Math.round((battle.enemyHp / battle.enemyMaxHp) * 100);
        battle.enemyHp = Math.max(0, battle.enemyHp - counterDmg);
        animateSpriteLunge('player-sprite', true);
        FX.burstArena(true, ['#38e6b4', '#ffd24c'], 20);
        triggerFx(`-${counterDmg}!`, 'fusion', 'slash', '⚡ ¡TU CONTRAATAQUE!', 'fusion', '+1⚡');
      } else {
        triggerFx('¡FALLO!', 'eff', 'parry', '😅 ¡SE EQUIVOCÓ! +1⚡', 'fusion', null);
      }
      patchBattleUI();

      battle.npcResolveTimer = setTimeout(() => {
        if (battle !== bRef || battle.finished) return;
        battle.busyAction = false;
        battle.npcResolveTimer = null;
        battle.enemyAtb = 0;
        if (checkVictory(gym)) return;
        if (battle.posture <= 0 && !battle.breakStunned && battle.enemyHp > 0) {
          triggerPostureBreak(gym);
        }
        resetNpcDuelState(gym, battle.mission);
        pauseAtbBrief(1500);
        patchBattleUI();
      }, 1350);
      return;
    }

    // NPC answered correctly and attacks first!
    const pGuardMult = 1 - Math.min(0.42, playerGood * 0.14);
    const pVulnMult = 1 + Math.min(0.48, playerBad * 0.16);
    const pBoardMult = Math.max(0.55, Math.min(1.55, pGuardMult * pVulnMult));
    const pctDiff = Math.round((pBoardMult - 1) * 100);
    let note = '🃏 ¡LANZÓ PRIMERO!';
    if (playerGood > 0 && playerBad === 0) note = `🛡 Tu mesa ${pctDiff}%`;
    else if (playerBad > 0 && playerGood === 0) note = `⚠ Mal puesta +${pctDiff}%`;
    else if (playerGood > 0 && playerBad > 0) note = `⚖ Mesa ${pctDiff >= 0 ? '+' : ''}${pctDiff}%`;

    const m = battle.mission;
    const isRecipe = m && m.kind === 'recipe' && m.recipe;
    const eRollN = rollDicePool(battle.enemyDice, { loadedDice: hasEnemyPotential('loaded_dice'), imperialAura: hasEnemyPotential('imperial_aura'), confused: battle.enemyConfusedTurns > 0, isEnemy: true });
    if (battle.enemyConfusedTurns > 0) battle.enemyConfusedTurns -= 1;
    const pDefN = rollDicePool(getPlayerEquippedDice(), { guardActive: battle.guardActive });
    const echoMultN = battle.enemyToneEchoArmed ? 1.2 : 1.0;
    battle.enemyToneEchoArmed = false;
    const eCurseN = applyEnemyCurseIfNeeded(gym, eRollN);
    let raw = Math.max(8, Math.round(gym.enemyAtk * diff.enemyAtkMult * phaseMult * waveScale * (isRecipe ? 1.05 : 0.85) * pBoardMult * eRollN.diceMult * echoMultN * (1 - pDefN.defMit)));
    if (battle.playerYinYangGuard) { raw = Math.max(4, Math.round(raw * 0.7)); battle.playerYinYangGuard = false; note = `${note} · ☯`; }
    if (battle.guardActive) {
      raw = Math.max(4, Math.round(raw * 0.4));
      battle.guardActive = false;
      note = `${note} · 🛡 Guardia`;
    }
    if (eCurseN) note = `${note}${eCurseN}`;
    playDiceSequence({ compact: true, enemyRoll: eRollN, playerRoll: pDefN, sub: `Rival ×${eRollN.diceMult.toFixed(2)} vs 🛡 -${Math.round(pDefN.defMit * 100)}%` });

    npcDuel.outcome = 'hit';
    npcDuel.note = note;
    renderNpcPlayBar();
    playSfx('cardFlip');
    playSfx('hit');
    animateSpriteLunge('enemy-sprite', false);
    animateSpriteHit('player-sprite', true);
    if (isRecipe && m.recipe.audio) playNeuralAudio(m.recipe.audio, 1.0, null, m.recipe.vi);
    else if (m && m.kind === 'word' && m.card && m.card.audio) playNeuralAudio(m.card.audio, 1.0, null, m.card.vi);
    spawnNpcRevealBurst(npcOnTable, 'npc-hit', `🃏 ¡${gym.name} LANZÓ PRIMERO!`, note);

    battle.prevPlayerPct = Math.round((battle.playerHp / battle.playerMaxHp) * 100);
    battle.playerHp = Math.max(0, battle.playerHp - raw);
    battle.streak = 0;
    battle.bossCharge = Math.min(3, battle.bossCharge + 1);
    FX.burstArena(false, ['#ff5c5c', '#ffd24c'], 18);

    // If NPC only attacked with 1 card and player had more good cards on table -> counter!
    let playerCounterTxt = '';
    if (npcOnTable.length === 1 && playerGood > npcGood && battle.playerHp > 0) {
      const cDmg = Math.round(20 + playerGood * 14);
      battle.prevEnemyPct = Math.round((battle.enemyHp / battle.enemyMaxHp) * 100);
      battle.enemyHp = Math.max(0, battle.enemyHp - cDmg);
      playerCounterTxt = ` · ⚡ ¡CONTRAS ${cDmg}!`;
      FX.burstArena(true, ['#38e6b4', '#ffd24c'], 14);
    }

    triggerFx(`-${raw}`, 'enemy', 'slash', `${note}${playerCounterTxt}`, 'enemy', null);
    if (isRecipe) logTurnEntry({ vi: m.recipe.vi, es: m.recipe.spoken, audio: m.recipe.audio, tone: 'ngang', missed: true });
    else if (m && m.card) logTurnEntry({ vi: m.card.vi, es: m.card.spoken, audio: m.card.audio, tone: (m.card.tones && m.card.tones[0]) || 'ngang', missed: true });
    patchBattleUI();

    battle.npcResolveTimer = setTimeout(() => {
      if (battle !== bRef || battle.finished) return;
      battle.busyAction = false;
      battle.npcResolveTimer = null;
      battle.enemyAtb = 0;
      if (battle.playerHp <= 0) {
        handleDefeat(gym);
        patchBattleUI();
        return;
      }
      if (checkVictory(gym)) return;
      battle.turn += 1;
      battle.slots = [];
      battle.eliminatedIds = [];
      battle.lanternTargetId = null;
      battle.hintRevealed = false;
      battle.dealKey += 1;
      battle.energy = battle.turnEnergyStart;
      assignNextMission(gym, false);
      battle.hand = buildTacticalHand(gym, battle.mission);
      pauseAtbBrief(1800);
      patchBattleUI();
    }, 1450);
  }

  function buildClashStep(gym, forceSpecialStep = 0) {
    const isNoAids = !!battle.noAids;
    const focusList = Array.isArray(gym.focusTraps) ? gym.focusTraps.map((id) => TRAPS_MAP[id]).filter(Boolean) : [];
    const eligibleTraps = focusList.length
      ? focusList
      : DATA.TRAPS.filter((t) => t.minGym <= (battle.mode === 'endless' ? Math.max(2, gym.order || 2) : (gym.order || 1)));
    const trapChance = focusList.length ? Math.max(0.55, gym.trapRate || 0.55) : 0.55;
    const useTrap = !isNoAids && gym.trapRate > 0 && eligibleTraps.length > 0 && (forceSpecialStep > 0 || Math.random() < trapChance);

    if (useTrap) {
      if (!battle.usedTrapIds) battle.usedTrapIds = new Set();
      const trap = pickWithoutRepeat(eligibleTraps, battle.usedTrapIds, (t) => t.id, battle.lastTrapId || '');
      battle.lastTrapId = trap.id;
      const answerIdx = Math.floor(Math.random() * trap.options.length);
      const answer = trap.options[answerIdx];
      return {
        kind: 'trap',
        prompt: trap.prompt,
        audio: answer.audio,
        fallbackVi: answer.vi,
        answerIdx,
        answer,
        options: trap.options.map((o) => ({
          label: o.vi,
          sub: `${DATA.TONES[o.tone].mark} ${DATA.TONES[o.tone].name}`,
          tone: o.tone,
          audio: o.audio,
          es: o.literal,
        })),
      };
    }

    // Ear duel clash (or inverse ES→VI text-only clash in noAids battles)
    const pool = gym.allowedCards.map((id) => CARDS_MAP[id]).filter(Boolean);
    if (!battle.usedClashWordIds) battle.usedClashWordIds = new Set();
    const curWordAvoid = (battle.mission && battle.mission.kind === 'word' && battle.mission.card) ? battle.mission.card.id : '';
    const answer = pickWithoutRepeat(pool, battle.usedClashWordIds, (c) => c.id, battle.lastClashWordId || curWordAvoid);
    battle.lastClashWordId = answer.id;
    const distractors = pool.filter((c) => c.id !== answer.id).sort(() => Math.random() - 0.5).slice(0, Math.min(2, Math.max(0, pool.length - 1)));
    const picks = [answer, ...distractors].sort(() => Math.random() - 0.5);
    const answerIdx = picks.findIndex((c) => c.id === answer.id);
    if (isNoAids) {
      return {
        kind: 'ear',
        textOnly: true,
        prompt: `¿Cómo se dice «${answer.spoken}»?`,
        audio: '',
        fallbackVi: answer.vi,
        answerIdx,
        answer,
        options: picks.map((c) => ({
          id: c.id,
          label: c.vi,
          sub: '',
          tone: c.tones[0] || 'ngang',
          audio: c.audio,
          es: c.spoken,
          vi: c.vi,
        })),
      };
    }
    const hideEs = state.difficulty === 'maestro';
    return {
      kind: 'ear',
      textOnly: false,
      prompt: hideEs ? '¡Escucha y elige la palabra vietnamita!' : '¡Choque de Oído! ¿Qué dijo el profesor?',
      audio: answer.audio,
      fallbackVi: answer.vi,
      answerIdx,
      answer,
      options: picks.map((c) => ({
        id: c.id,
        label: hideEs ? c.vi : c.spoken,
        sub: hideEs ? '' : `${DATA.TONES[c.tones[0]]?.mark || ''} ${DATA.TONES[c.tones[0]]?.name || ''}`,
        tone: c.tones[0] || 'ngang',
        audio: c.audio,
        es: c.spoken,
        vi: c.vi,
      })),
    };
  }

  function startEnemyClash() {
    if (!battle || battle.finished) return;
    const gym = getActiveEncounter();
    const diff = DATA.DIFFICULTIES[state.difficulty] || DATA.DIFFICULTIES.desafio;
    battle.phase = 'clash';
    battle.slots = [];
    battle.clashFeedback = null;
    battle.bossCharge = Math.min(3, battle.bossCharge + 1);
    const isSpecial = battle.bossCharge >= 3 && gym.order >= 3;
    const totalSteps = isSpecial ? 2 : 1;
    if (isSpecial) battle.bossCharge = 0;

    const baseSec = (gym.clashSec || 3.6) + (getHeroBonuses().clashAddSec || 0) + (getVillageBonuses().clashBonusSec || 0) + (battle.mode === 'endless' ? (battle.endlessBlessings.clashAddSec || 0) : 0);
    const diffAdd = state.difficulty === 'aprendiz' ? 0.85 : state.difficulty === 'maestro' ? -0.55 : 0;
    const guardAdd = battle.guardActive ? 1.0 : 0;
    const durMs = Math.max(2400, Math.round((baseSec + diffAdd + guardAdd) * 1000));
    const stepData = buildClashStep(gym, isSpecial ? 1 : 0);

    battle.clash = {
      ...stepData,
      isSpecial,
      step: 1,
      totalSteps,
      durMs,
      startedAt: Date.now() + 360,
      pausedUntil: 0,
      replayUsed: false,
      resolved: false,
    };

    showBossSpeech(
      isSpecial
        ? [{ vi: 'Tuyệt chiêu!', es: '¡técnica' }, { vi: 'Đỡ đi!', es: 'especial!' }]
        : [{ vi: 'Đến lượt', es: '¡ahora me' }, { vi: 'tôi!', es: 'toca!' }],
      { stepMs: 200, holdMs: 1450 }
    );
    animateSpriteLunge('enemy-sprite', false);
    FX.startClash(0.52);
    startClashHum();
    if (stepData.audio) playNeuralAudio(stepData.audio, 1.0, null, stepData.fallbackVi);
    patchBattleUI();
  }

  function resolveClashChoice(idx) {
    if (!battle || battle.finished || battle.phase !== 'clash' || !battle.clash || battle.clash.resolved) return;
    const gym = getActiveEncounter();
    const cl = battle.clash;
    cl.resolved = true;
    stopClashHum();

    const now = Date.now();
    const elapsed = Math.max(0, now - cl.startedAt);
    const isCorrect = idx === cl.answerIdx;
    const isParry = isCorrect && elapsed <= cl.durMs * 0.48;
    const diff = DATA.DIFFICULTIES[state.difficulty] || DATA.DIFFICULTIES.desafio;
    const waveScale = battle.mode === 'endless' ? 1 + (battle.wave - 1) * 0.08 : 1;
    const phaseMult = battle.phase2Active ? 1.2 : 1.0;
    const rawEnemyDmg = Math.max(7, Math.round(gym.enemyAtk * diff.enemyAtkMult * phaseMult * waveScale * (cl.isSpecial ? 1.25 : 0.92)));

    if (isCorrect) {
      // Multi-step special clash check
      if (cl.step < cl.totalSteps) {
        playParryClang();
        FX.setClashRatio(0.76);
        const nextStep = buildClashStep(gym, 2);
        battle.clash = {
          ...nextStep,
          isSpecial: true,
          step: cl.step + 1,
          totalSteps: cl.totalSteps,
          durMs: cl.durMs,
          startedAt: Date.now() + 340,
          pausedUntil: 0,
          replayUsed: false,
          resolved: false,
        };
        toast('⚡ ¡1.º golpe desviado! ¡Resiste el 2.º!');
        startClashHum();
        if (nextStep.audio) playNeuralAudio(nextStep.audio, 1.0, null, nextStep.fallbackVi);
        patchBattleUI();
        return;
      }

      FX.resolveClash(true);
      state.stats.clashesWon = (state.stats.clashesWon || 0) + 1;
      recordQuestProgress('trap', 1);

      if (isParry) {
        battle.parriesInBattle += 1;
        state.stats.parryCount = (state.stats.parryCount || 0) + 1;
        battle.nextBonusEnergy = 1;
        const reflectDmg = Math.max(12, Math.round(gym.enemyAtk * 1.15));
        battle.prevEnemyPct = Math.round((battle.enemyHp / battle.enemyMaxHp) * 100);
        battle.enemyHp = Math.max(0, battle.enemyHp - reflectDmg);
        battle.posture = Math.max(0, battle.posture - (2 + (getHeroBonuses().parryPostureBonus || 0)));
        chargeOverdrive(35);
        playParryClang();
        haptic([20, 15, 45]);
        showSlashCutin('parry', 'PHẢN ĐÒN!', '¡PARRY PERFECTO! 0 daño · +1⚡ · Postura rota', getEquippedHero().portrait);
        animateSpriteHit('enemy-sprite', false);
        FX.burstArena(true, ['#00f5d4', '#fff', '#ffd24c'], 26);
        triggerFx(`-${reflectDmg}`, 'fusion', 'fusion', '⚡ ¡PARRY!', 'fusion', '+1⚡ SIG.');
        showBossSpeech([{ vi: 'Phản xạ', es: '¡buen' }, { vi: 'tốt!', es: 'reflejo!' }], { stepMs: 200, holdMs: 1200 });
      } else {
        const blockDmg = battle.guardActive ? 0 : Math.round(rawEnemyDmg * 0.25);
        battle.playerHp = Math.max(1, battle.playerHp - blockDmg);
        battle.posture = Math.max(0, battle.posture - 1);
        chargeOverdrive(18);
        playSfx('shield');
        FX.burstArena(false, ['#38e6b4', '#fff'], 14);
        triggerFx(blockDmg > 0 ? `-${blockDmg}` : '🛡 0', blockDmg > 0 ? 'shield' : 'heal', null, '🛡 ¡BLOQUEO!', '');
      }

      if (battle.posture <= 0 && !battle.breakStunned && battle.enemyHp > 0) {
        triggerPostureBreak(gym);
      }
      logTurnEntry({ vi: cl.answer.vi || cl.fallbackVi, es: cl.answer.literal || cl.answer.spoken || '', audio: cl.audio, tone: cl.options[cl.answerIdx]?.tone, missed: false });
      persist();
      if (checkVictory(gym)) return;
      const bRef = battle;
      setTimeout(() => {
        if (battle === bRef && !battle.finished && battle.phase === 'clash') startNewPlayerAssault();
      }, isParry ? 760 : 520);
      patchBattleUI();
      return;
    }

    // Missed or Timed Out!
    FX.resolveClash(false);
    if (hasEnemyPotential('tone_echo')) battle.enemyToneEchoArmed = true;
    const eRollCl = rollDicePool(battle.enemyDice, { loadedDice: hasEnemyPotential('loaded_dice'), imperialAura: hasEnemyPotential('imperial_aura'), confused: battle.enemyConfusedTurns > 0, isEnemy: true });
    const pDefCl = rollDicePool(getPlayerEquippedDice(), { guardActive: battle.guardActive });
    applyEnemyCurseIfNeeded(gym, eRollCl);
    let dmgTaken = Math.max(5, Math.round(rawEnemyDmg * (battle.guardActive ? 0.42 : 1.0) * eRollCl.diceMult * (1 - pDefCl.defMit)));
    if (battle.playerYinYangGuard) { dmgTaken = Math.max(4, Math.round(dmgTaken * 0.7)); battle.playerYinYangGuard = false; }
    playDiceSequence({ compact: true, enemyRoll: eRollCl, playerRoll: pDefCl, sub: 'Choque fallado' });
    battle.prevPlayerPct = Math.round((battle.playerHp / battle.playerMaxHp) * 100);
    battle.playerHp = Math.max(0, battle.playerHp - dmgTaken);
    battle.streak = 0;
    battle.mistakesInBattle += 1;
    state.stats.mistakes += 1;
    if (cl.kind === 'ear' && cl.answer && cl.answer.id) markMissedCard(cl.answer.id);
    playSfx('error');
    haptic([40, 25, 40]);
    animateSpriteHit('player-sprite', true);
    FX.burstArena(false, ['#ff3b30', '#ffd2b8'], 22);
    triggerFx(`-${dmgTaken}`, 'enemy', 'enemy', idx < 0 ? '¡LENTO!' : '¡IMPACTO!', '');
    showBossSpeech([{ vi: 'Trúng rồi!', es: '¡te di!' }], { stepMs: 200, holdMs: 1200 });
    logTurnEntry({ vi: cl.answer.vi || cl.fallbackVi, es: cl.answer.literal || cl.answer.spoken || '', audio: cl.audio, tone: cl.options[cl.answerIdx]?.tone, missed: true });

    if (battle.playerHp <= 0) {
      handleDefeat(gym);
      patchBattleUI();
      return;
    }

    battle.clashFeedback = {
      correctLabel: cl.options[cl.answerIdx].label,
      correctSub: cl.options[cl.answerIdx].sub,
      correctEs: cl.options[cl.answerIdx].es || '',
      audio: cl.audio,
      options: cl.options,
      answerIdx: cl.answerIdx,
      dmgTaken,
      timedOut: idx < 0,
    };
    persist();
    patchBattleUI();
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
      if (!battle || battle.finished || battle.choosingBlessing || battle.phase === 'ko_seq' || battle.vsIntroOpen || battle.cinemaOpen || currentTab !== 'battle') return;
      if (typeof document !== 'undefined' && document.hidden) return;
      const modalOpen = !document.getElementById('modal-root')?.classList.contains('hidden');
      const cutinOpen = !document.getElementById('cutin-root')?.classList.contains('hidden');
      if (modalOpen || cutinOpen) return;

      const now = Date.now();
      const arena = document.getElementById('arena-box');

      // v10.0 Pure Turn-Based Mode: NO player timer & NO clash panic timeout!
      const isFrozen = now < (battle.freezeUntil || 0);
      if (arena) arena.classList.toggle('arena-frozen', isFrozen);
      const fill = document.getElementById('enemy-atb-fill');
      if (fill) {
        fill.classList.toggle('frozen', isFrozen);
        if (battle.phase === 'enemy_turn') {
          fill.style.width = `${battle.enemyTurnProgress || 0}%`;
          fill.classList.add('hot');
        } else {
          fill.style.width = battle.breakStunned ? '0%' : '100%';
          fill.classList.remove('hot');
        }
      }
    }, 100);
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

  function grantBattleMaterials(gymOrder) {
    const vb = getVillageBonuses();
    const pool = gymOrder <= 2
      ? ['bamboo', 'coffee_bean', 'copper_ore']
      : gymOrder <= 4
        ? ['copper_ore', 'silver_ore', 'bamboo']
        : ['silver_ore', 'jade_shard', 'copper_ore'];
    const gained = {};
    const rolls = gymOrder >= 5 ? 3 : 2;
    for (let i = 0; i < rolls; i++) {
      const mId = pool[Math.floor(Math.random() * pool.length)];
      let qty = 1 + (Math.random() < 0.45 ? 1 : 0);
      if (Math.random() < vb.doubleDropChance) qty *= 2;
      gained[mId] = (gained[mId] || 0) + qty;
      state.materials[mId] = (state.materials[mId] || 0) + qty;
    }
    return Object.entries(gained).map(([id, qty]) => ({ id, qty }));
  }

  function checkVictory(gym) {
    if (gym.phase2 && !battle.phase2Active && battle.enemyHp <= Math.round(battle.enemyMaxHp * 0.5) && battle.enemyHp > 0) {
      battle.phase2Active = true;
      showSlashCutin('phase2', `${gym.name.toUpperCase()} · FASE 2`, gym.phase2WeakType ? `¡Cambia debilidad a ${DATA.TYPES[gym.phase2WeakType]?.name || ''}!` : '¡Ahora ataca más feroz!', gym.portrait);
      showBossSpeech([{ vi: 'Bây giờ', es: 'ahora' }, { vi: 'nghiêm túc!', es: '¡en serio!' }], { stepMs: 240, holdMs: 1850 });
    }
    if (battle.enemyHp <= 0) {
      clearComboRibbon();
      clearBossSpeech();
      stopClashHum();
      FX.stopClash();

      if (battle.mode === 'endless') {
        playKoSwell();
        FX.confetti(34);
        if (battle.wave % 5 === 0) {
          const ingId = battle.wave >= 15 ? 'ingot_dragon' : battle.wave >= 10 ? 'ingot_gold' : battle.wave >= 5 ? 'ingot_silver' : 'ingot_copper';
          state.materials[ingId] = (state.materials[ingId] || 0) + 1;
          toast(`👑 ¡Jefe de Oleada ${battle.wave}! +1 ${MATERIALS_MAP[ingId]?.name || ingId}`);
        }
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

      if (battle.phase === 'ko_seq') return true;
      battle.phase = 'ko_seq';
      patchBattleUI();
      stopBattleTicker();
      state.stats.koFinishers = (state.stats.koFinishers || 0) + 1;
      playKoSwell();
      FX.playKoSequence(gym, battle.lastWinningPhrase || 'CHIẾN THẮNG!', () => {
        if (!battle) return;
        battle.finished = 'win';
        state.stats.battlesWon += 1;
        const isSubboss = battle.mode === 'subboss';
        const isSpecialist = battle.mode === 'specialist';
        const isLeague = battle.mode === 'league' || !!gym.isLeague;
        if (isSubboss) {
          state.subbossWins[gym.id] = (state.subbossWins[gym.id] || 0) + 1;
        } else if (isSpecialist) {
          state.specialistWins[gym.id] = (state.specialistWins[gym.id] || 0) + 1;
        } else if (isLeague) {
          state.leagueWins[gym.id] = (state.leagueWins[gym.id] || 0) + 1;
        } else {
          state.gymWins[gym.id] = (state.gymWins[gym.id] || 0) + 1;
        }
        state.chestCharge = Math.min(3, (state.chestCharge || 0) + 1);
        recordQuestProgress('win', 1);

        const diff = DATA.DIFFICULTIES[state.difficulty] || DATA.DIFFICULTIES.desafio;
        const coinRelicMult = 1 + (state.relics.luckyCoin || 0) * 0.25;
        const vb = getVillageBonuses();
        const firstTime = isSubboss
          ? (state.subbossWins[gym.id] || 0) === 1
          : isSpecialist
            ? (state.specialistWins[gym.id] || 0) === 1
            : isLeague
              ? !state.leagueCleared.includes(gym.id)
              : !state.badges.includes(gym.id);
        const hpRatio = battle.playerHp / battle.playerMaxHp;
        let stars = 1;
        if (hpRatio >= 0.55) stars = 2;
        if (battle.mistakesInBattle === 0 || state.difficulty === 'maestro') stars = 3;
        if (battle.mistakesInBattle === 0) state.stats.perfectWins = (state.stats.perfectWins || 0) + 1;
        const prevStars = !isSubboss && !isSpecialist && !isLeague ? (state.gymStars[gym.id] || 0) : 0;
        if (!isSubboss && !isSpecialist && !isLeague) state.gymStars[gym.id] = Math.max(prevStars, stars);
        battle.earnedStars = stars;
        battle.firstTimeWin = firstTime;

        let rank = 'C';
        if (battle.mistakesInBattle === 0 && (battle.parriesInBattle >= 1 || battle.breaksInBattle >= 1)) rank = 'S';
        else if (battle.mistakesInBattle <= 1 && hpRatio >= 0.5) rank = 'A';
        else if (hpRatio >= 0.3) rank = 'B';
        battle.duelRank = rank;

        const mult = (firstTime ? 1.2 : 0.6) * diff.rewardMult;
        const w = Math.round(gym.rewardWisdom * mult * vb.wisdomBattleMult);
        const d = Math.round(gym.rewardDong * mult * coinRelicMult);
        const e = Math.round(gym.rewardEssence * mult);
        state.wisdom += w;
        state.dong += d;
        state.essence += e;
        if (!isSubboss && !isSpecialist && !isLeague && firstTime) state.badges.push(gym.id);
        if (isLeague && firstTime) {
          state.leagueCleared.push(gym.id);
          if (state.leagueCleared.length >= 6) state.leagueChampion = true;
        }

        const dropPool = (gym.dropPool && gym.dropPool.length ? gym.dropPool : gym.allowedCards).filter((id) => CARDS_MAP[id]);
        const dropCount = (isSubboss ? 1 : 2) + (state.relics.scholarSeal || 0) + (stars > prevStars && prevStars > 0 ? 1 : 0) + (Math.random() < vb.doubleDropChance ? 1 : 0);
        const drops = [];
        for (let i = 0; i < dropCount; i++) {
          drops.push(grantCardDrop(dropPool[Math.floor(Math.random() * dropPool.length)]));
        }
        const regionOrder = (GYMS_MAP[battle.regionId] && GYMS_MAP[battle.regionId].order) || gym.order || 1;
        const matDrops = grantBattleMaterials(regionOrder);
        if (isLeague && gym.rewardIngot) {
          const iq = gym.rewardIngotQty || 1;
          state.materials[gym.rewardIngot] = (state.materials[gym.rewardIngot] || 0) + iq;
          matDrops.push({ id: gym.rewardIngot, qty: iq });
        }
        const winsCount = isSubboss ? state.subbossWins[gym.id] : isSpecialist ? state.specialistWins[gym.id] : isLeague ? state.leagueWins[gym.id] : state.gymWins[gym.id];
        battle.drops = drops;
        battle.winRewards = { w, d, e, firstTime, wins: winsCount, stars, rank, materials: matDrops, isSubboss, isSpecialist, isLeague };
        playSfx('victoryFanfare');
        setTimeout(() => playSfx('starPop'), 180);
        if (stars >= 2) setTimeout(() => playSfx('starPop'), 360);
        if (stars >= 3) setTimeout(() => playSfx('starPop'), 540);
        persist();
        updateHud();
        patchBattleUI();
      });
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
    const total = Math.round(coins * bonusMult * (getHeroBonuses().coinMult || 1));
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
    const vb = getVillageBonuses();
    battle.overdrive = Math.min(100, battle.overdrive + Math.round(amount * odMult * vb.odChargeMult * (getHeroBonuses().odMult || 1)));
    if (battle.overdrive >= 100) {
      battle.overdriveReady = true;
      playSfx('fusionReady');
      toast('🐉 ¡ALIENTO DEL DRAGÓN al 100 %! Pulsa ¡DESATAR!');
    }
  }

  function showFastRibbon(fb, isNewPhrase = false) {
    if (!battle) return;
    clearComboRibbon();
    battle.comboRibbon = fb;
    const slot = document.getElementById('battle-combo-ribbon');
    if (slot) {
      slot.innerHTML = `<div class="combo-ribbon ${isNewPhrase ? 'new-phrase' : ''}">
        <span class="cr-vi">${esc(fb.vi)}</span>
        <span class="cr-es">${esc(fb.spoken || fb.literal || '')}</span>
        <button type="button" class="cr-btn" id="btn-cr-info">📖</button>
      </div>`;
      const ib = document.getElementById('btn-cr-info');
      if (ib) ib.onclick = () => { if (battle.autoNextTimer) clearTimeout(battle.autoNextTimer); openFeedbackModal(fb); };
    }
    scheduleNextTurnFast(1450);
  }

  function openFeedbackModal(fb) {
    if (!fb) return;
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${esc(fb.vi || 'Detalle')}</h3>
        <button type="button" class="modal-close" id="btn-close-modal">✕</button>
      </div>
      <div class="fb-detail" style="margin-bottom:6px"><strong>Literal:</strong> ${esc(fb.literal || '')}</div>
      <div class="fb-detail" style="margin-bottom:6px"><strong>Hablado:</strong> ${esc(fb.spoken || '')}</div>
      ${fb.phonetic ? `<div class="fb-detail" style="margin-bottom:8px"><strong>Pronunciación:</strong> ${esc(fb.phonetic)}</div>` : ''}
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

  function useBattleItem(itemId) {
    if (isBattleLocked()) return;
    const qty = state.items[itemId] || 0;
    if (qty <= 0) { toast('Compra más en la pestaña Tienda.'); return; }
    if (itemId === 'coffee') {
      if (battle.playerHp >= battle.playerMaxHp) { toast('Tu HP ya está al máximo.'); return; }
      state.items.coffee -= 1;
      const heal = Math.round(battle.playerMaxHp * 0.4);
      battle.playerHp = Math.min(battle.playerMaxHp, battle.playerHp + heal);
      battle.energy = Math.min(battle.maxEnergy + (battle.endlessBlessings.extraEnergy || 0), battle.energy + 1);
      playSfx('coin');
      FX.burstArena(false, ['#38e6b4', '#fff'], 16);
      triggerFx(`+${heal} HP`, 'heal', null, '¡CAFÉ +1⚡!', 'fusion');
      toast(`☕ +${heal} HP y +1⚡`);
    } else if (itemId === 'freeze') {
      state.items.freeze -= 1;
      battle.freezeUntil = Date.now() + 14000;
      showBossSpeech([{ vi: 'Lạnh quá…!', es: '¡qué frío!' }], { stepMs: 220, holdMs: 1650 });
      playSfx('shield');
      FX.burstArena(true, ['#7ce7ff', '#fff'], 20);
      triggerFx('❄', 'shield', null, '¡CONGELADO!', '');
      toast('🧊 El profesor pierde su próximo ataque.');
    } else if (itemId === 'chili') {
      if (battle.chiliActive) { toast('¡Ya tienes el Chile activo!'); return; }
      state.items.chili -= 1;
      battle.chiliActive = true;
      playSfx('fusionReady');
      FX.burstArena(false, ['#ff7a18', '#ff3b30', '#ffe066'], 16);
      toast('🔥 Próximo golpe ×2 daño y rompe Escudo.');
    } else if (itemId === 'lantern') {
      state.items.lantern -= 1;
      if (!battle.noAids) {
        battle.hintRevealed = true;
        battle.mistCleared = true;
      }
      if (battle.mission && battle.mission.kind === 'recipe') battle.lanternTargetId = battle.mission.recipe.cards[0];
      else if (battle.mission && battle.mission.kind === 'word') battle.lanternTargetId = battle.mission.card.id;
      playSfx('fusionReady');
      toast(battle.noAids ? '🏮 Modo Sin Ayudas: 1.ª carta iluminada (traducciones siguen ocultas).' : '🏮 Pistas reveladas y 1.ª carta señalada.');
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
      [...appEl.classList].forEach((cl) => {
        if (cl.startsWith('skin-') || cl.startsWith('aura-')) appEl.classList.remove(cl);
      });
      if (state.gacha) {
        appEl.classList.add(`skin-${state.gacha.equippedSkin || 'skin_default'}`);
        appEl.classList.add(`aura-${state.gacha.equippedAura || 'aura_default'}`);
      }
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
        if (activeSubmapId === 'league') renderLeagueView(main);
        else if (activeSubmapId && SUBMAPS_MAP[activeSubmapId]) renderSubmapView(main, activeSubmapId);
        else renderGymMap(main);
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
        <span class="map-stats-pill">★${totalStars}/18 · ${ownedCount}/${DATA.CARDS.length}</span>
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
            ${isTarget ? `<div class="map-player-token"><img src="${esc(getEquippedHero().portrait)}" alt="" /></div>` : ''}
            <div class="map-node-ring">
              <img class="map-node-img" src="${esc(g.portrait)}" alt="${esc(g.name)}" />
              <span class="map-node-star">${cleared ? '✓' : unlocked ? g.order : '🔒'}</span>
            </div>
            <span class="map-node-label">${g.order}. ${esc(g.city)}</span>
            ${cleared ? `<span class="map-node-stars">${'★'.repeat(st)}${'☆'.repeat(Math.max(0, 3 - st))}</span>` : ''}
          </button>`;
        }).join('')}

        <button type="button" class="map-fab map-fab-left" id="btn-open-endless" title="Torneo Mixto: rivales y temas de regiones visitadas">🐉 Torneo · ${getVisitedRegionIds().length}r${state.endless.bestWave ? ` (O.${state.endless.bestWave})` : ''}</button>
        <button type="button" class="map-fab map-fab-league ${isLeagueUnlocked() ? 'unlocked' : ''}" id="btn-open-league" title="Liga Dragón: 6 líderes potenciados sin ayudas">
          🏆 Liga ${state.leagueCleared.length}/6
        </button>
        <button type="button" class="map-fab map-fab-gacha" id="btn-open-gacha" title="Altar Gacha Diario Gratis: personajes y estilo">
          ⛩ Gacha${hasDailyGacha() ? '<span class="badge-dot"></span>' : ''}
        </button>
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
          ${(() => {
            const sm = SUBMAPS_MAP[selGym.id];
            const prog = getSubmapProgress(sm);
            return `<div class="boss-drawer-sub">${esc(selGym.city)} · Etapas ${prog.done}/${prog.total} · ${weakInfo ? `Débil: ${weakInfo.icon} ${esc(weakInfo.name)}` : ''}</div>
            ${renderBossLoadoutChips(selGym, 'gym')}
            ${sm ? `<div class="boss-drawer-lore">${esc(sm.vocabFocus)}</div>` : ''}`;
          })()}
          ${!selUnlocked && selGate.checks.length ? `
            <div class="gate-list">
              ${selGate.checks.map((c) => `<span class="gate-pill ${c.ok ? 'ok' : ''}">${esc(c.text)}</span>`).join('')}
            </div>
          ` : `
            <div class="gym-tags" style="margin-bottom:0">
              <span class="chip chip-danger">Líder: Sin Ayudas</span>
              ${selGym.shield ? `<span class="chip chip-shield">🛡 Escudo</span>` : ''}
              ${selGym.trapRate > 0 ? `<span class="chip chip-gold">Tonos</span>` : ''}
              ${selGym.phase2 ? `<span class="chip chip-danger">2 Fases</span>` : ''}
            </div>
          `}
          <div class="boss-drawer-cta">
            <button type="button" class="btn btn-soft btn-sm" id="btn-map-review">📖 Repasar</button>
            <button type="button" class="btn ${selUnlocked ? 'btn-arcade' : 'btn-soft'} btn-sm" id="btn-map-fight" ${selUnlocked ? '' : 'disabled'}>
              ${selUnlocked ? '🗺️ Entrar al Submapa' : 'Bloqueado'}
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
    if (fightBtn && selUnlocked) fightBtn.onclick = () => { playSfx('cardPick'); activeSubmapId = selGym.id; selectedStageId = null; render(); };

    const revBtn = document.getElementById('btn-map-review');
    if (revBtn) revBtn.onclick = () => openSubmapReviewModal(selGym.id);

    const leagueBtn = document.getElementById('btn-open-league');
    if (leagueBtn) leagueBtn.onclick = () => { playSfx('cardPick'); activeSubmapId = 'league'; render(); };

    const endBtn = document.getElementById('btn-open-endless');
    if (endBtn) endBtn.onclick = startEndlessBattle;

    const misBtn = document.getElementById('btn-open-missions');
    if (misBtn) misBtn.onclick = () => openMissionsModal('quests');
    const gachaBtn = document.getElementById('btn-open-gacha');
    if (gachaBtn) gachaBtn.onclick = () => openGachaModal('summon');
  }

  function renderSubmapView(main, regionId) {
    const sm = SUBMAPS_MAP[regionId];
    if (!sm) { activeSubmapId = null; renderGymMap(main); return; }
    markRegionVisited(regionId);
    const regionGym = GYMS_MAP[regionId];
    const prog = getSubmapProgress(sm);
    const stageObjs = sm.stages.map((st, idx) => {
      const enc = st.kind === 'gym' ? GYMS_MAP[st.gymRef || st.id] : st;
      const unlocked = isSubmapStageUnlocked(sm, idx);
      const cleared = st.kind === 'gym'
        ? state.badges.includes(enc.id)
        : st.kind === 'specialist'
          ? (state.specialistWins[enc.id] || 0) >= 1
          : (state.subbossWins[enc.id] || 0) >= 1;
      const wins = st.kind === 'gym'
        ? (state.gymWins[enc.id] || 0)
        : st.kind === 'specialist'
          ? (state.specialistWins[enc.id] || 0)
          : (state.subbossWins[enc.id] || 0);
      return { st, enc, idx, unlocked, cleared, wins };
    });

    if (!selectedStageId || !stageObjs.some((s) => s.enc.id === selectedStageId)) {
      const firstOpen = stageObjs.find((s) => s.unlocked && !s.cleared) || stageObjs[0];
      selectedStageId = firstOpen.enc.id;
    }
    const sel = stageObjs.find((s) => s.enc.id === selectedStageId) || stageObjs[0];
    const weakInfo = DATA.TYPES[sel.enc.weakType];
    const missedInRegion = sm.reviewCards.filter((id) => (state.missedCards || {})[id] > 0).length;

    main.innerHTML = `<div class="submap-screen">
      <div class="submap-hero" style="background-image:linear-gradient(180deg, rgba(16,10,5,0.45), rgba(16,10,5,0.88)), url('${esc(sm.backdrop)}')">
        <div class="submap-top-row">
          <button type="button" class="btn btn-soft btn-sm" id="btn-submap-back">← Mapa</button>
          <span class="chip chip-gold">Etapas ${prog.done}/${prog.total}</span>
          <button type="button" class="btn btn-primary btn-sm" id="btn-submap-review">📖 Repasar${missedInRegion ? ` (${missedInRegion})` : ''}</button>
        </div>
        <div class="submap-titles">
          <h2 class="submap-name">${regionGym.order}. ${esc(sm.name)}</h2>
          <div class="submap-vi">${esc(sm.viName)}</div>
        </div>
        <p class="submap-lore">${esc(sm.lore)}</p>
        <div class="submap-focus">🎯 ${esc(sm.vocabFocus)}</div>
      </div>

      <div class="submap-trail">
        ${stageObjs.map((obj) => {
          const isBoss = obj.st.kind === 'gym';
          const isSpec = obj.st.kind === 'specialist';
          const isSel = obj.enc.id === sel.enc.id;
          return `<button type="button" class="substage-node ${isBoss ? 'is-boss no-aids' : isSpec ? 'is-specialist' : ''} ${obj.cleared ? 'cleared' : ''} ${!obj.unlocked ? 'locked' : ''} ${isSel ? 'selected' : ''}" data-pick-stage="${esc(obj.enc.id)}">
            <div class="substage-portrait-wrap">
              <img src="${esc(obj.enc.portrait)}" alt="${esc(obj.enc.name)}" />
              <span class="substage-step">${obj.cleared ? '✓' : !obj.unlocked ? '🔒' : isBoss ? '👑' : isSpec ? '🎯' : obj.idx + 1}</span>
            </div>
            <div class="substage-info">
              <div class="substage-name">${esc(obj.enc.name)}</div>
              <div class="substage-role">${isBoss ? 'Líder Regional · Mixto · Sin Ayudas' : isSpec ? `🎯 Especialista · ${esc(obj.enc.specialty ? obj.enc.specialty.tag : obj.enc.title)}` : esc(obj.enc.title)}</div>
              <div class="substage-tags">
                <span class="chip">HP ${obj.enc.hp}</span>
                ${isBoss ? '<span class="chip chip-danger">Mixto · Sin ayudas</span>' : isSpec ? '<span class="chip chip-gold">Tema delicado</span>' : '<span class="chip chip-jade">Con ayudas</span>'}
                ${obj.wins > 0 ? `<span class="chip chip-gold">${obj.wins}v</span>` : ''}
              </div>
            </div>
          </button>`;
        }).join('')}
      </div>

      <section class="boss-drawer" aria-label="Rival seleccionado del submapa">
        <img class="boss-drawer-img" src="${esc(sel.enc.portrait)}" alt="${esc(sel.enc.name)}" />
        <div class="boss-drawer-info">
          <div class="boss-drawer-head">
            <h2 class="boss-drawer-name">${esc(sel.enc.name)}</h2>
            <span class="chip ${sel.st.kind === 'gym' ? 'chip-danger' : sel.st.kind === 'specialist' ? 'chip-gold' : 'chip-jade'}">${sel.st.kind === 'gym' ? 'MIXTO · SIN AYUDAS' : sel.st.kind === 'specialist' ? 'ESPECIALISTA' : 'PRÁCTICA'}</span>
          </div>
          <div class="boss-drawer-sub">${esc(sel.enc.city)} · ATB ${sel.enc.atbSec}s ${weakInfo ? `· Débil: ${weakInfo.icon} ${esc(weakInfo.name)}` : ''}</div>
          ${renderBossLoadoutChips(sel.enc, sel.st.kind === 'gym' ? 'gym' : sel.st.kind === 'specialist' ? 'specialist' : 'subboss')}
          <div class="boss-drawer-lore">${sel.st.kind === 'gym'
            ? 'Prueba mixta inversa (ES→VI) sin ayudas ni audio: lee tu intención en español y forma el vietnamita con cartas en blanco.'
            : sel.st.kind === 'specialist'
              ? esc((sel.enc.specialty && sel.enc.specialty.tip) || 'Domina el tema delicado de la región.')
              : 'Entrenamiento previo con ilustraciones y ayudas para dominar el vocabulario de la región.'}</div>
          <div class="boss-drawer-cta">
            <span class="gym-rewards">+${sel.enc.rewardWisdom}✦ +${sel.enc.rewardDong}₫ · +${sel.enc.rewardEssence}◈</span>
            <button type="button" class="btn ${sel.unlocked ? 'btn-arcade' : 'btn-soft'} btn-sm" id="btn-stage-fight" ${sel.unlocked ? '' : 'disabled'}>
              ${sel.unlocked ? '⚔ ¡Combatir!' : 'Vence al anterior'}
            </button>
          </div>
        </div>
      </section>
    </div>`;

    document.getElementById('btn-submap-back').onclick = () => { playSfx('cardPick'); activeSubmapId = null; render(); };
    document.getElementById('btn-submap-review').onclick = () => openSubmapReviewModal(regionId);
    main.querySelectorAll('[data-pick-stage]').forEach((btn) => {
      btn.onclick = () => { playSfx('cardPick'); selectedStageId = btn.dataset.pickStage; render(); };
    });
    const fb = document.getElementById('btn-stage-fight');
    if (fb && sel.unlocked) {
      fb.onclick = () => startBattle(sel.enc.id, sel.st.kind === 'gym' ? 'gym' : sel.st.kind === 'specialist' ? 'specialist' : 'subboss');
    }
  }

  function renderLeagueView(main) {
    const unlocked = isLeagueUnlocked();
    if (unlocked && !state.visitedLeague) { state.visitedLeague = true; persist(); }
    const clearedCount = (state.leagueCleared || []).length;
    main.innerHTML = `<div class="submap-screen league-screen">
      <div class="league-banner">
        <div class="submap-top-row">
          <button type="button" class="btn btn-soft btn-sm" id="btn-league-back">← Mapa</button>
          <span class="chip chip-gold">🏆 ${clearedCount}/6</span>
        </div>
        <h2 class="league-title">Liga Dragón · Giải Đấu Rồng Việt</h2>
        <p class="league-sub">Los 6 líderes regionales potenciados (HP ×1.65+, ATK ×1.3, Escudo y 2 Fases). <strong>Todas las batallas son Sin Ayudas (ES→VI)</strong>: sin audio ni dibujos, lees tu intención en español y formas el vietnamita; la revelación completa aparece al confirmar el ataque.</p>
        ${state.leagueChampion ? '<div class="league-crown-badge">👑 ¡CAMPEÓN DE LA LIGA DRAGÓN!</div>' : !unlocked ? `<div class="league-lock-note">🔒 Consigue las 6 medallas regionales para desbloquear la Liga (${state.badges.length}/6).</div>` : ''}
      </div>

      <div class="league-grid">
        ${(DATA.LEAGUE_BOSSES || []).map((b) => {
          const cleared = (state.leagueCleared || []).includes(b.id);
          const wins = (state.leagueWins || {})[b.id] || 0;
          const ing = MATERIALS_MAP[b.rewardIngot];
          return `<div class="league-card ${cleared ? 'cleared' : ''} ${!unlocked ? 'locked' : ''}">
            <div class="league-card-top">
              <img class="league-portrait" src="${esc(b.portrait)}" alt="${esc(b.name)}" />
              <div class="league-meta">
                <div class="league-boss-name">${esc(b.name)}</div>
                <div class="league-boss-city">${esc(b.city)} · HP ${b.hp} · ATB ${b.atbSec}s</div>
                <div class="gym-tags" style="margin:3px 0 0">
                  <span class="chip chip-danger">Sin Ayudas</span>
                  ${ing ? `<span class="chip mat-drop-chip"><img src="${esc(ing.img)}" alt="" />+${b.rewardIngotQty || 1}</span>` : ''}
                  ${cleared ? `<span class="chip chip-jade">✓ ${wins}v</span>` : ''}
                </div>
                ${renderBossLoadoutChips(b, 'league')}
              </div>
            </div>
            <div class="league-card-actions">
              <button type="button" class="btn btn-soft btn-sm" data-league-review="${esc(b.regionId)}">📖 Repasar</button>
              <button type="button" class="btn ${unlocked ? 'btn-arcade' : 'btn-soft'} btn-sm" data-league-fight="${esc(b.id)}" ${unlocked ? '' : 'disabled'}>
                ${unlocked ? (cleared ? '↻ Revancha' : '⚔ Desafiar') : '🔒 Bloqueado'}
              </button>
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>`;

    document.getElementById('btn-league-back').onclick = () => { playSfx('cardPick'); activeSubmapId = null; render(); };
    main.querySelectorAll('[data-league-review]').forEach((btn) => {
      btn.onclick = () => openSubmapReviewModal(btn.dataset.leagueReview);
    });
    main.querySelectorAll('[data-league-fight]').forEach((btn) => {
      btn.onclick = () => { if (unlocked) startBattle(btn.dataset.leagueFight, 'league'); };
    });
  }

  function openSubmapReviewModal(regionId) {
    const sm = SUBMAPS_MAP[regionId] || DATA.SUBMAPS[0];
    if (!sm) return;
    let tab = 'drill';
    const poolIds = sm.reviewCards.filter((id) => CARDS_MAP[id]);
    const recIds = sm.reviewRecipes.filter((id) => RECIPES_MAP[id]);
    let drillCard = null;
    let drillOptions = [];
    let drillAnswered = null;

    const pickDrill = () => {
      const missedFirst = poolIds.filter((id) => (state.missedCards || {})[id] > 0);
      const source = missedFirst.length && Math.random() < 0.7 ? missedFirst : poolIds;
      const cid = source[Math.floor(Math.random() * source.length)] || DATA.CARDS[0].id;
      drillCard = CARDS_MAP[cid];
      const distractors = DATA.CARDS.filter((c) => c.id !== cid).sort(() => Math.random() - 0.5).slice(0, 3);
      drillOptions = [drillCard, ...distractors].sort(() => Math.random() - 0.5);
      drillAnswered = null;
    };
    pickDrill();

    const draw = () => {
      const missedCount = poolIds.filter((id) => (state.missedCards || {})[id] > 0).length;
      if (tab === 'drill') {
        openModal(`
          <div class="modal-head">
            <h3 class="modal-title">📖 Repaso · ${esc(sm.name)}</h3>
            <button type="button" class="modal-close" id="btn-close-modal">✕</button>
          </div>
          <div class="review-tabs">
            <button type="button" class="filter-pill active" id="rtab-drill">🧠 Práctica Sin Pistas</button>
            <button type="button" class="filter-pill" id="rtab-gloss">📖 Glosario${missedCount ? ` (${missedCount})` : ''}</button>
          </div>
          <div class="review-drill-card">
            ${drillAnswered ? `
              <img class="review-reveal-img" src="assets/images/cards/${esc(drillCard.id)}.webp" alt="${esc(drillCard.spoken)}" />
            ` : `
              <div class="review-blank-wrap">
                <img class="vc-blank-bg" src="assets/images/card_master_blank.webp" alt="" />
                <div class="review-blank-vi">${esc(drillCard.vi)}</div>
              </div>
            `}
            <div class="audio-row" style="justify-content:center;margin:8px 0">
              <button type="button" class="audio-btn" id="rev-audio-norm">▶ Normal</button>
              <button type="button" class="audio-btn slow" id="rev-audio-slow">🐢 Lento</button>
            </div>
            <div class="review-opt-grid">
              ${drillOptions.map((op) => {
                const isRight = op.id === drillCard.id;
                const cls = drillAnswered ? (isRight ? 'correct' : op.id === drillAnswered ? 'wrong' : '') : '';
                return `<button type="button" class="review-opt-btn ${cls}" data-rev-pick="${esc(op.id)}" ${drillAnswered ? 'disabled' : ''}>${esc(op.spoken)}</button>`;
              }).join('')}
            </div>
            ${drillAnswered ? `
              <div class="fb-detail" style="margin-top:8px;text-align:left">
                <div><strong>${esc(drillCard.vi)}</strong> · ${esc(drillCard.spoken)}</div>
                <div><strong>Literal:</strong> ${esc(drillCard.literal)}</div>
                <div><strong>Pronunciación:</strong> ${esc(drillCard.phonetic)}</div>
              </div>
              <button type="button" class="btn btn-arcade btn-block" style="margin-top:8px" id="rev-next-btn">Siguiente palabra →</button>
            ` : '<p class="review-hint">Elige el significado correcto antes de ver el dibujo y la traducción literal.</p>'}
          </div>
        `);
      } else {
        openModal(`
          <div class="modal-head">
            <h3 class="modal-title">📖 Glosario · ${esc(sm.name)}</h3>
            <button type="button" class="modal-close" id="btn-close-modal">✕</button>
          </div>
          <div class="review-tabs">
            <button type="button" class="filter-pill" id="rtab-drill">🧠 Práctica Sin Pistas</button>
            <button type="button" class="filter-pill active" id="rtab-gloss">📖 Glosario${missedCount ? ` (${missedCount})` : ''}</button>
          </div>
          <div class="review-gloss-list">
            ${sm.delicateTopic ? `<div class="review-delicate-box">
              <div class="rd-title">🎯 Tema delicado · ${esc(sm.delicateTopic.title)}</div>
              <div class="rd-tip">${esc(sm.delicateTopic.tip)}</div>
              <div class="review-pair-list">
                ${(sm.delicateTopic.trapIds || []).map((tid) => {
                  const tr = TRAPS_MAP[tid];
                  if (!tr) return '';
                  return `<div class="review-pair-group">
                    ${tr.options.map((op) => `<button type="button" class="review-pair-btn" data-rg-audio="${esc(op.audio)}" data-rg-vi="${esc(op.vi)}" data-rg-rate="0.9"><strong>${esc(op.vi)}</strong><span>${esc(op.literal)}</span></button>`).join('')}
                  </div>`;
                }).join('')}
              </div>
            </div>` : ''}
            ${poolIds.map((id) => {
              const c = CARDS_MAP[id];
              const missed = (state.missedCards || {})[id] || 0;
              return `<div class="review-gloss-item ${missed ? 'is-missed' : ''}">
                <img src="assets/images/cards/${esc(c.id)}.webp" alt="${esc(c.vi)}" />
                <div class="rg-info">
                  <div class="rg-top"><strong>${esc(c.vi)}</strong>${missed ? '<span class="missed-pill">⚠ Reforzar</span>' : ''}</div>
                  <div class="rg-es">${esc(c.spoken)} · <em>Lit: ${esc(c.literal)}</em></div>
                  <div class="rg-phon">🗣 ${esc(c.phonetic)}</div>
                </div>
                <div class="rg-audio">
                  <button type="button" class="audio-btn" data-rg-audio="${esc(c.audio)}" data-rg-vi="${esc(c.vi)}" data-rg-rate="1">▶</button>
                  <button type="button" class="audio-btn slow" data-rg-audio="${esc(c.audio)}" data-rg-vi="${esc(c.vi)}" data-rg-rate="0.72">🐢</button>
                </div>
              </div>`;
            }).join('')}
            ${recIds.length ? `<h4 class="rg-subhead">Frases clave (${recIds.length})</h4>` + recIds.map((id) => {
              const r = RECIPES_MAP[id];
              return `<div class="review-gloss-item is-phrase">
                <div class="rg-info">
                  <div class="rg-top"><strong>${esc(r.vi)}</strong></div>
                  <div class="rg-es">${esc(r.spoken)} · <em>Lit: ${esc(r.literal)}</em></div>
                </div>
                <button type="button" class="audio-btn" data-rg-audio="${esc(r.audio)}" data-rg-vi="${esc(r.vi)}" data-rg-rate="1">▶</button>
              </div>`;
            }).join('') : ''}
          </div>
        `);
      }

      const closeBtn = document.getElementById('btn-close-modal');
      if (closeBtn) closeBtn.onclick = closeModal;
      const td = document.getElementById('rtab-drill');
      const tg = document.getElementById('rtab-gloss');
      if (td) td.onclick = () => { tab = 'drill'; draw(); };
      if (tg) tg.onclick = () => { tab = 'gloss'; draw(); };

      if (tab === 'drill') {
        const na = document.getElementById('rev-audio-norm');
        const sa = document.getElementById('rev-audio-slow');
        if (na) na.onclick = () => playNeuralAudio(drillCard.audio, 1.0, na, drillCard.vi);
        if (sa) sa.onclick = () => playNeuralAudio(drillCard.audio, 0.72, sa, drillCard.vi);
        document.querySelectorAll('[data-rev-pick]').forEach((btn) => {
          btn.onclick = () => {
            if (drillAnswered) return;
            drillAnswered = btn.dataset.revPick;
            if (drillAnswered === drillCard.id) {
              clearMissedCard(drillCard.id);
              state.wisdom += 8;
              state.dong += 5;
              state.stats.practiceClicks = (state.stats.practiceClicks || 0) + 1;
              recordQuestProgress('practice', 1);
              playSfx('coin');
              toast('✅ ¡Correcto! +8✦ +5₫');
            } else {
              markMissedCard(drillCard.id);
              playSfx('error');
              toast(`Era «${drillCard.spoken}»`);
            }
            playNeuralAudio(drillCard.audio, 1.0, null, drillCard.vi);
            persist();
            updateHud();
            draw();
          };
        });
        const nb = document.getElementById('rev-next-btn');
        if (nb) nb.onclick = () => { pickDrill(); draw(); };
      } else {
        document.querySelectorAll('[data-rg-audio]').forEach((btn) => {
          btn.onclick = () => playNeuralAudio(btn.dataset.rgAudio, Number(btn.dataset.rgRate || 1), btn, btn.dataset.rgVi);
        });
      }
    };
    draw();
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

  function renderMiniToneSvg(toneId) {
    const info = DATA.TONES[toneId];
    if (!info) return '';
    return `<svg class="mini-tone-svg" viewBox="0 0 60 36" aria-hidden="true"><polyline points="${info.points}" fill="none" stroke="${info.color}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  function mountBattleShell(main) {
    const gym = getActiveEncounter();
    const hero = getEquippedHero();
    main.innerHTML = `<div class="view-pad battle-pad">
      <header class="battle-hud-top">
        <div class="battle-hud-nav">
          <button type="button" class="btn-retreat" id="btn-leave-battle" aria-label="Retirarse del combate">🏳 Retirada</button>
          <div class="battle-turn-pill is-player" id="battle-turn-pill">🟦 TU TURNO · T${battle.turn}</div>
          <div class="battle-hud-tools">
            <span class="chip chip-jade" id="battle-city-chip">${battle.mode === 'endless' ? `🌊 O.${battle.wave}` : esc(gym.city)}</span>
            <button type="button" class="battle-flow-pill ${state.fastFlow ? 'fast' : ''}" id="btn-flow-toggle" title="Ritmo rápido / Modo estudio">${state.fastFlow ? '⚡' : '📖'}</button>
            <button type="button" class="hud-tool-btn" id="btn-battle-sfx" title="Sonidos del juego">${state.sfxMuted ? '🔇' : '🔊'}</button>
          </div>
        </div>

        <div class="battle-hud-fighters">
          <div class="bh-fighter bh-enemy">
            <img class="bh-avatar-img" src="${esc(gym.portrait)}" alt="${esc(gym.name)}" />
            <div class="bh-meta">
              <div class="bh-row">
                <span class="bh-name" id="enemy-name">${esc(gym.name)}</span>
                <span class="bh-hp-txt" id="enemy-hp-txt">${battle.enemyHp}/${battle.enemyMaxHp}</span>
              </div>
              <div class="hp-track">
                <div class="hp-trail" id="enemy-hp-trail" style="width:100%"></div>
                <div class="hp-fill" id="enemy-hp-fill" style="width:100%"></div>
              </div>
              <div class="bh-sub">
                <div class="posture-row" id="enemy-posture-row" title="Postura: al vaciarla el rival se tambalea (×1.6 daño)"></div>
                <div class="fh-status" id="enemy-status"></div>
              </div>
            </div>
          </div>

          <div class="bh-fighter bh-player">
            <div class="bh-meta">
              <div class="bh-row">
                <span class="bh-hp-txt" id="player-hp-txt">${battle.playerHp}/${battle.playerMaxHp}</span>
                <span class="bh-name">Tú</span>
              </div>
              <div class="hp-track">
                <div class="hp-trail" id="player-hp-trail" style="width:100%"></div>
                <div class="hp-fill" id="player-hp-fill" style="width:100%"></div>
              </div>
              <div class="bh-sub">
                <div class="atb-wrap" id="player-od-wrap" title="Aliento del Dragón: Ultimate + 2T aura">
                  <span class="atb-lbl" id="player-od-lbl">🐉</span>
                  <div class="od-track" id="player-od-track">
                    <div class="od-fill" id="player-od-fill" style="width:0%"></div>
                  </div>
                </div>
                <div class="fh-status" id="player-status"></div>
              </div>
            </div>
            <div class="bh-avatar player-sprite-wrap" id="player-sprite">
              <img src="${esc(hero.portrait)}" alt="${esc(hero.name)}" />
            </div>
          </div>
        </div>
      </header>

      <div class="arena-box arena-25d-viewport cam-player arena-theme-${gym.theme || 'hanoi'}" id="arena-box">
        <img class="arena-bg" src="${esc(gym.arena)}" alt="Escenario de batalla en ${esc(gym.city)}" />
        <div class="arena-shade-25d"></div>
        <canvas id="arena-fx-canvas" aria-hidden="true"></canvas>

        <div class="camera-rig" id="battle-camera-rig">
          <!-- CAM 2: Tablero 2.5D del Rival -->
          <section class="board-25d enemy-board-25d" aria-label="Tablero del rival">
            <div class="enemy-stage-hero">
              <div class="enemy-standee-col">
                <div class="enemy-sprite-wrap standee-25d" id="enemy-sprite">
                  <img src="${esc(gym.portrait)}" alt="${esc(gym.name)}" />
                  <div class="shield-hex-overlay hidden" id="enemy-shield-hex"></div>
                  <span class="boss-sweat hidden" id="enemy-sweat">💧</span>
                </div>
                <div class="standee-shadow" aria-hidden="true"></div>
              </div>
              <div class="enemy-stage-meta">
                <div class="enemy-turn-banner" id="enemy-turn-banner">⚔ ${esc(gym.name)}</div>
                <div class="enemy-loadout-pedestal" id="enemy-loadout-pedestal"></div>
                <div id="boss-speech-slot" class="boss-speech-slot"></div>
              </div>
            </div>

            <div class="table-stage-3d enemy-stage-3d">
              <div class="table-slab-3d enemy-slab-3d">
                <div class="slab-header">
                  <span class="slab-title" id="enemy-slab-title">🃏 MESA DEL RIVAL</span>
                  <span class="slab-counter" id="enemy-slab-counter">0/0</span>
                </div>
                <div class="atb-track rival-progress-track" aria-hidden="true">
                  <div class="atb-fill" id="enemy-atb-fill" style="width:0%"></div>
                </div>
                <div class="enemy-table-cards" id="enemy-table-cards"></div>
                <div class="enemy-clash-slot hidden" id="enemy-clash-slot"></div>
              </div>
            </div>
          </section>

          <!-- CAM 1: Tu Tablero 2.5D -->
          <section class="board-25d player-board-25d" id="player-board-25d" aria-label="Tu tablero de combate">
            <div id="battle-prompt-slot" class="player-prompt-slot"></div>
            <div id="battle-tray-slot" class="player-tray-slot"></div>
            <div class="battle-hand-scroll" id="battle-hand-slot"></div>
          </section>
        </div>

        <div id="battle-fx-overlay"></div>
        <div class="npc-throw-stage" id="npc-throw-stage" aria-hidden="true"></div>
        <div class="dice-stage-overlay hidden" id="dice-stage-overlay" aria-live="polite"></div>
        <div id="battle-combo-ribbon"></div>
      </div>
    </div>`;

    battleMounted = true;
    FX.attachArena(document.getElementById('arena-fx-canvas'), gym.theme || 'hanoi');

    document.getElementById('btn-leave-battle').onclick = () => {
      if (!battle || battle.finished) {
        stopBattleTicker();
        FX.detachArena();
        hideCutin();
        battleMounted = false;
        battle = null;
        render();
        return;
      }
      const enc = getActiveEncounter();
      openModal(`
        <div class="retreat-modal">
          <h3 class="modal-title">🏳 ¿Retirarse del combate?</h3>
          <p class="modal-sub">Saldrás de este duelo contra <strong>${esc(enc.name)}</strong> y volverás al mapa.</p>
          <div class="retreat-actions">
            <button type="button" class="btn btn-soft btn-3d" id="btn-retreat-cancel">Seguir luchando</button>
            <button type="button" class="btn btn-crimson btn-3d" id="btn-retreat-confirm">🏳 Sí, retirarme</button>
          </div>
        </div>
      `);
      document.getElementById('btn-retreat-cancel').onclick = closeModal;
      document.getElementById('btn-retreat-confirm').onclick = () => {
        closeModal();
        if (battle && Array.isArray(battle.enemyTurnTimers)) {
          battle.enemyTurnTimers.forEach((id) => clearTimeout(id));
        }
        stopBattleTicker();
        FX.detachArena();
        hideCutin();
        battleMounted = false;
        battle = null;
        render();
      };
    };
    document.getElementById('btn-flow-toggle').onclick = () => {
      state.fastFlow = !state.fastFlow;
      persist();
      const btn = document.getElementById('btn-flow-toggle');
      if (btn) { btn.textContent = state.fastFlow ? '⚡' : '📖'; btn.classList.toggle('fast', state.fastFlow); }
      toast(state.fastFlow ? '⚡ Modo Rápido activado.' : '📖 Modo Estudio activado.');
    };
    document.getElementById('btn-battle-sfx').onclick = () => {
      state.sfxMuted = !state.sfxMuted;
      if (state.sfxMuted) stopClashHum();
      persist();
      updateHud();
      document.getElementById('btn-battle-sfx').textContent = state.sfxMuted ? '🔇' : '🔊';
      toast(state.sfxMuted ? 'Efectos RPG silenciados.' : 'Efectos RPG activados.');
    };
  }

  function patchBattleUI() {
    if (!battle || !battleMounted) return;
    const gym = getActiveEncounter();
    const activeWeak = getActiveWeakType(gym);
    const weakInfo = DATA.TYPES[activeWeak];
    const ePct = Math.max(0, Math.min(100, Math.round((battle.enemyHp / battle.enemyMaxHp) * 100)));
    const pPct = Math.max(0, Math.min(100, Math.round((battle.playerHp / battle.playerMaxHp) * 100)));
    const hideHints = !!battle.noAids || (gym.hideHints && !battle.hintRevealed && !battle.mistCleared);
    const isFrozen = Date.now() < (battle.freezeUntil || 0);
    const isDragon = battle.dragonTurns > 0;
    const isClash = battle.phase === 'clash';

    // Topbar
    const cityChip = document.getElementById('battle-city-chip');
    if (cityChip) {
      if (battle.mode === 'endless') {
        const rLbl = gym.tournamentRole === 'specialist' ? 'Especialista' : gym.tournamentRole === 'subboss' ? 'Subjefe' : gym.tournamentRole === 'league' ? 'Liga' : 'Líder';
        cityChip.textContent = `🌊 O.${battle.wave} · ${rLbl}${battle.noAids ? ' · Sin Ayudas' : ''}`;
      } else {
        cityChip.textContent = battle.noAids ? `⚔ ${gym.city} · Sin Ayudas` : gym.city;
      }
    }
    const streakChip = document.getElementById('battle-streak-chip');
    if (streakChip) {
      streakChip.textContent = isClash ? '⚔ CHOQUE' : battle.breakStunned ? '💥 QUIEBRE' : `Racha ${battle.streak}`;
      streakChip.className = `chip ${isClash ? 'chip-danger' : battle.breakStunned || battle.streak >= 2 ? 'chip-gold' : ''}`;
    }

    // Turn pill & 2.5D camera pan control
    const showEnemyCam = !battle.finished && (battle.phase === 'enemy_turn' || battle.phase === 'clash' || battle.phase === 'ko_seq');
    const turnPill = document.getElementById('battle-turn-pill');
    if (turnPill) {
      if (battle.finished === 'win') {
        turnPill.textContent = '🏆 ¡VICTORIA!';
        turnPill.className = 'battle-turn-pill is-win';
      } else if (battle.finished === 'lose') {
        turnPill.textContent = '💀 DERROTA';
        turnPill.className = 'battle-turn-pill is-enemy';
      } else if (isClash) {
        turnPill.textContent = '⚡ ¡CHOQUE TONAL!';
        turnPill.className = 'battle-turn-pill is-clash';
      } else if (battle.phase === 'ko_seq') {
        turnPill.textContent = '💥 ¡GOLPE FINAL!';
        turnPill.className = 'battle-turn-pill is-win';
      } else if (battle.phase === 'enemy_turn') {
        turnPill.textContent = battle.enemyStaggeredTurn ? '💫 RIVAL ATURDIDO' : '🟥 TURNO RIVAL';
        turnPill.className = 'battle-turn-pill is-enemy';
      } else {
        turnPill.textContent = `🟦 TU TURNO · T${battle.turn}`;
        turnPill.className = 'battle-turn-pill is-player';
      }
    }

    // Arena box classes + camera state
    const arena = document.getElementById('arena-box');
    if (arena) {
      arena.classList.toggle('cam-enemy', showEnemyCam);
      arena.classList.toggle('cam-player', !showEnemyCam);
      arena.classList.toggle('arena-dragon', isDragon);
      arena.classList.toggle('arena-frozen', isFrozen);
      arena.classList.toggle('arena-clash', isClash);
      arena.classList.toggle('arena-break', !!battle.breakStunned);
    }

    const eBanner = document.getElementById('enemy-turn-banner');
    if (eBanner) {
      eBanner.textContent = isClash
        ? '⚡ ¡DEFIENDE EL CHOQUE!'
        : battle.enemyStaggeredTurn
          ? '💫 ¡ATURDIDO! (1 CARTA DÉBIL)'
          : battle.phase === 'enemy_turn'
            ? `⚔ TURNO DE ${gym.name.toUpperCase()}`
            : `⚔ ${gym.name}`;
      eBanner.className = `enemy-turn-banner ${isClash ? 'is-clash' : battle.enemyStaggeredTurn ? 'is-staggered' : battle.phase === 'enemy_turn' ? 'is-live' : ''}`;
    }

    const ePedestal = document.getElementById('enemy-loadout-pedestal');
    if (ePedestal) {
      const diceSummary = `<span class="ped-chip ped-dice">🎲 ${esc(formatDiceSummary(battle.enemyDice))}</span>`;
      const potHtml = (battle.enemyPotentials || []).slice(0, 3).map((pid) => {
        const pot = ENEMY_POTENTIALS_MAP[pid];
        return pot ? `<span class="ped-chip" title="${esc(pot.desc)}">${pot.icon} ${esc(pot.name)}</span>` : '';
      }).join('');
      ePedestal.innerHTML = diceSummary + potHtml;
    }

    const pBoard = document.getElementById('player-board-25d');
    if (pBoard) {
      pBoard.classList.toggle('is-result-view', !!battle.finished || !!battle.choosingBlessing);
    }

    const enemyTableEl = document.getElementById('enemy-table-cards');
    const enemyClashEl = document.getElementById('enemy-clash-slot');
    if (enemyTableEl && enemyClashEl) {
      enemyTableEl.classList.toggle('hidden', isClash);
      enemyClashEl.classList.toggle('hidden', !isClash);
    }

    // Sprites & dynamic auras
    const eSpr = document.getElementById('enemy-sprite');
    if (eSpr) {
      eSpr.classList.toggle('phase2-glow', !!battle.phase2Active);
      eSpr.classList.toggle('aura-break', !!battle.breakStunned);
    }
    const pSpr = document.getElementById('player-sprite');
    if (pSpr) {
      pSpr.classList.toggle('aura-guard', !!battle.guardActive);
      pSpr.classList.toggle('aura-dragon', isDragon);
    }
    const hex = document.getElementById('enemy-shield-hex');
    if (hex) {
      hex.classList.toggle('hidden', !(gym.shield && !battle.breakStunned && battle.posture > 0));
      hex.classList.toggle('shield-crack', battle.posture <= 1 && battle.posture > 0);
    }
    const sweat = document.getElementById('enemy-sweat');
    if (sweat) sweat.classList.toggle('hidden', !(ePct < 30 || battle.breakStunned) || battle.enemyHp <= 0);

    // Enemy HUD + Posture pips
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

    const postureRow = document.getElementById('enemy-posture-row');
    if (postureRow) {
      const pips = Array.from({ length: battle.maxPosture }).map((_, i) =>
        `<span class="posture-pip ${i < battle.posture ? 'lit' : 'broken'}"></span>`
      ).join('');
      postureRow.innerHTML = `<span class="posture-lbl">${battle.breakStunned ? '💥' : '🛡'}</span><span class="posture-pips">${pips}</span>`;
    }

    const atbLbl = document.getElementById('enemy-atb-lbl');
    if (atbLbl) atbLbl.textContent = isFrozen ? '❄' : battle.breakStunned ? '💫' : isClash ? 'DEF' : battle.phase === 'enemy_turn' ? 'RIVAL' : 'TURNO';
    const atbFill = document.getElementById('enemy-atb-fill');
    if (atbFill) {
      const barPct = battle.phase === 'enemy_turn' ? (battle.enemyTurnProgress || 0) : battle.breakStunned ? 0 : 100;
      atbFill.style.width = `${barPct}%`;
      atbFill.className = `atb-fill ${isFrozen ? 'frozen' : battle.phase === 'enemy_turn' || isClash ? 'hot' : ''}`;
    }

    const eStatus = document.getElementById('enemy-status');
    if (eStatus) {
      const chargeOrbs = [0, 1, 2].map((i) => `<span class="charge-orb ${i < battle.bossCharge ? 'lit' : ''}"></span>`).join('');
      const weakTag = weakInfo && !battle.noAids ? `<span class="fh-tag weak-tag">Débil ${weakInfo.icon}</span>` : '';
      const diceTag = `<span class="fh-tag dice-hud-tag" title="Dados del rival: ${esc(formatDiceSummary(battle.enemyDice))}">🎲${(battle.enemyDice || []).length}</span>`;
      const potTags = (battle.enemyPotentials || []).slice(0, 3).map((pid) => {
        const pot = ENEMY_POTENTIALS_MAP[pid];
        return pot ? `<span class="fh-tag pot-hud-tag" title="${esc(pot.name)}: ${esc(pot.desc)}">${pot.icon}</span>` : '';
      }).join('');
      eStatus.innerHTML = `${weakTag}${battle.phase2Active ? '<span class="fh-tag phase2">F2</span>' : ''}${diceTag}${potTags}<span class="fh-tag"><span class="charge-orbs">${chargeOrbs}</span></span>`;
    }

    // Player HUD
    const pHpTxt = document.getElementById('player-hp-txt');
    if (pHpTxt) pHpTxt.textContent = `${battle.playerHp}/${battle.playerMaxHp}`;
    const pFill = document.getElementById('player-hp-fill');
    if (pFill) {
      pFill.style.width = `${pPct}%`;
      pFill.className = `hp-fill ${pPct < 28 ? 'low' : pPct < 58 ? 'mid' : ''}`;
    }
    const pTrail = document.getElementById('player-hp-trail');
    if (pTrail) pTrail.style.width = `${Math.max(pPct, battle.prevPlayerPct || pPct)}%`;

    const odWrap = document.getElementById('player-od-wrap');
    if (odWrap) {
      if (battle.overdriveReady && !battle.finished && !isClash) {
        odWrap.innerHTML = '<button type="button" class="od-btn-ready" id="btn-unleash-dragon">🐉 ¡DESATAR DRAGÓN!</button>';
        const ub = document.getElementById('btn-unleash-dragon');
        if (ub) ub.onclick = unleashDragonOverdrive;
      } else {
        odWrap.innerHTML = `<span class="atb-lbl">${isDragon ? `🐉${battle.dragonTurns}T` : '🐉'}</span><div class="od-track"><div class="od-fill ${isDragon ? 'active' : ''}" style="width:${isDragon ? 100 : battle.overdrive}%"></div></div>`;
      }
    }

    const pStatus = document.getElementById('player-status');
    if (pStatus) {
      const pDiceTag = `<span class="fh-tag dice-hud-tag" title="Tus dados">🎲${getPlayerEquippedDice().length}</span>`;
      pStatus.innerHTML = `<span class="fh-tag">⚡ ${battle.energy}/${battle.turnEnergyStart}</span>${pDiceTag}${battle.guardActive ? '<span class="fh-tag guard-tag">🛡</span>' : ''}${battle.playerYinYangGuard ? '<span class="fh-tag guard-tag">☯</span>' : ''}${battle.playerConfusedTurns > 0 ? `<span class="fh-tag conf-tag">😵${battle.playerConfusedTurns}</span>` : ''}${isDragon ? '<span class="fh-tag streak">🐉×1.5</span>' : ''}`;
    }

    // Transient FX overlay
    const fxOv = document.getElementById('battle-fx-overlay');
    if (fxOv) {
      fxOv.innerHTML = `${renderVfxSvg(battle.vfxType)}${battle.effText ? `<div class="eff-banner ${battle.effKind}">${esc(battle.effText)}</div>` : ''}${battle.popText ? `<div class="dmg-pop ${battle.popKind}">${esc(battle.popText)}</div>` : ''}${battle.coinBurstText ? `<div class="coin-burst">${esc(battle.coinBurstText)}</div>` : ''}`;
    }
    renderNpcPlayBar();

    const promptSlot = document.getElementById('battle-prompt-slot');
    const traySlot = document.getElementById('battle-tray-slot');
    const handSlot = document.getElementById('battle-hand-slot');
    if (!promptSlot || !traySlot || !handSlot) return;

    const itemBeltHtml = `<div class="item-belt" aria-label="Potenciadores de combate">
      ${DATA.CONSUMABLES.map((it) => {
        const qty = state.items[it.id] || 0;
        const armed = it.id === 'chili' && battle.chiliActive;
        return `<button type="button" class="item-chip ${armed ? 'armed' : ''}" data-use-item="${esc(it.id)}" title="${esc(it.name)}: ${esc(it.desc)}" ${qty <= 0 && !armed ? 'disabled' : ''}>
          <img class="item-art-ico" src="${esc(it.img)}" alt="${esc(it.name)}" /><span>${armed ? 'ON' : `×${qty}`}</span>
        </button>`;
      }).join('')}
    </div>`;

    if (battle.phase === 'ko_seq' && !battle.finished) {
      promptSlot.innerHTML = '';
      traySlot.innerHTML = '';
      handSlot.innerHTML = '';
      return;
    }

    if (battle.choosingBlessing) {
      promptSlot.innerHTML = '';
      traySlot.innerHTML = '';
      handSlot.innerHTML = `<div class="feedback-card ok" style="text-align:center;padding:14px">
        <h3 style="margin:2px 0 4px;font-family:var(--font-display);font-size:18px;color:#0e3328">✨ Elige una Bendición del Dragón</h3>
        <p style="margin:0 0 8px;font-size:11.5px;color:#3c544a">Oleada ${battle.wave} completada.</p>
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
          else if (bid === 'b_energy') battle.endlessBlessings.extraEnergy = (battle.endlessBlessings.extraEnergy || 0) + 1;
          else if (bid === 'b_parry') battle.endlessBlessings.clashAddSec = (battle.endlessBlessings.clashAddSec || 0) + 0.6;
          playSfx('fusionReady');
          advanceEndlessWave();
        };
      });
      return;
    }

    // Build top 3 Key Hits summary for win/lose screens
    const keyHitsHtml = (() => {
      const sorted = [...(battle.turnLog || [])].sort((a, b) => Number(b.missed) - Number(a.missed)).slice(0, 3);
      if (!sorted.length) return '';
      return `<div class="key-hits-wrap">
        <div class="key-hits-title">🎧 Golpes clave del duelo</div>
        <div class="key-hits-row">
          ${sorted.map((kh, idx) => `<button type="button" class="key-hit-chip ${kh.missed ? 'missed' : ''}" data-kh-idx="${idx}">
            ${kh.tone ? renderMiniToneSvg(kh.tone) : ''}
            <span class="kh-vi">${esc(kh.vi)}</span>
            <span class="kh-es">${esc(kh.es || '')}</span>
          </button>`).join('')}
        </div>
      </div>`;
    })();

    const bindKeyHits = () => {
      const sorted = [...(battle.turnLog || [])].sort((a, b) => Number(b.missed) - Number(a.missed)).slice(0, 3);
      handSlot.querySelectorAll('[data-kh-idx]').forEach((btn) => {
        btn.onclick = () => {
          const item = sorted[Number(btn.dataset.khIdx)];
          if (item && item.audio) playNeuralAudio(item.audio, 0.9, btn, item.vi);
        };
      });
    };

    if (battle.finished === 'win') {
      const rw = battle.winRewards;
      const drops = battle.drops || [];
      const matDrops = rw.materials || [];
      const chestReady = (state.chestCharge || 0) >= 3;
      promptSlot.innerHTML = '';
      traySlot.innerHTML = '';
      handSlot.innerHTML = `<div class="feedback-card ok" style="text-align:center;padding:12px">
        <div class="victory-rank-row">
          <div class="rank-badge rank-${rw.rank || 'A'}">${esc(rw.rank || 'A')}</div>
          <div class="victory-stars">
            ${[1, 2, 3].map((s) => `<span class="v-star ${s <= rw.stars ? 'lit' : ''}" style="animation-delay:${s * 160}ms">★</span>`).join('')}
          </div>
        </div>
        <h3 style="margin:2px 0;font-family:var(--font-display);font-size:18px;color:#0e3328">¡Victoria sobre ${esc(gym.name)}!</h3>
        <p style="margin:2px 0 6px;font-size:11px;color:#3c544a">${rw.isSubboss ? `Subjefe vencido · ${rw.wins} vict.` : rw.isSpecialist ? `🎯 Especialista dominado · ${rw.wins} vict.` : rw.isLeague ? (state.leagueChampion && state.leagueCleared.length === 6 && rw.firstTime ? '👑 ¡ERES CAMPEÓN DE LA LIGA DRAGÓN!' : `Liga Dragón · ${state.leagueCleared.length}/6 vencidos`) : (rw.firstTime ? `¡Ganaste la <strong>${esc(gym.badge)}</strong>!` : `${rw.wins} vict. · ${battle.parriesInBattle} parry · ${battle.breaksInBattle} quiebre`)}</p>
        <div class="reward-pop-row" style="display:flex;justify-content:center;gap:5px;margin-bottom:6px;flex-wrap:wrap">
          <span class="chip chip-gold">+${rw.w} ✦</span>
          <span class="chip chip-jade">+${rw.d} ₫</span>
          <span class="chip">+${rw.e} ◈</span>
          ${matDrops.map((md) => {
            const m = MATERIALS_MAP[md.id];
            return m ? `<span class="chip mat-drop-chip"><img src="${esc(m.img)}" alt="" />+${md.qty}</span>` : '';
          }).join('')}
        </div>
        ${battle.firstTimeWin && !battle.chestOpened ? '<button type="button" class="chest-btn" id="btn-first-chest"><img class="chest-art-ico" src="assets/images/items/battle_chest.webp" alt="" /> Abrir Cofre 1.ª Victoria</button>' : ''}
        ${chestReady ? '<button type="button" class="chest-btn battle-chest-btn" id="btn-battle-chest3"><img class="chest-art-ico" src="assets/images/items/battle_chest.webp" alt="" /> Abrir Cofre Batalla (3/3)</button>' : ''}
        ${drops.length ? `<div class="drop-mini-row">${drops.map((dr) => {
          const dc = CARDS_MAP[dr.cardId];
          return `<button type="button" class="drop-card-mini ${dr.isNew ? 'is-new' : ''}" data-drop-audio="${esc(dc?.audio || '')}" data-drop-vi="${esc(dr.vi)}">
            <img src="assets/images/cards/${esc(dr.cardId)}.webp" alt="${esc(dr.vi)}" />
            <span>${dr.isNew ? '★' : '+1'} ${esc(dr.vi)}</span>
          </button>`;
        }).join('')}</div>` : ''}
        ${keyHitsHtml}
        <div style="display:flex;gap:6px;justify-content:center;margin-top:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-primary btn-sm" id="btn-battle-exit">${battle.mode === 'league' ? '← Liga' : (battle.mode === 'subboss' || battle.mode === 'specialist' || battle.mode === 'gym') ? '← Submapa' : 'Mapa'}</button>
          <button type="button" class="btn btn-gold btn-sm" id="btn-battle-retry">↻ Revancha</button>
          <button type="button" class="btn btn-soft btn-sm" id="btn-win-review">📖 Repasar</button>
        </div>
      </div>`;
      bindKeyHits();
      handSlot.querySelectorAll('[data-drop-audio]').forEach((btn) => {
        btn.onclick = () => {
          if (btn.dataset.dropAudio) playNeuralAudio(btn.dataset.dropAudio, 1.0, btn, btn.dataset.dropVi);
        };
      });
      const chestBtn = document.getElementById('btn-first-chest');
      if (chestBtn) {
        chestBtn.onclick = () => {
          battle.chestOpened = true;
          state.dong += 140;
          state.essence += 18;
          state.items.freeze = (state.items.freeze || 0) + 1;
          state.materials.copper_ore = (state.materials.copper_ore || 0) + 3;
          FX.confetti(56);
          FX.speedlines({ cx: 0.5, cy: 0.5, color: '#fff8d6', accent: '#ffd24c', count: 38, dur: 480 });
          FX.flyCoinsFrom(chestBtn, 7);
          playSfx('gong');
          persist();
          updateHud();
          toast('🎁 Cofre: +140 ₫, +18 ◈, +1 Hielo y +3 Mineral de Cobre');
          patchBattleUI();
        };
      }
      const chest3Btn = document.getElementById('btn-battle-chest3');
      if (chest3Btn) {
        chest3Btn.onclick = () => {
          if ((state.chestCharge || 0) < 3) return;
          state.chestCharge = Math.max(0, (state.chestCharge || 0) - 3);
          state.dong += 180;
          state.essence += 22;
          const randItems = ['coffee', 'freeze', 'chili', 'lantern'];
          const pickedItem = randItems[Math.floor(Math.random() * randItems.length)];
          state.items[pickedItem] = (state.items[pickedItem] || 0) + 1;
          state.materials.copper_ore = (state.materials.copper_ore || 0) + 2;
          state.materials.silver_ore = (state.materials.silver_ore || 0) + 1;
          grantRandomCopies(2);
          FX.confetti(64);
          FX.speedlines({ cx: 0.5, cy: 0.5, color: '#fff8d6', accent: '#ffd24c', count: 44, dur: 560 });
          FX.flyCoinsFrom(chest3Btn, 9);
          playSfx('gong');
          persist();
          updateHud();
          const itObj = DATA.CONSUMABLES.find((x) => x.id === pickedItem);
          toast(`🏆 Cofre 3/3: +180 ₫, +22 ◈, +2 copias, +1 ${itObj?.name || pickedItem}, +2 Cobre y +1 Plata`);
          patchBattleUI();
        };
      }
      document.getElementById('btn-battle-exit').onclick = () => { const bMode = battle.mode; const rId = battle.regionId; stopBattleTicker(); FX.detachArena(); hideCutin(); battleMounted = false; battle = null; if (bMode === 'league') activeSubmapId = 'league'; else if (rId && SUBMAPS_MAP[rId]) activeSubmapId = rId; render(); };
      document.getElementById('btn-battle-retry').onclick = () => startBattle(gym.id, battle.mode);
      const wrb = document.getElementById('btn-win-review');
      if (wrb) wrb.onclick = () => openSubmapReviewModal(battle.regionId || 'lan');
      return;
    }

    if (battle.finished === 'lose') {
      const lr = battle.loseRewards || { w: 0, d: 0 };
      const drops = battle.drops || [];
      promptSlot.innerHTML = '';
      traySlot.innerHTML = '';
      handSlot.innerHTML = `<div class="feedback-card bad" style="text-align:center;padding:12px">
        <h3 style="margin:3px 0;font-family:var(--font-display);font-size:19px;color:#96231a">${battle.mode === 'endless' ? `Fin del Torneo · Oleada ${battle.wave}` : `Derrota en ${esc(gym.city)}`}</h3>
        <p style="margin:2px 0 6px;font-size:11.5px;color:#553532">Usa 🛡 Guardia antes de un Choque para frenar el rayo rival.</p>
        <div style="display:flex;justify-content:center;gap:6px;margin-bottom:6px;flex-wrap:wrap">
          <span class="chip chip-gold">Consuelo: +${lr.w} ✦</span>
          <span class="chip chip-jade">+${lr.d} ₫</span>
        </div>
        ${drops.length ? `<div class="drop-list">${drops.map((dr) => `<span class="chip chip-jade">${dr.isNew ? `¡NUEVA! ${esc(dr.vi)}` : `+1 copia ${esc(dr.vi)}`}</span>`).join('')}</div>` : ''}
        ${keyHitsHtml}
        <div style="display:flex;gap:6px;justify-content:center;margin-top:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-soft btn-sm" id="btn-battle-exit">${battle.mode === 'league' ? '← Liga' : '← Submapa'}</button>
          <button type="button" class="btn btn-primary btn-sm" id="btn-lose-review">📖 Repasar Submapa</button>
          <button type="button" class="btn btn-crimson btn-sm" id="btn-battle-retry">↻ Reintentar</button>
        </div>
      </div>`;
      bindKeyHits();
      document.getElementById('btn-battle-exit').onclick = () => { const bMode = battle.mode; const rId = battle.regionId; stopBattleTicker(); FX.detachArena(); hideCutin(); battleMounted = false; battle = null; if (bMode === 'league') activeSubmapId = 'league'; else if (rId && SUBMAPS_MAP[rId]) activeSubmapId = rId; render(); };
      const lrb = document.getElementById('btn-lose-review');
      if (lrb) lrb.onclick = () => openSubmapReviewModal(battle.regionId || 'lan');
      document.getElementById('btn-battle-retry').onclick = () => startBattle(gym.id, battle.mode);
      return;
    }

    // ---- PHASE 2: CLASH ON RIVAL 2.5D TABLE ----
    if (isClash && battle.clash) {
      const cl = battle.clash;
      const clashTarget = enemyClashEl || handSlot;
      if (enemyClashEl) {
        promptSlot.innerHTML = '';
        traySlot.innerHTML = '';
        handSlot.innerHTML = '';
      }

      if (battle.clashFeedback) {
        const cf = battle.clashFeedback;
        clashTarget.innerHTML = `<div class="prompt-card clash-alert">
          <div class="prompt-header">
            <span class="prompt-type-lbl">💥 ${cf.timedOut ? '¡Muy lento!' : 'Contraste Tonal'} · -${cf.dmgTaken} HP</span>
            <span class="chip">T${battle.turn}</span>
          </div>
          <p class="prompt-target">Era: <strong>${esc(cf.correctLabel)}</strong> ${cf.correctEs ? `(${esc(cf.correctEs)})` : ''}</p>
        </div>
        <div class="clash-compare-card">
          <div class="trap-compare-row">
            ${cf.options.map((op, i) => `<button type="button" class="trap-compare-btn ${i === cf.answerIdx ? 'correct' : ''}" data-cmp-audio="${esc(op.audio)}" data-cmp-txt="${esc(op.label)}">
              ${renderMiniToneSvg(op.tone)}
              <span>🔊 ${esc(op.label)}</span>
            </button>`).join('')}
          </div>
          <button type="button" class="btn btn-arcade btn-3d btn-block" id="btn-clash-continue">¡Contraatacar! →</button>
        </div>`;
        clashTarget.querySelectorAll('[data-cmp-audio]').forEach((b) => {
          b.onclick = () => playNeuralAudio(b.dataset.cmpAudio, 0.88, b, b.dataset.cmpTxt);
        });
        document.getElementById('btn-clash-continue').onclick = () => startNewPlayerAssault();
        return;
      }

      clashTarget.innerHTML = `<div class="prompt-card clash-alert">
        <div class="prompt-header">
          <span class="prompt-type-lbl">⚔ CHOQUE ${cl.totalSteps > 1 ? `(${cl.step}/${cl.totalSteps}) · ` : ''}${cl.kind === 'trap' ? 'TONOS' : cl.textOnly ? '🇪🇸→🇻🇳 INVERSO' : 'OÍDO'}</span>
          <div class="prompt-inline-audio">
            ${cl.audio ? `<button type="button" class="audio-btn" id="btn-clash-replay" ${cl.replayUsed ? 'disabled' : ''}>${cl.replayUsed ? '↺ Usado' : '▶ Repetir'}</button>` : ''}
          </div>
        </div>
        <p class="prompt-target">${esc(cl.prompt)}</p>
      </div>
      <div class="clash-grid">
        ${cl.options.map((opt, i) => `
          <button type="button" class="clash-pad btn-3d" data-clash-idx="${i}">
            ${renderMiniToneSvg(opt.tone)}
            <span class="clash-pad-vi">${esc(opt.label)}</span>
            <span class="clash-pad-sub">${esc(opt.sub || '')}</span>
          </button>
        `).join('')}
      </div>`;

      const rb = document.getElementById('btn-clash-replay');
      if (rb) {
        rb.onclick = () => {
          if (cl.replayUsed) return;
          cl.replayUsed = true;
          cl.pausedUntil = Date.now() + 1200;
          cl.startedAt += 1200;
          playNeuralAudio(cl.audio, 0.92, rb, cl.fallbackVi);
          rb.disabled = true;
          rb.textContent = '↺ Usado';
        };
      }
      clashTarget.querySelectorAll('[data-clash-idx]').forEach((btn) => {
        btn.onclick = () => resolveClashChoice(Number(btn.dataset.clashIdx));
      });
      return;
    }

    // ---- PHASE 1: TACTICAL PLAYER ASSAULT (Pure Turn-Based, Balatro×Magic UI) ----
    const m = battle.mission;
    if (m && m.kind === 'contrast' && m.trap) {
      const specLbl = gym.themeRule ? `${gym.themeRule.label}` : 'CONTRASTE TEMÁTICO';
      promptSlot.innerHTML = `<div class="prompt-card contrast-prompt">
        <div class="prompt-header">
          <span class="prompt-type-lbl"><span class="prompt-spec-pill">🎯 ${esc(specLbl.toUpperCase())}</span> · PAR MÍNIMO · 1⚡</span>
          <div class="prompt-inline-audio">
            <button type="button" class="audio-btn" id="btn-prompt-audio">▶ Oír</button>
            <button type="button" class="audio-btn slow" id="btn-prompt-slow">🐢</button>
          </div>
        </div>
        <p class="prompt-target">${esc(m.trap.prompt)}</p>
      </div>`;
      const paC = document.getElementById('btn-prompt-audio');
      const psC = document.getElementById('btn-prompt-slow');
      if (paC) paC.onclick = () => playNeuralAudio(m.answer.audio, 1.0, paC, m.answer.vi);
      if (psC) psC.onclick = () => playNeuralAudio(m.answer.audio, 0.72, psC, m.answer.vi);
      traySlot.innerHTML = `<div class="fusion-tray contrast-tray"><div class="tray-head"><span class="tray-status-txt">🎯 Toca la opción exacta (sin límite de tiempo)</span><span class="energy-orbs">${Array.from({ length: Math.max(battle.turnEnergyStart, battle.energy) }).map((_, i) => `<span class="e-orb ${i < battle.energy ? 'lit' : ''}">⚡</span>`).join('')}</span></div>${itemBeltHtml}</div>`;
      traySlot.querySelectorAll('[data-use-item]').forEach((btn) => { btn.onclick = () => useBattleItem(btn.dataset.useItem); });
      handSlot.innerHTML = `<div class="contrast-grid">${m.trap.options.map((opt, idx) => `<button type="button" class="contrast-pad" data-contrast-idx="${idx}">${renderMiniToneSvg(opt.tone)}<span class="cp-vi">${esc(opt.vi)}</span><span class="cp-sub">${DATA.TONES[opt.tone]?.mark || ''} ${esc(DATA.TONES[opt.tone]?.name || '')}</span></button>`).join('')}</div>`;
      handSlot.querySelectorAll('[data-contrast-idx]').forEach((btn) => {
        btn.onclick = () => resolveSpecialistContrast(Number(btn.dataset.contrastIdx));
      });
      return;
    }

    let promptLabel = `⚔ ASALTO · T${battle.turn}`;
    let promptText = 'Elige tus cartas o arma una frase libre';
    let promptAudio = '';
    let promptFallback = '';
    if (m && m.kind === 'recipe' && m.recipe) {
      if (battle.noAids) {
        promptLabel = `🇪🇸→🇻🇳 INTENCIÓN (${m.recipe.cards.length}) · ×1.45`;
        promptText = `Di en vietnamita: «${m.recipe.spoken}»`;
        promptAudio = '';
      } else {
        promptLabel = m.audioOnly ? `🎧 SIN AYUDAS (${m.recipe.cards.length}) · ×1.45` : `✨ OBJETIVO (${m.recipe.cards.length}) · ×1.45`;
        promptText = m.audioOnly ? 'Escucha y forma la frase vietnamita:' : `«${m.recipe.spoken}»`;
        promptAudio = m.recipe.audio;
      }
      promptFallback = m.recipe.vi;
    } else if (m && m.kind === 'word' && m.card) {
      if (battle.noAids) {
        promptLabel = '🇪🇸→🇻🇳 INTENCIÓN · ×1.6';
        promptText = `Di en vietnamita: «${m.card.spoken}»`;
        promptAudio = '';
      } else {
        promptLabel = m.audioOnly ? '🎧 SIN AYUDAS · ×1.6' : '📜 OBJETIVO · ×1.6';
        promptText = m.audioOnly ? 'Escucha y juega la carta exacta:' : `Golpea con «${m.card.spoken}»`;
        promptAudio = m.card.audio;
      }
      promptFallback = m.card.vi;
    }

    const specExtraTone = (gym.themeRule && gym.themeRule.kind === 'six_tones') ? ` · ${(DATA.TONES[battle.activeSixTone]?.name || '').toUpperCase()}` : '';
    const specPillHtml = gym.specialty
      ? `<span class="prompt-spec-pill" title="${esc(gym.specialty.tip)}">${esc(gym.specialty.tag)}${esc(specExtraTone)}</span>`
      : '';
    promptSlot.innerHTML = `<div class="prompt-card ${battle.noAids ? 'inverse-intent' : ''}">
      <div class="prompt-header">
        <span class="prompt-type-lbl">${promptLabel}${specPillHtml}</span>
        <div class="prompt-inline-audio">
          ${promptAudio ? '<button type="button" class="audio-btn" id="btn-prompt-audio">▶ Oír</button><button type="button" class="audio-btn slow" id="btn-prompt-slow" title="Lento 0.72x">🐢</button>' : ''}
        </div>
      </div>
      <p class="prompt-target ${m && m.audioOnly && !battle.noAids ? 'masked' : ''}">${esc(promptText)}</p>
    </div>`;
    const pa = document.getElementById('btn-prompt-audio');
    const ps = document.getElementById('btn-prompt-slow');
    if (pa && promptAudio) pa.onclick = () => { pauseAtbBrief(2500); playNeuralAudio(promptAudio, 1.0, pa, promptFallback); };
    if (ps && promptAudio) ps.onclick = () => { pauseAtbBrief(2500); playNeuralAudio(promptAudio, 0.72, ps, promptFallback); };

    const preview = computeLivePreview(gym);
    const matched = preview.matched;
    const isInvalidFusion = preview.isInvalid;
    const energyOrbs = Array.from({ length: Math.max(battle.turnEnergyStart, battle.energy) }).map((_, i) =>
      `<span class="e-orb ${i < battle.energy ? 'lit' : ''}">⚡</span>`
    ).join('');
    const maxSlots = 4;

    traySlot.innerHTML = `<div class="table-stage-3d player-stage-3d"><div class="fusion-tray balatro-dock table-slab-3d player-slab-3d ${matched ? 'fusion-ready' : isInvalidFusion ? 'is-invalid' : ''}">
      <div class="tray-head">
        <div class="balatro-calc">
          <span class="bc-kind">${isInvalidFusion ? '⚠️' : matched ? '🔥' : '⚔'} ${esc(preview.kind)}</span>
          <span class="bc-chips">⚔ ${preview.chips}</span>
          <span class="bc-x">×</span>
          <span class="bc-mult ${isInvalidFusion ? 'is-chaos' : matched ? 'is-hot' : ''}">${isInvalidFusion ? 'CAOS' : preview.mult.toFixed(1)}</span>
        </div>
        <span class="energy-orbs">${energyOrbs}</span>
      </div>
      <div class="tray-slots" style="grid-template-columns:repeat(${maxSlots},1fr)">
        ${Array.from({ length: maxSlots }).map((_, idx) => {
          const cid = battle.slots[idx];
          if (cid && CARDS_MAP[cid]) {
            const tId = (CARDS_MAP[cid].tones && CARDS_MAP[cid].tones[0]) || 'ngang';
            const tCol = (DATA.TONES[tId] && DATA.TONES[tId].color) || '#d4a03a';
            return `<button type="button" class="tray-slot mtg-slot filled ${matched ? 'recipe-glow' : isInvalidFusion ? 'invalid-slot' : ''}" data-remove-slot="${idx}"><i class="slot-tone-dot" style="background:${tCol}"></i>${esc(CARDS_MAP[cid].vi)}</button>`;
          }
          return `<div class="tray-slot mtg-slot">${idx + 1}</div>`;
        }).join('')}
      </div>
      <div class="tray-actions tactical-actions">
        <button type="button" class="btn ${isInvalidFusion ? 'btn-crimson' : 'btn-arcade'} btn-sm btn-3d" id="btn-attack" ${battle.slots.length && !battle.busyAction ? '' : 'disabled'}>${matched ? `🔥 Fusión ${preview.cost}⚡` : isInvalidFusion ? '🎲 ¡Forzar!' : '⚔ Jugar 1⚡'}</button>
        <button type="button" class="btn ${battle.guardActive ? 'btn-primary' : 'btn-soft'} btn-sm btn-3d" id="btn-guard" ${battle.guardActive || battle.energy < 1 || battle.busyAction ? 'disabled' : ''}>🛡 ${battle.guardActive ? 'ON' : '1⚡'}</button>
        <button type="button" class="btn btn-soft btn-sm btn-3d" id="btn-redraw" ${(!battle.dragonTurns && battle.energy < 1) || battle.busyAction ? 'disabled' : ''}>🔄 ${battle.dragonTurns ? '0' : '1⚡'}</button>
        <button type="button" class="btn btn-gold btn-sm btn-3d" id="btn-end-turn" ${battle.busyAction ? 'disabled' : ''}>Fin ⏭</button>
      </div>
      ${itemBeltHtml}
    </div></div>`;

    const isFreshDeal = handSlot.dataset.dealKey !== String(battle.dealKey);
    handSlot.dataset.dealKey = String(battle.dealKey);
    handSlot.innerHTML = `<div class="hand-grid tactical-6">
      ${battle.hand.map((cid, i) => {
        if (BOOSTERS_MAP[cid]) {
          const bLvl = (state.boosters && state.boosters[cid]?.lvl) || 1;
          return renderBoosterHandCard(BOOSTERS_MAP[cid], bLvl, isFreshDeal ? i : null, i);
        }
        const card = CARDS_MAP[cid];
        if (!card) return '';
        const selectedIdx = battle.slots.indexOf(cid);
        return renderWordCard(card, {
          selectedIdx,
          hideHint: hideHints,
          noAids: !!battle.noAids,
          inBattle: true,
          themeGym: gym.themeRule ? gym : null,
          lanternHighlight: battle.lanternTargetId === cid,
          weakHit: card.type === activeWeak,
          eliminated: battle.eliminatedIds.includes(cid),
          dealIdx: isFreshDeal ? i : null,
          fanIdx: i,
        });
      }).join('')}
    </div>`;
    handSlot.querySelectorAll('[data-booster-id]').forEach((btn) => {
      btn.onclick = () => activatePlayerBooster(btn.dataset.boosterId);
    });

    document.getElementById('btn-attack').onclick = submitBattleAttack;
    document.getElementById('btn-guard').onclick = useGuardStance;
    document.getElementById('btn-redraw').onclick = redrawTacticalHand;
    document.getElementById('btn-end-turn').onclick = endPlayerAssault;

    traySlot.querySelectorAll('[data-use-item]').forEach((btn) => { btn.onclick = () => useBattleItem(btn.dataset.useItem); });
    traySlot.querySelectorAll('[data-remove-slot]').forEach((btn) => {
      btn.onclick = () => { battle.slots.splice(Number(btn.dataset.removeSlot), 1); playSfx('cardRemove'); patchBattleUI(); };
    });

    handSlot.querySelectorAll('.hand-grid [data-card-id]').forEach((btn) => {
      btn.onclick = () => {
        if (isBattleLocked()) return;
        const cid = btn.dataset.cardId;
        const existingIdx = battle.slots.indexOf(cid);
        if (existingIdx >= 0) {
          // Double tap single card fires immediately!
          if (battle.slots.length === 1) {
            submitBattleAttack();
            return;
          }
          battle.slots.splice(existingIdx, 1);
          playSfx('cardRemove');
          patchBattleUI();
        } else if (battle.slots.length < maxSlots) {
          flyCardGhost(btn, battle.slots.length);
          battle.slots.push(cid);
          const matchedNow = findExactRecipe(battle.slots);
          if (matchedNow) playSfx('fusionReady');
          else playComboSfx('pick', battle.slots.length - 1);
          haptic(10);
          const card = CARDS_MAP[cid];
          if (card && !battle.noAids) playNeuralAudio(card.audio, 1.0, null, card.vi);
          patchBattleUI();
        } else {
          FX.animateEl(btn, [{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 160 });
          haptic(18);
          toast('Máximo 4 cartas por frase.');
        }
      };
    });
  }

  // ---------------- FREE-TO-PLAY GACHA, DAILY PULL, HEROES & CUSTOMIZATIONS ----------------
  function getEquippedHero() {
    const id = state.gacha && state.gacha.equippedHero;
    return (id && HEROES_MAP[id]) || DATA.HEROES[0];
  }

  function getEquippedTitleName() {
    const tid = state.gacha && state.gacha.equippedTitle;
    if (!tid || tid === 'title_default') return '';
    const t = COSMETICS_MAP[tid];
    return t ? t.name : '';
  }

  function getHeroBonuses() {
    const hero = getEquippedHero();
    const lvl = Math.max(1, Math.min(5, (state.gacha && state.gacha.heroes[hero.id]) || 1));
    const fus = Math.max(0, Math.min(50, (state.gacha && state.gacha.heroFusions && state.gacha.heroFusions[hero.id]) || 0));
    const fusBonus = fus * 0.005; // +0.5% ATK & HP per duplicate fusion (max +25%)
    const b = hero.bonusBase || {};
    const p = hero.bonusPerLvl || {};
    const extraLvl = lvl - 1;
    return {
      hpMult: 1 + (b.hpPct || 0) + (p.hpPct || 0) * extraLvl + fusBonus,
      atkMult: 1 + (b.atkPct || 0) + (p.atkPct || 0) * extraLvl + fusBonus,
      fusionMult: 1 + (b.fusionPct || 0) + (p.fusionPct || 0) * extraLvl,
      coinMult: 1 + (b.coinPct || 0) + (p.coinPct || 0) * extraLvl,
      clashAddSec: (b.clashAddSec || 0) + (p.clashAddSec || 0) * extraLvl,
      odMult: 1 + (b.odPct || 0) + (p.odPct || 0) * extraLvl,
      resonanceMult: 1 + (b.resonancePct || 0) + (p.resonancePct || 0) * extraLvl,
      parryPostureBonus: b.parryPostureBonus || 0,
      startBonusEnergy: b.startBonusEnergy || 0,
    };
  }

  function hasDailyGacha() {
    return !state.gacha || state.gacha.lastFreeDate !== todayKey();
  }

  function upgradeHero(heroId) {
    const hero = HEROES_MAP[heroId];
    if (!hero || !state.gacha.heroes[heroId]) return false;
    const lvl = state.gacha.heroes[heroId];
    if (lvl >= 5) { toast('¡Este personaje ya está al nivel máximo (Nv.5)!'); return false; }
    const shards = state.gacha.heroShards[heroId] || 0;
    const shardCost = Math.ceil(lvl / 2);
    const essCost = 55 * lvl;
    if (shards >= shardCost) {
      state.gacha.heroShards[heroId] = shards - shardCost;
      toast(`⬆ ¡${hero.name} subió a Nv.${lvl + 1} usando ${shardCost} frag.!`);
    } else if (state.essence >= essCost) {
      state.essence -= essCost;
      toast(`⬆ ¡${hero.name} subió a Nv.${lvl + 1}! (-${essCost} ◈)`);
    } else {
      toast(`Necesitas ${shardCost} fragmento(s) de ${hero.name} o ${essCost} ◈.`);
      return false;
    }
    state.gacha.heroes[heroId] = lvl + 1;
    playSfx('starPop');
    FX.confetti(28);
    persist();
    updateHud();
    return true;
  }

  function fuseHeroDuplicate(heroId) {
    const hero = HEROES_MAP[heroId];
    if (!hero || !state.gacha.heroes[heroId]) return false;
    if (!state.gacha.heroFusions) state.gacha.heroFusions = {};
    const curFus = state.gacha.heroFusions[heroId] || 0;
    if (curFus >= 50) { toast('¡Fusión de duplicados al máximo (F+50 · +25.0%)!'); return false; }
    const shards = state.gacha.heroShards[heroId] || 0;
    if (shards < 1) { toast('Necesitas 1 fragmento repetido para fusionar.'); return false; }
    state.gacha.heroShards[heroId] = shards - 1;
    state.gacha.heroFusions[heroId] = curFus + 1;
    playSfx('gong');
    FX.confetti(24);
    persist();
    updateHud();
    toast(`✨ ¡${hero.name} fusionado a F+${curFus + 1} (+${((curFus + 1) * 0.5).toFixed(1)}% ATK/HP)!`);
    return true;
  }

  function rarityLabel(r) {
    if (r === 'legendary') return { name: 'Legendario', stars: '★★★★', color: '#d9a534' };
    if (r === 'epic') return { name: 'Épico', stars: '★★★', color: '#9e3e5d' };
    if (r === 'rare') return { name: 'Raro', stars: '★★', color: '#21737d' };
    return { name: 'Común', stars: '★', color: '#6b6355' };
  }

  function pickWeighted(arr) {
    const total = arr.reduce((acc, x) => acc + (x.pullWeight || 10), 0);
    let roll = Math.random() * total;
    for (const item of arr) {
      roll -= (item.pullWeight || 10);
      if (roll <= 0) return item;
    }
    return arr[arr.length - 1];
  }

  function rollGachaOnce(guaranteeRarePlus = false) {
    const cfg = DATA.GACHA_CONFIG;
    state.gacha.pity = (state.gacha.pity || 0) + 1;
    state.gacha.totalPulls = (state.gacha.totalPulls || 0) + 1;

    let rarity = 'common';
    if (state.gacha.pity >= cfg.pityMax) {
      rarity = 'legendary';
    } else {
      const r = Math.random();
      const legT = cfg.rates.legendary;
      const epicT = legT + cfg.rates.epic;
      const rareT = epicT + cfg.rates.rare;
      if (r < legT) rarity = 'legendary';
      else if (r < epicT) rarity = 'epic';
      else if (r < rareT) rarity = 'rare';
      else rarity = guaranteeRarePlus ? 'rare' : 'common';
    }
    if (rarity === 'legendary') state.gacha.pity = 0;

    // 64% Common supply drops (cards copies, Essence, consumable WebPs, or forging ore)
    if (rarity === 'common') {
      const rollS = Math.random();
      if (rollS < 0.35) {
        const drops = grantRandomCopies(2);
        const first = drops[0];
        return {
          kind: 'supply', id: first.cardId, name: '+2 Copias',
          sub: drops.map((d) => d.vi).join(', '),
          img: `assets/images/cards/${first.cardId}.webp`,
          rarity: 'common', isNew: false, dupText: 'Suministro',
        };
      } else if (rollS < 0.65) {
        const it = DATA.CONSUMABLES[Math.floor(Math.random() * DATA.CONSUMABLES.length)];
        state.items[it.id] = (state.items[it.id] || 0) + 1;
        return {
          kind: 'supply', id: it.id, name: it.name, sub: '+1 Potenciador',
          img: it.img, rarity: 'common', isNew: false, dupText: 'Objeto',
        };
      } else if (rollS < 0.85) {
        const rawMats = ['bamboo', 'coffee_bean', 'copper_ore', 'silver_ore'];
        const mid = rawMats[Math.floor(Math.random() * rawMats.length)];
        const m = MATERIALS_MAP[mid];
        state.materials[mid] = (state.materials[mid] || 0) + 3;
        return {
          kind: 'supply', id: mid, name: `+3 ${m.name}`, sub: m.vi,
          img: m.img, rarity: 'common', isNew: false, dupText: 'Forja',
        };
      }
      state.essence += 16;
      return {
        kind: 'supply', id: 'essence', name: '+16 ◈ Esencia', sub: 'Para cartas y reliquias',
        img: 'assets/images/items/relic_scholarSeal.webp', rarity: 'common', isNew: false, dupText: 'Esencia',
      };
    }

    const heroPool = DATA.HEROES.filter((h) => !h.starter && h.rarity === rarity);
    const cosPool = DATA.COSMETICS.filter((c) => !c.starter && !c.meritOnly && c.rarity === rarity);
    const heroProb = (cfg.heroChance && cfg.heroChance[rarity]) || 0.4;
    const pickHero = heroPool.length > 0 && (cosPool.length === 0 || Math.random() < heroProb);

    if (pickHero) {
      const h = pickWeighted(heroPool);
      const isNew = !state.gacha.heroes[h.id];
      if (isNew) state.gacha.heroes[h.id] = 1;
      else state.gacha.heroShards[h.id] = (state.gacha.heroShards[h.id] || 0) + 1;
      return { kind: 'hero', id: h.id, name: h.name, sub: h.title, portrait: h.portrait, rarity, isNew, dupText: '+1 Frag (+0.5%)' };
    }

    const pool = cosPool.length ? cosPool : DATA.COSMETICS.filter((x) => !x.starter && !x.meritOnly);
    const c = pool[Math.floor(Math.random() * pool.length)];
    const isNew = !state.gacha.cosmetics.includes(c.id);
    const dupEss = rarity === 'legendary' ? 65 : rarity === 'epic' ? 35 : 18;
    if (isNew) state.gacha.cosmetics.push(c.id);
    else state.essence += dupEss;
    return {
      kind: 'cosmetic', cosKind: c.kind, id: c.id, name: c.name,
      sub: c.kind === 'aura' ? 'Aura de Combate' : c.kind === 'skin' ? 'Marco de Carta' : 'Título del Dojo',
      color: c.color, rarity, isNew, dupText: `+${dupEss} ◈`,
    };
  }

  function openGachaModal(initialTab = 'summon', results = null) {
    let tab = initialTab;
    const cfg = DATA.GACHA_CONFIG;

    const renderBody = (pullResults = null, animatingRarity = null) => {
      const freeReady = hasDailyGacha();
      const pityPct = Math.min(100, Math.round((state.gacha.pity / cfg.pityMax) * 100));

      let content = '';
      if (animatingRarity) {
        content = `<div class="gacha-orb-stage">
          <div class="gacha-orb rarity-${animatingRarity}">
            <span class="gacha-orb-kanji">龍</span>
          </div>
          <div class="gacha-orb-txt">¡Invocando espíritu del Dojo…!</div>
        </div>`;
      } else if (tab === 'summon') {
        content = `<div class="gacha-banner">
          <div class="gacha-banner-title">Altar del Dragón · 100 % Gratis</div>
          <div class="gacha-banner-sub">Desbloquea héroes, estilos, ítems y materiales. Duplicados fusionan +0.5 % ATK/HP cada uno.</div>
          <div class="gacha-rates">Héroes: Raro 7.0% · Épico 3.5% · Legendario 0.6% · Pity ${cfg.pityMax}</div>
          <div class="gacha-rates" style="opacity:0.85;margin-top:2px">Bolsas: Común ${Math.round(cfg.rates.common * 100)}% · Raro ${Math.round(cfg.rates.rare * 100)}% · Épico ${(cfg.rates.epic * 100).toFixed(1)}% · Leg. ${(cfg.rates.legendary * 100).toFixed(1)}%</div>
          <div class="gacha-pity-wrap">
            <span>Pity Legendario: <strong>${state.gacha.pity}/${cfg.pityMax}</strong></span>
            <div class="gacha-pity-bar"><div class="gacha-pity-fill" style="width:${pityPct}%"></div></div>
          </div>
        </div>

        <button type="button" class="btn ${freeReady ? 'btn-gold' : 'btn-soft'} btn-block" id="btn-gacha-daily" ${freeReady ? '' : 'disabled'} style="margin-bottom:8px">
          ${freeReady ? '🎁 Tirada Diaria GRATIS (0 ₫)' : '✓ Diaria cobrada · vuelve mañana'}
        </button>

        <div class="gacha-pull-row">
          <button type="button" class="btn btn-primary btn-sm" id="btn-gacha-x1" style="flex:1" ${state.dong >= cfg.singleCost ? '' : 'disabled'}>⛩ Invocar ×1 (${cfg.singleCost} ₫)</button>
          <button type="button" class="btn btn-arcade btn-sm" id="btn-gacha-x5" style="flex:1" ${state.dong >= cfg.multiCost ? '' : 'disabled'}>✨ ×${cfg.multiCount} (${cfg.multiCost} ₫)</button>
        </div>

        ${pullResults && pullResults.length ? `<div class="gacha-results-grid">
          ${pullResults.map((res) => {
            const rl = rarityLabel(res.rarity);
            const media = res.kind === 'hero'
              ? `<img class="gc-img" src="${esc(res.portrait)}" alt="${esc(res.name)}" />`
              : res.kind === 'supply'
                ? `<img class="gc-img gc-supply" src="${esc(res.img)}" alt="${esc(res.name)}" />`
                : `<div class="gc-swatch" style="background:${res.color}">${res.cosKind === 'aura' ? '✨' : res.cosKind === 'skin' ? '🃏' : '🏅'}</div>`;
            return `<div class="gacha-card rarity-${res.rarity}">
              <span class="gc-badge ${res.isNew ? 'new' : ''}">${res.isNew ? '¡NUEVO!' : esc(res.dupText)}</span>
              ${media}
              <div class="gc-stars" style="color:${rl.color}">${rl.stars}</div>
              <div class="gc-name">${esc(res.name)}</div>
              <div class="gc-sub">${esc(res.sub)}</div>
              ${res.isNew ? `<button type="button" class="btn btn-gold btn-sm gc-equip" data-quick-equip="${res.kind}:${esc(res.id)}">Equipar</button>` : ''}
            </div>`;
          }).join('')}
        </div>` : ''}`;
      } else if (tab === 'heroes') {
        content = `<div class="hero-list">
          ${DATA.HEROES.map((h) => {
            const owned = !!state.gacha.heroes[h.id];
            const lvl = state.gacha.heroes[h.id] || 0;
            const shards = state.gacha.heroShards[h.id] || 0;
            const fus = (state.gacha.heroFusions && state.gacha.heroFusions[h.id]) || 0;
            const eq = state.gacha.equippedHero === h.id;
            const rl = rarityLabel(h.rarity);
            const shardCost = Math.ceil(Math.max(1, lvl) / 2);
            const essCost = 55 * Math.max(1, lvl);
            const canUpg = owned && lvl < 5 && (shards >= shardCost || state.essence >= essCost);
            const canFuse = owned && shards >= 1 && fus < 50;
            return `<div class="hero-card ${eq ? 'equipped' : ''} ${owned ? '' : 'locked'}">
              <img class="hero-card-img" src="${esc(h.portrait)}" alt="${esc(h.name)}" />
              <div class="hero-card-info">
                <div class="hero-card-head">
                  <strong>${esc(h.name)} ${fus > 0 ? `<span class="chip chip-gold" style="font-size:8.5px">F+${fus} (+${(fus * 0.5).toFixed(1)}%)</span>` : ''}</strong>
                  <span style="font-size:10px;color:${rl.color};font-weight:800">${rl.stars} ${owned ? `Nv.${lvl}/5` : esc(h.dropRateLabel || 'Bloqueado')}</span>
                </div>
                <div class="hero-card-sub">${esc(h.title)}</div>
                <div class="hero-card-passive">${esc(h.passiveDesc)}</div>
                ${owned ? `<div class="hero-card-actions" style="flex-wrap:wrap">
                  <button type="button" class="btn ${eq ? 'btn-primary' : 'btn-soft'} btn-sm" data-equip-hero="${esc(h.id)}" ${eq ? 'disabled' : ''}>${eq ? '✓ Equipado' : 'Equipar'}</button>
                  <button type="button" class="btn ${canUpg ? 'btn-gold' : 'btn-soft'} btn-sm" data-upg-hero="${esc(h.id)}" ${canUpg ? '' : 'disabled'}>${lvl >= 5 ? 'MAX' : shards >= shardCost ? `⬆ ${shardCost}F (${shards})` : `⬆ ${essCost} ◈`}</button>
                  <button type="button" class="btn ${canFuse ? 'btn-arcade' : 'btn-soft'} btn-sm" data-fuse-hero="${esc(h.id)}" ${canFuse ? '' : 'disabled'}>${fus >= 50 ? 'F+MAX' : `✨ Fusión +0.5% (${shards})`}</button>
                </div>` : `<div class="hero-lock-note">Prob. Altar Gacha: ${esc(h.dropRateLabel || 'Raro')} · Duplicados dan +0.5% ATK/HP</div>`}
              </div>
            </div>`;
          }).join('')}
        </div>`;
      } else {
        const groups = [
          { kind: 'aura', title: '✨ Auras de Combate', eqKey: 'equippedAura' },
          { kind: 'skin', title: '🃏 Marcos de Carta (Gacha y Mérito)', eqKey: 'equippedSkin' },
          { kind: 'title', title: '🏅 Títulos del Dojo', eqKey: 'equippedTitle' },
        ];
        content = groups.map((gr) => {
          const items = DATA.COSMETICS.filter((c) => c.kind === gr.kind);
          return `<div class="cos-section">
            <h4 class="cos-title">${gr.title}</h4>
            <div class="cosmetic-grid">
              ${items.map((c) => {
                const owned = state.gacha.cosmetics.includes(c.id);
                const eq = state.gacha[gr.eqKey] === c.id;
                const rl = rarityLabel(c.rarity);
                return `<button type="button" class="cosmetic-tile ${eq ? 'equipped' : ''} ${owned ? '' : 'locked'}" title="${esc(c.desc || '')}" data-equip-cos="${esc(c.id)}" ${owned ? '' : 'disabled'}>
                  <span class="cos-dot" style="background:${c.color}"></span>
                  <span class="cos-name">${esc(c.name)}</span>
                  <span class="cos-meta" style="color:${rl.color}">${eq ? '✓ En uso' : owned ? rl.stars : c.meritOnly ? '🏆 Mérito' : '🔒 Gacha'}</span>
                  ${c.meritOnly && !owned ? `<span style="font-size:8px;color:#5c452a;line-height:1.1">${esc(c.desc.replace('Mérito: ', ''))}</span>` : ''}
                </button>`;
              }).join('')}
            </div>
          </div>`;
        }).join('');
      }

      openModal(`
        <div class="modal-head">
          <h3 class="modal-title">⛩ Altar Gacha &amp; Estilo</h3>
          <button type="button" class="modal-close" id="btn-close-modal">✕</button>
        </div>
        <div class="gacha-tabs">
          <button type="button" class="gacha-tab ${tab === 'summon' ? 'active' : ''}" data-gtab="summon">⛩ Invocar${freeReady ? ' •' : ''}</button>
          <button type="button" class="gacha-tab ${tab === 'heroes' ? 'active' : ''}" data-gtab="heroes">🥷 Héroes</button>
          <button type="button" class="gacha-tab ${tab === 'style' ? 'active' : ''}" data-gtab="style">🎨 Estilo</button>
        </div>
        <div class="gacha-body">${content}</div>
      `);

      document.getElementById('btn-close-modal').onclick = () => { closeModal(); render(); };
      document.querySelectorAll('[data-gtab]').forEach((b) => {
        b.onclick = () => { tab = b.dataset.gtab; renderBody(); };
      });

      const doPull = (count, isFree) => {
        if (isFree) {
          if (!hasDailyGacha()) return;
          state.gacha.lastFreeDate = todayKey();
        } else {
          const cost = count === cfg.multiCount ? cfg.multiCost : cfg.singleCost;
          if (state.dong < cost) { toast('No tienes suficientes Đồng (₫).'); return; }
          state.dong -= cost;
          recordQuestProgress('spend', cost);
        }
        const rolled = [];
        for (let i = 0; i < count; i++) {
          const guarantee = count === cfg.multiCount && i === count - 1 && rolled.every((x) => x.rarity === 'common');
          rolled.push(rollGachaOnce(guarantee));
        }
        const topRarity = rolled.some((x) => x.rarity === 'legendary') ? 'legendary' : rolled.some((x) => x.rarity === 'epic') ? 'epic' : rolled.some((x) => x.rarity === 'rare') ? 'rare' : 'common';
        persist();
        updateHud();

        renderBody(null, topRarity);
        playSfx('taiko');
        FX.speedlines({ cx: 0.5, cy: 0.45, color: '#fff8d6', accent: topRarity === 'legendary' ? '#ffd24c' : topRarity === 'epic' ? '#ff4da0' : '#38e6b4', count: 38, dur: 580 });

        setTimeout(() => {
          if (topRarity === 'legendary') { playSfx('gong'); FX.confetti(64); FX.hitstop(90, 'break', 0.5, 0.4); }
          else if (topRarity === 'epic') { playSfx('combo'); FX.confetti(34); }
          else playSfx('starPop');
          renderBody(rolled, null);
        }, 640);
      };

      const dBtn = document.getElementById('btn-gacha-daily');
      if (dBtn) dBtn.onclick = () => doPull(1, true);
      const x1Btn = document.getElementById('btn-gacha-x1');
      if (x1Btn) x1Btn.onclick = () => doPull(1, false);
      const x5Btn = document.getElementById('btn-gacha-x5');
      if (x5Btn) x5Btn.onclick = () => doPull(cfg.multiCount, false);

      document.querySelectorAll('[data-quick-equip]').forEach((b) => {
        b.onclick = () => {
          const [kind, id] = b.dataset.quickEquip.split(':');
          if (kind === 'hero') state.gacha.equippedHero = id;
          else {
            const c = COSMETICS_MAP[id];
            if (c) state.gacha[c.kind === 'aura' ? 'equippedAura' : c.kind === 'skin' ? 'equippedSkin' : 'equippedTitle'] = id;
          }
          playSfx('coin');
          persist();
          updateHud();
          toast('✨ ¡Equipado!');
          render();
          renderBody(pullResults, null);
        };
      });
      document.querySelectorAll('[data-equip-hero]').forEach((b) => {
        b.onclick = () => {
          state.gacha.equippedHero = b.dataset.equipHero;
          playSfx('coin');
          persist();
          updateHud();
          toast(`🥷 ¡Ahora juegas con ${HEROES_MAP[b.dataset.equipHero].name}!`);
          renderBody();
        };
      });
      document.querySelectorAll('[data-upg-hero]').forEach((b) => {
        b.onclick = () => {
          if (upgradeHero(b.dataset.upgHero)) renderBody();
        };
      });
      document.querySelectorAll('[data-fuse-hero]').forEach((b) => {
        b.onclick = () => {
          if (fuseHeroDuplicate(b.dataset.fuseHero)) renderBody();
        };
      });
      document.querySelectorAll('[data-equip-cos]').forEach((b) => {
        b.onclick = () => {
          const c = COSMETICS_MAP[b.dataset.equipCos];
          if (!c || !state.gacha.cosmetics.includes(c.id)) return;
          state.gacha[c.kind === 'aura' ? 'equippedAura' : c.kind === 'skin' ? 'equippedSkin' : 'equippedTitle'] = c.id;
          playSfx('coin');
          persist();
          updateHud();
          toast(`🎨 Equipado: ${c.name}`);
          renderBody();
        };
      });
    };

    renderBody(results, null);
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
    const boostersList = DATA.DECK_BOOSTERS || [];
    const ownedBoosters = Object.keys(state.boosters || {}).filter((id) => BOOSTERS_MAP[id] && (state.boosters[id]?.qty || 0) > 0).length;
    const filtered = deckFilter === 'all'
      ? DATA.CARDS
      : deckFilter === 'merge'
        ? DATA.CARDS.filter((c) => canMergeCard(c.id))
        : deckFilter === 'boosters'
          ? []
          : DATA.CARDS.filter((c) => c.type === deckFilter);

    const gridHtml = deckFilter === 'boosters'
      ? `<div class="deck-grid boosters-grid">${boostersList.map((b) => {
          const info = (state.boosters && state.boosters[b.id]) || null;
          const has = !!(info && info.qty > 0);
          return `<div class="booster-dex-card ${has ? 'owned' : 'locked'}" style="--bst-color:${esc(b.color)}">
            <div class="bst-strip"><span class="bst-tag">${has ? `Nv.${info.lvl} · ×${info.qty}` : esc(b.rarity.toUpperCase())}</span><span class="bst-cost">${has ? '0⚡' : '🔒'}</span></div>
            <div class="bst-icon">${b.icon}</div>
            <div class="bst-name">${esc(b.name)}</div>
            <div class="bst-vi">${esc(b.viName)}</div>
            <div class="bst-desc">${esc(has ? b.playerDesc : `${b.playerDesc} · Sale en sobres`)}</div>
          </div>`;
        }).join('')}</div>`
      : `<div class="deck-grid">${filtered.map((card) => renderWordCard(card)).join('')}</div>`;

    main.innerHTML = `<div class="view-pad">
      <div class="section-head">
        <div>
          <h2 class="section-title">Mi Mazo</h2>
          <p class="section-sub">${ownedCount}/${DATA.CARDS.length} cartas · ${ownedBoosters}/${boostersList.length} potenciadores · ⭐ Favorita +15%</p>
        </div>
      </div>

      <div class="filter-strip">
        <button type="button" class="filter-pill ${deckFilter === 'all' ? 'active' : ''}" data-filter="all">Todas (${DATA.CARDS.length})</button>
        <button type="button" class="filter-pill ${deckFilter === 'boosters' ? 'active' : ''}" data-filter="boosters" style="border-color:#9e5cff">✨ Potenc. (${ownedBoosters}/${boostersList.length})</button>
        ${mergeReadyCount > 0 ? `<button type="button" class="filter-pill ${deckFilter === 'merge' ? 'active' : ''}" data-filter="merge" style="border-color:#d89617">★ Fusionables (${mergeReadyCount})</button>` : ''}
        ${Object.values(DATA.TYPES).map((t) => `
          <button type="button" class="filter-pill ${deckFilter === t.id ? 'active' : ''}" data-filter="${t.id}">${t.icon} ${esc(t.name)}</button>
        `).join('')}
      </div>

      ${gridHtml}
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
          <p class="section-sub">${state.discoveredRecipes.length}/${DATA.RECIPES.length} frases descubiertas · Combina palabras en orden</p>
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
          const rt = getRecipeTier(r.id);
          const c = rt.cur;
          const xpPct = rt.maxed ? 100 : Math.min(100, Math.round((rt.xp / c.usesNeed) * 100));
          const canUpg = discovered && canUpgradeRecipe(r.id);
          const ingObj = c.ingotId ? MATERIALS_MAP[c.ingotId] : null;
          const haveIng = c.ingotId ? (state.materials[c.ingotId] || 0) : 0;
          return `<article class="recipe-card ${discovered ? `discovered tier-frame-${c.id}` : ''}">
            <div class="recipe-top">
              <span class="chip ${discovered ? 'chip-gold' : ''}">${discovered ? `${c.icon} ${esc(c.name)} · ` : ''}${r.cards.length} cartas · ×${(r.powerMult * c.mult).toFixed(2)}</span>
              <span class="chip">Gym ${r.minGym}+${c.postureExtra ? ` · +${c.postureExtra}P` : ''}</span>
            </div>
            <div class="recipe-vi">${discovered ? esc(r.vi) : '??? (Fusión por descubrir)'}</div>
            <div class="recipe-eq">
              ${r.cards.map((cid, i) => {
                const cardObj = CARDS_MAP[cid];
                const has = !!state.cards[cid];
                return `<span class="eq-pill ${has ? '' : 'missing'}">${has ? esc(cardObj.vi) : `🔒 T${cardObj.tier}`}</span>${i < r.cards.length - 1 ? '<span style="font-size:11px;color:#5a442d">+</span>' : ''}`;
              }).join('')}
            </div>
            <div class="fb-detail"><strong>Hablado:</strong> ${esc(r.spoken)}</div>
            ${discovered ? `
              <div class="fb-detail"><strong>Literal:</strong> ${esc(r.literal)}</div>
              <div class="fb-detail"><strong>Pronunciación:</strong> ${esc(r.phonetic)}</div>
              <div class="recipe-mastery-box">
                <div class="rm-row">
                  <span>${rt.maxed ? '💎 Maestría Suprema' : `Usos en duelo: ${rt.xp}/${c.usesNeed}`}</span>
                  <span>+${Math.round((c.coinMult - 1) * 100)}% ₫</span>
                </div>
                <div class="rm-bar"><div class="rm-fill" style="width:${xpPct}%"></div></div>
                ${!rt.maxed ? `<div class="rm-cost-row">
                  <span>Req: ${c.wCost}✦ · ${c.dCost}₫ · ${c.eCost}◈${ingObj ? ` · <img class="rm-ing-ico" src="${esc(ingObj.img)}" alt="" />${haveIng}/${c.ingotQty}` : ''}</span>
                  <button type="button" class="btn ${canUpg ? 'btn-gold' : 'btn-soft'} btn-sm" style="padding:4px 8px;font-size:10px" data-upg-recipe="${esc(r.id)}" ${canUpg ? '' : 'disabled'}>⬆ ${esc(rt.next.name)}</button>
                </div>` : ''}
              </div>
              <div class="audio-row" style="margin-top:6px">
                <button type="button" class="audio-btn" data-phrase-audio="${esc(r.audio)}" data-phrase-txt="${esc(r.vi)}">▶ Normal</button>
                <button type="button" class="audio-btn slow" data-phrase-slow="${esc(r.audio)}" data-phrase-txt="${esc(r.vi)}">🐢 Lento</button>
                ${canLoad ? `<button type="button" class="btn btn-soft btn-sm" data-lab-load="${esc(r.id)}" style="padding:4px 8px;font-size:10.5px">⚡ Cargar</button>` : ''}
              </div>
            ` : `<div style="font-size:11px;color:#5a442d;margin-top:4px">Combina estas cartas arriba o en combate para desbloquear su audio y maestría.</div>`}
          </article>`;
        }).join('')}
      </div>
    </div>`;

    main.querySelectorAll('[data-upg-recipe]').forEach((btn) => {
      btn.onclick = () => {
        if (upgradeRecipeManual(btn.dataset.upgRecipe)) render();
      };
    });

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

  function getBuildingTierMeta(lvl) {
    if (lvl <= 0) return { cls: 'vtier-0', label: 'Solar vacío' };
    if (lvl <= 2) return { cls: 'vtier-1', label: 'Cabaña' };
    if (lvl <= 5) return { cls: 'vtier-2', label: 'Taller' };
    if (lvl <= 9) return { cls: 'vtier-3', label: 'Maestro' };
    if (lvl <= 14) return { cls: 'vtier-4', label: 'Imperial' };
    return { cls: 'vtier-5', label: 'Dragón' };
  }

  function spawnVillageFloat(buildingId, text, color = '#ffe58f') {
    const layer = document.getElementById('village-float-layer');
    const b = UPGRADES_MAP[buildingId];
    if (!layer || !b) return;
    const el = document.createElement('div');
    el.className = 'village-float';
    el.style.left = `${b.mapX}%`;
    el.style.top = `${Math.max(10, b.mapY - 10)}%`;
    el.style.color = color;
    el.textContent = text;
    layer.appendChild(el);
    setTimeout(() => el.remove(), 1250);
  }

  function canCraftRecipe(recipe) {
    if (!recipe) return false;
    const forgeLvl = (state.upgrades && state.upgrades.forge) || 0;
    if (forgeLvl < (recipe.reqForgeLvl || 1)) return false;
    if (state.badges.length < (recipe.reqBadges || 0)) return false;
    if (state.dong < (recipe.dong || 0)) return false;
    if (state.essence < (recipe.essence || 0)) return false;
    for (const [mid, qty] of Object.entries(recipe.mats || {})) {
      if ((state.materials[mid] || 0) < qty) return false;
    }
    return true;
  }

  function craftForgeRecipe(recipeId) {
    const rec = FORGE_RECIPES_MAP[recipeId];
    if (!rec || !canCraftRecipe(rec)) return false;
    for (const [mid, qty] of Object.entries(rec.mats || {})) {
      state.materials[mid] = Math.max(0, (state.materials[mid] || 0) - qty);
    }
    if (rec.dong) {
      state.dong -= rec.dong;
      recordQuestProgress('spend', rec.dong);
    }
    if (rec.essence) state.essence -= rec.essence;

    const vb = getVillageBonuses();
    const isDouble = rec.out.type === 'material' && Math.random() < vb.doubleCraftChance;
    const mult = isDouble ? 2 : 1;
    let outMsg = '';
    if (rec.out.type === 'material') {
      const qty = (rec.out.qty || 1) * mult;
      state.materials[rec.out.id] = (state.materials[rec.out.id] || 0) + qty;
      const m = MATERIALS_MAP[rec.out.id];
      outMsg = `+${qty} ${m ? m.name : rec.out.id}`;
    } else if (rec.out.type === 'item') {
      const qty = (rec.out.qty || 1);
      state.items[rec.out.id] = (state.items[rec.out.id] || 0) + qty;
      const it = DATA.CONSUMABLES.find((x) => x.id === rec.out.id);
      outMsg = `+${qty} ${it ? it.name : rec.out.id}`;
    } else if (rec.out.type === 'currency') {
      if (rec.out.wisdom) state.wisdom += rec.out.wisdom;
      if (rec.out.essence) state.essence += rec.out.essence;
      outMsg = `+${rec.out.wisdom || 0} ✦ · +${rec.out.essence || 0} ◈`;
    }
    state.stats.itemsForged = (state.stats.itemsForged || 0) + 1;
    playSfx(isDouble ? 'gong' : 'coinCascade');
    FX.confetti(isDouble ? 46 : 22);
    if (isDouble) {
      FX.speedlines({ cx: 0.5, cy: 0.5, color: '#fff8d6', accent: '#ff9f43', count: 32, dur: 440 });
    }
    haptic(isDouble ? [20, 18, 35] : 14);
    persist();
    updateHud();
    toast(`${isDouble ? '🔥 ¡DOBLE FORJA! ' : '⚒ ¡Forjado! '}${outMsg}`);
    return true;
  }

  function getNextProgressionMilestone() {
    const b = state.badges.length;
    const forgeLvl = (state.upgrades && state.upgrades.forge) || 0;
    const wsLvl = (state.upgrades && state.upgrades.dice_workshop) || 0;
    const slots = (state.dice && state.dice.slotsUnlocked) || 1;
    if (b === 0) return '🎯 Próx. meta: Medalla 1 (Hanói) → Forja Nv.2 y 2.ª Ranura de Dado';
    if (forgeLvl < 2) return '🎯 Próx. meta: Forja Nv.2 → fundir Lingote de Plata y Dado de Plata';
    if (wsLvl < 1) return '🎯 Próx. meta: Construir Taller de Dados (180₫) → tallar dados y combos';
    if (slots < 2) return '🎯 Próx. meta: Abrir Ranura 2 (Khay 2) → desbloquea Par del Loto';
    if (b < 3) return '🎯 Próx. meta: Medalla 3 (Hội An) → Forja Nv.3 y Lingote de Oro';
    if (slots < 3 && b >= 4) return '🎯 Próx. meta: Abrir Ranura 3 (Khay 3) → Escalera, Trío y riesgo 6-6-6';
    if (b < 4) return '🎯 Próx. meta: Medalla 4 (Hạ Long) → desbloquear Ranura 3 de Dados';
    if (b < 5) return '🎯 Próx. meta: Medalla 5 (Huế) → Forja Nv.4 y Lingote Dragón';
    if (b < 6) return '🎯 Próx. meta: Medalla 6 (Templo) → Liga Dragón y Dado Imperial';
    return '👑 Meta Suprema: 3× Dado Dragón +5 y conquista el Torneo Infinito';
  }

  function hasMatsCost(mats) {
    for (const [mid, qty] of Object.entries(mats || {})) {
      if ((state.materials[mid] || 0) < qty) return false;
    }
    return true;
  }

  function spendMatsCost(mats) {
    for (const [mid, qty] of Object.entries(mats || {})) {
      state.materials[mid] = Math.max(0, (state.materials[mid] || 0) - qty);
    }
  }

  function getDiceCraftDongCost(def) {
    if (!def || !def.craft) return 0;
    return Math.round(def.craft.dong * getVillageBonuses().diceDiscountMult);
  }

  function canCraftDie(def) {
    if (!def || !def.craft) return false;
    const wsLvl = (state.upgrades && state.upgrades.dice_workshop) || 0;
    const forgeLvl = (state.upgrades && state.upgrades.forge) || 0;
    if (wsLvl < (def.reqWorkshop || 0) || forgeLvl < (def.reqForge || 0)) return false;
    const dongNeed = getDiceCraftDongCost(def);
    return state.dong >= dongNeed && state.essence >= (def.craft.essence || 0) && hasMatsCost(def.craft.mats);
  }

  function getDieUpgradeCost(item) {
    const def = DICE_TYPES_MAP[item.type];
    if (!def || item.upg >= 5) return null;
    const lvl = item.upg || 0;
    const dong = Math.round(def.baseUpgDong * Math.pow(1.85, lvl) * getVillageBonuses().diceDiscountMult);
    const essence = Math.round((8 + def.tier * 6) * Math.pow(1.5, lvl));
    const matId = (def.id === 'dice_bamboo' && lvl < 2) ? 'bamboo' : (def.id === 'dice_bamboo' ? 'ingot_copper' : def.upgMat);
    const matQty = (def.id === 'dice_bamboo' && lvl < 2) ? 8 * (lvl + 1) : (lvl >= 3 ? 2 : 1);
    return { dong, essence, matId, matQty };
  }

  function canUpgradeDie(item) {
    const c = getDieUpgradeCost(item);
    if (!c) return false;
    return state.dong >= c.dong && state.essence >= c.essence && (state.materials[c.matId] || 0) >= c.matQty;
  }

  function getNextDiceSlotDef() {
    const cur = (state.dice && state.dice.slotsUnlocked) || 1;
    return (DATA.DICE_SLOT_COSTS || []).find((x) => x.slot === cur + 1) || null;
  }

  function canUnlockDiceSlot(slotDef) {
    if (!slotDef) return false;
    if (slotDef.reqBadge && !state.badges.includes(slotDef.reqBadge)) return false;
    const dong = Math.round(slotDef.dong * getVillageBonuses().diceDiscountMult);
    return state.dong >= dong && state.essence >= (slotDef.essence || 0) && hasMatsCost(slotDef.mats);
  }

  function canUnlockCombo(comboDef) {
    if (!comboDef || comboDef.alwaysActive || !comboDef.unlock) return false;
    if ((state.dice.unlockedCombos || []).includes(comboDef.id)) return false;
    if ((state.dice.slotsUnlocked || 1) < (comboDef.reqSlot || 1)) return false;
    return state.dong >= (comboDef.unlock.dong || 0) && state.essence >= (comboDef.unlock.essence || 0) && hasMatsCost(comboDef.unlock.mats);
  }

  function countDiceWorkshopReady() {
    let n = 0;
    const nextSlot = getNextDiceSlotDef();
    if (nextSlot && canUnlockDiceSlot(nextSlot)) n += 1;
    (DATA.DICE_TYPES || []).forEach((d) => { if (canCraftDie(d)) n += 1; });
    ((state.dice && state.dice.owned) || []).forEach((it) => { if (canUpgradeDie(it)) n += 1; });
    (DATA.DICE_COMBOS || []).forEach((c) => { if (canUnlockCombo(c)) n += 1; });
    return n;
  }

  function renderDojoView(main) {
    const rates = computeRates();
    const vb = getVillageBonuses();
    const feverMult = getFeverMult();
    const feverRemain = Math.max(0, feverExpiresAt - Date.now());
    const feverPct = feverCount > 0 ? Math.min(100, (feverRemain / 7000) * 100) : 0;
    const nextIsGolden = ((state.stats.practiceClicks || 0) + 1) % 5 === 0;
    const clickBonusW = Math.round((4 + Math.floor(state.badges.length * 3 + rates.wisdomPerSec * 0.25)) * vb.wisdomBattleMult * feverMult * (nextIsGolden ? 3 : 1));
    const clickBonusD = Math.round((3 + Math.floor(state.badges.length * 2 + rates.dongPerSec * 0.2)) * feverMult * (nextIsGolden ? 3 : 1));

    const selBld = UPGRADES_MAP[selectedBuildingId] || DATA.DOJO_UPGRADES[0];
    const selLvl = state.upgrades[selBld.id] || 0;
    const selCost = getUpgradeCost(selBld);
    const selCanBuy = state.dong >= selCost;
    const selTier = getBuildingTierMeta(selLvl);
    const selMat = selBld.matId ? MATERIALS_MAP[selBld.matId] : null;
    const selMatRate = selBld.matPerMin && selLvl > 0 ? (selBld.matPerMin * selLvl * vb.matSpeedMult) : (selBld.matPerMin || 0);
    const forgeReadyCount = (DATA.FORGE_RECIPES || []).filter((r) => canCraftRecipe(r)).length;
    const diceReadyCount = countDiceWorkshopReady();
    const forgeLvl = vb.forgeLvl || 0;
    const wsLvl = vb.diceWorkshopLvl || 0;

    const mapConnections = [
      ['scrolls', 'forge'], ['phin_cart', 'forge'], ['tone_gong', 'forge'],
      ['pho_house', 'forge'], ['lantern_library', 'forge'], ['dragon_sanctuary', 'forge'],
      ['dice_workshop', 'forge'], ['dice_workshop', 'lantern_library'], ['dice_workshop', 'dragon_sanctuary'],
      ['scrolls', 'tone_gong'], ['phin_cart', 'pho_house'], ['lantern_library', 'dragon_sanctuary'],
    ];

    const subTabHtml = `
      <div class="village-subtabs three-tabs">
        <button type="button" class="vsub-btn ${dojoSubTab === 'map' ? 'active' : ''}" data-dsub="map">🗺️ Aldea</button>
        <button type="button" class="vsub-btn ${dojoSubTab === 'forge' ? 'active' : ''}" data-dsub="forge">🔥 Forja ${forgeReadyCount > 0 ? `<span class="vsub-dot">${forgeReadyCount}</span>` : ''}</button>
        <button type="button" class="vsub-btn ${dojoSubTab === 'dice' ? 'active' : ''}" data-dsub="dice">🎲 Dados ${diceReadyCount > 0 ? `<span class="vsub-dot">${diceReadyCount}</span>` : ''}</button>
      </div>
    `;

    let bodyHtml = '';
    if (dojoSubTab === 'map') {
      bodyHtml = `
        <div class="village-map-frame" id="dojo-village-map">
          <img class="village-map-bg" src="assets/images/bg_village_map.webp" alt="Mapa de la Aldea del Dojo" />
          <svg class="village-paths-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            ${mapConnections.map(([aId, bId]) => {
              const a = UPGRADES_MAP[aId];
              const b = UPGRADES_MAP[bId];
              if (!a || !b) return '';
              return `<line x1="${a.mapX}" y1="${a.mapY}" x2="${b.mapX}" y2="${b.mapY}" />`;
            }).join('')}
          </svg>
          ${DATA.DOJO_UPGRADES.map((b) => {
            const lv = state.upgrades[b.id] || 0;
            const cost = getUpgradeCost(b);
            const canBuy = state.dong >= cost;
            const tm = getBuildingTierMeta(lv);
            const selected = selBld.id === b.id;
            return `<button type="button" class="village-node ${tm.cls} ${selected ? 'selected' : ''}" style="left:${b.mapX}%;top:${b.mapY}%" data-sel-bld="${esc(b.id)}" aria-label="${esc(b.name)} Nv.${lv}">
              ${canBuy ? '<span class="vnode-upg-dot" title="Mejora disponible"></span>' : ''}
              <span class="vnode-lvl">${lv > 0 ? `Nv.${lv}` : 'Nuevo'}</span>
              <img class="vnode-img" src="${esc(b.img)}" alt="${esc(b.name)}" />
              <span class="vnode-label">${esc(b.viName.split(' ').slice(0, 2).join(' '))}</span>
            </button>`;
          }).join('')}
          <div class="village-float-layer" id="village-float-layer" aria-hidden="true"></div>
        </div>

        <section class="village-inspector" id="village-inspector">
          <div class="vi-head">
            <img class="vi-art ${selTier.cls}" src="${esc(selBld.img)}" alt="${esc(selBld.name)}" />
            <div class="vi-meta">
              <div class="vi-title-row">
                <h3 class="vi-name">${esc(selBld.name)}</h3>
                <span class="chip chip-gold" style="font-size:9.5px">${esc(selTier.label)} · Nv.${selLvl}</span>
              </div>
              <div class="vi-vi"><strong>${esc(selBld.viName)}</strong> <span>· «${esc(selBld.viLiteral)}»</span></div>
              <div class="vi-phon">🗣 ${esc(selBld.phonetic)}</div>
            </div>
          </div>
          <p class="vi-desc">${esc(selBld.desc)}</p>
          <div class="vi-trait">✨ <strong>Cualidad única:</strong> ${esc(selBld.uniqueTrait)}</div>
          <div class="vi-stats-row">
            ${selBld.wisdomPerSec ? `<span>+${(selBld.wisdomPerSec * Math.max(1, selLvl)).toFixed(1)} ✦/s</span>` : ''}
            ${selBld.dongPerSec ? `<span>+${(selBld.dongPerSec * Math.max(1, selLvl)).toFixed(1)} ₫/s</span>` : ''}
            ${selMat ? `<span class="vi-mat-pill"><img src="${esc(selMat.img)}" alt="" />${selMatRate.toFixed(1)}/min</span>` : ''}
            ${selBld.maxHpBonus ? `<span>+${selBld.maxHpBonus * Math.max(1, selLvl)} HP</span>` : ''}
            ${selBld.atkBonus ? `<span>+${selBld.atkBonus * Math.max(1, selLvl)} ATK</span>` : ''}
          </div>
          <div class="vi-actions">
            <button type="button" class="btn ${selCanBuy ? 'btn-arcade' : 'btn-soft'} btn-sm" style="flex:1" id="btn-buy-selected-bld" data-buy-upg="${esc(selBld.id)}" ${selCanBuy ? '' : 'disabled'}>
              ${selLvl === 0 ? `🔨 Construir (${fmt(selCost)} ₫)` : `⬆ Mejorar a Nv.${selLvl + 1} (${fmt(selCost)} ₫)`}
            </button>
            ${selBld.id === 'forge' ? `<button type="button" class="btn btn-gold btn-sm" id="btn-jump-forge">🔥 Abrir Forja</button>` : ''}
            ${selBld.id === 'dice_workshop' ? `<button type="button" class="btn btn-gold btn-sm" id="btn-jump-dice">🎲 Abrir Taller</button>` : ''}
          </div>
        </section>

        <div class="dojo-fever-wrap" style="margin-top:10px">
          <div class="dojo-fever-head">
            <span>🔥 Fiebre · Nhiệt (${feverCount}/10) · ×${feverMult.toFixed(1)}</span>
            <span class="dojo-decay-note" id="dojo-fever-sec">${feverCount > 0 ? `${(feverRemain / 1000).toFixed(1)} s` : 'Listo'}</span>
          </div>
          <div class="dojo-fever-track">
            <div class="dojo-fever-fill" id="dojo-fever-fill" style="width:${feverPct}%"></div>
          </div>
        </div>

        <div class="practice-btn-wrap" id="practice-wrap">
          <button type="button" class="practice-btn btn-arcade" id="btn-practice">
            <div style="text-align:left">
              <span>Practicar Pronunciación · Luyện Phát Âm${nextIsGolden ? '<span class="dojo-golden-badge">✨ ×3</span>' : ''}</span>
              <span class="practice-sub">Escucha y gana +${clickBonusW} ✦ / +${clickBonusD} ₫${nextIsGolden ? ' + material seguro' : ''}</span>
            </div>
            <span style="font-size:24px" aria-hidden="true">${nextIsGolden ? '🌟' : '🔊'}</span>
          </button>
        </div>

        ${dojoQuiz ? `<div class="feedback-card ok" style="margin-bottom:10px;padding:10px">
          <div class="fb-head"><span class="fb-title">🌟 Bono Rápido ×2: ¿Qué significa «${esc(dojoQuiz.card.vi)}»?</span></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px">
            ${dojoQuiz.options.map((op, i) => `<button type="button" class="btn btn-soft btn-sm" data-dojo-quiz="${i}">${esc(op.spoken)}</button>`).join('')}
          </div>
        </div>` : lastPracticeCard ? `<div class="feedback-card ok" style="margin-bottom:10px">
          <div class="fb-head">
            <span class="fb-title">Repaso rápido</span>
            <span class="chip chip-gold">${esc(lastPracticeCard.phonetic)}</span>
          </div>
          <div class="fb-vi">${esc(lastPracticeCard.vi)}</div>
          <div class="fb-detail"><strong>Literal:</strong> ${esc(lastPracticeCard.literal)} · <strong>Hablado:</strong> ${esc(lastPracticeCard.spoken)}</div>
        </div>` : ''}
      `;
    } else if (dojoSubTab === 'forge') {
      bodyHtml = `
        <section class="forge-head-card">
          <div>
            <div class="fhc-title">🔥 Forja del Maestro · Lò Rèn Bậc Thầy</div>
            <div class="fhc-sub">${forgeLvl > 0 ? `Nivel ${forgeLvl} · Vel. aldea ×${vb.matSpeedMult.toFixed(2)} · Doble forja ${Math.round(vb.doubleCraftChance * 100)}%` : '¡Construye la Forja (90 ₫) en la Aldea para encender el horno!'}</div>
          </div>
          ${forgeLvl === 0 ? `<button type="button" class="btn btn-gold btn-sm" id="btn-go-build-forge">Ir a Aldea</button>` : ''}
        </section>

        <h3 class="section-title" style="font-size:14px;margin:8px 0 6px">Inventario de Materiales · Nguyên Liệu</h3>
        <div class="forge-inv-grid">
          ${(DATA.MATERIALS || []).map((m) => {
            const qty = state.materials[m.id] || 0;
            return `<div class="forge-mat-cell ${m.kind === 'ingot' ? 'is-ingot' : ''}" title="${esc(m.desc)}">
              <img src="${esc(m.img)}" alt="${esc(m.name)}" />
              <span class="fmc-qty" id="mat-qty-${esc(m.id)}">${qty}</span>
              <span class="fmc-name">${esc(m.name)}</span>
              <span class="fmc-vi">${esc(m.vi)}</span>
            </div>`;
          }).join('')}
        </div>

        <h3 class="section-title" style="font-size:14px;margin:10px 0 6px">Recetas de Fundición · Công Thức Rèn</h3>
        <div class="forge-recipe-list">
          ${(DATA.FORGE_RECIPES || []).map((rec) => {
            const lockedLvl = forgeLvl < (rec.reqForgeLvl || 1);
            const lockedBadge = state.badges.length < (rec.reqBadges || 0);
            const locked = lockedLvl || lockedBadge;
            const can = canCraftRecipe(rec);
            const outImg = rec.out.type === 'material'
              ? MATERIALS_MAP[rec.out.id]?.img
              : rec.out.type === 'item'
                ? DATA.CONSUMABLES.find((x) => x.id === rec.out.id)?.img
                : 'assets/images/items/relic_scholarSeal.webp';
            return `<article class="forge-recipe-card ${locked ? 'locked' : can ? 'ready' : ''}">
              <img class="frc-out-img" src="${esc(outImg || '')}" alt="${esc(rec.name)}" />
              <div class="frc-info">
                <div class="frc-title">${esc(rec.name)} <span class="frc-vi">(${esc(rec.viName)})</span></div>
                <div class="frc-desc">${esc(rec.desc)}</div>
                <div class="frc-req-row">
                  ${Object.entries(rec.mats || {}).map(([mid, need]) => {
                    const m = MATERIALS_MAP[mid];
                    const have = state.materials[mid] || 0;
                    return `<span class="frc-mat-pill ${have >= need ? 'ok' : 'low'}"><img src="${esc(m?.img || '')}" alt="" />${have}/${need}</span>`;
                  }).join('')}
                  ${rec.dong ? `<span class="frc-mat-pill ${state.dong >= rec.dong ? 'ok' : 'low'}">${rec.dong}₫</span>` : ''}
                  ${rec.essence ? `<span class="frc-mat-pill ${state.essence >= rec.essence ? 'ok' : 'low'}">${rec.essence}◈</span>` : ''}
                </div>
              </div>
              <button type="button" class="btn ${can ? 'btn-arcade' : 'btn-soft'} btn-sm" data-craft-rec="${esc(rec.id)}" ${can ? '' : 'disabled'}>
                ${lockedBadge ? `Medalla ${rec.reqBadges}` : lockedLvl ? `Forja Nv.${rec.reqForgeLvl}` : '🔥 Forjar'}
              </button>
            </article>`;
          }).join('')}
        </div>
        <div class="forge-guide-note">
          💡 <strong>¿Para qué sirven?</strong> Usa tus <strong>lingotes</strong> en <em>Mi Mazo</em> para <strong>Templar cartas</strong> (+12%→+68% ATK y +₫) y fusionar estrellas altas (★2→★5), y en <em>Frases</em> para evolucionar tus marcos de <strong>Cobre a Diamante Maestro</strong>.
        </div>
      `;
    } else if (dojoSubTab === 'dice') {
      const ds = state.dice;
      const nextSlot = getNextDiceSlotDef();
      const equippedList = getPlayerEquippedDice();
      const slotDong = nextSlot ? Math.round(nextSlot.dong * vb.diceDiscountMult) : 0;
      const slotCan = nextSlot ? canUnlockDiceSlot(nextSlot) : false;
      const fmtMatPills = (mats) => Object.entries(mats || {}).map(([mid, need]) => {
        const m = MATERIALS_MAP[mid];
        const have = state.materials[mid] || 0;
        return `<span class="frc-mat-pill ${have >= need ? 'ok' : 'low'}"><img src="${esc(m?.img || '')}" alt="" />${have}/${need}</span>`;
      }).join('');

      bodyHtml = `
        <section class="forge-head-card">
          <div>
            <div class="fhc-title">🎲 Taller de Dados · Xưởng Xúc Xắc</div>
            <div class="fhc-sub">${wsLvl > 0 ? `Nivel ${wsLvl} · Dcto. ${Math.round((1 - vb.diceDiscountMult) * 100)}% · Poder +${Math.round(vb.dicePowerBonus * 100)}%${vb.workshopCurseWard ? ' · 🛡 -1 pena 6-6-6' : ''}` : '¡Construye el Taller de Dados (180₫) en la Aldea para tallar dados nuevos!'}</div>
          </div>
          ${wsLvl === 0 ? '<button type="button" class="btn btn-gold btn-sm" id="btn-go-build-dice">Ir a Aldea</button>' : ''}
        </section>

        <h3 class="section-title" style="font-size:14px;margin:8px 0 6px">Ranuras de Combate · Khay (${equippedList.length}/${ds.slotsUnlocked})</h3>
        <div class="dice-slots-row">
          ${[0, 1, 2].map((idx) => {
            if (idx >= ds.slotsUnlocked) {
              return `<div class="dice-slot-box locked">🔒<span>Ranura ${idx + 1}</span></div>`;
            }
            const eq = equippedList[idx];
            if (!eq) return `<div class="dice-slot-box empty"><span>Libre</span></div>`;
            return `<div class="dice-slot-box filled">
              <div class="die-cube ${eq.def.cssCls} die-mini ${eq.upg >= 5 ? 'upg-5' : eq.upg >= 3 ? 'upg-3' : ''}">${renderDiePipsSvg(6, eq.def.pipColor)}</div>
              <span class="dsb-name">${esc(eq.def.name.replace('Dado de ', '').replace('Dado ', ''))}${eq.upg ? ` +${eq.upg}` : ''}</span>
            </div>`;
          }).join('')}
        </div>
        ${nextSlot ? `<div class="dice-unlock-bar">
          <div>
            <strong>Abrir Ranura ${nextSlot.slot} (${esc(nextSlot.viName)})</strong>
            <div class="frc-req-row" style="margin-top:3px">
              ${nextSlot.reqBadge ? `<span class="frc-mat-pill ${state.badges.includes(nextSlot.reqBadge) ? 'ok' : 'low'}">🏅 ${esc(nextSlot.reqBadgeName)}</span>` : ''}
              ${fmtMatPills(nextSlot.mats)}
              <span class="frc-mat-pill ${state.dong >= slotDong ? 'ok' : 'low'}">${slotDong}₫</span>
              <span class="frc-mat-pill ${state.essence >= nextSlot.essence ? 'ok' : 'low'}">${nextSlot.essence}◈</span>
            </div>
          </div>
          <button type="button" class="btn ${slotCan ? 'btn-arcade' : 'btn-soft'} btn-sm" id="btn-unlock-dice-slot" ${slotCan ? '' : 'disabled'}>🔓 Abrir</button>
        </div>` : ''}

        <h3 class="section-title" style="font-size:14px;margin:10px 0 6px">Tus Dados (${ds.owned.length}) · Equipar y Mejorar</h3>
        <div class="dice-list">
          ${ds.owned.map((it) => {
            const def = DICE_TYPES_MAP[it.type];
            if (!def) return '';
            const isEq = ds.equipped.includes(it.uid);
            const upg = getDieUpgradeCost(it);
            const canUpg = upg && canUpgradeDie(it);
            return `<article class="dice-card-item ${isEq ? 'equipped' : ''}">
              <div class="die-cube ${def.cssCls} die-mini ${it.upg >= 5 ? 'upg-5' : it.upg >= 3 ? 'upg-3' : ''}">${renderDiePipsSvg(5, def.pipColor)}</div>
              <div class="dci-info">
                <div class="dci-title">${esc(def.name)} <strong>+${it.upg}</strong> <span class="frc-vi">(${esc(def.viName)})</span></div>
                <div class="dci-sub">Caras: [${def.faces.join(',')}] · ${esc(def.passive)}</div>
                ${upg ? `<div class="frc-req-row" style="margin-top:3px">
                  <span class="frc-mat-pill ${(state.materials[upg.matId] || 0) >= upg.matQty ? 'ok' : 'low'}"><img src="${esc(MATERIALS_MAP[upg.matId]?.img || '')}" alt="" />${state.materials[upg.matId] || 0}/${upg.matQty}</span>
                  <span class="frc-mat-pill ${state.dong >= upg.dong ? 'ok' : 'low'}">${upg.dong}₫</span>
                  <span class="frc-mat-pill ${state.essence >= upg.essence ? 'ok' : 'low'}">${upg.essence}◈</span>
                </div>` : '<div class="dci-max">👑 Nivel Máximo (+5)</div>'}
              </div>
              <div class="dci-actions">
                <button type="button" class="btn ${isEq ? 'btn-primary' : 'btn-soft'} btn-sm" data-eq-die="${esc(it.uid)}">${isEq ? '✓ En uso' : 'Equipar'}</button>
                ${upg ? `<button type="button" class="btn ${canUpg ? 'btn-gold' : 'btn-soft'} btn-sm" data-upg-die="${esc(it.uid)}" ${canUpg ? '' : 'disabled'}>⬆ +1</button>` : ''}
              </div>
            </article>`;
          }).join('')}
        </div>

        <h3 class="section-title" style="font-size:14px;margin:10px 0 6px">Fabricar Dados · Chế Tạo Xúc Xắc</h3>
        <div class="dice-list">
          ${(DATA.DICE_TYPES || []).filter((d) => !d.starter).map((def) => {
            const dongNeed = getDiceCraftDongCost(def);
            const can = canCraftDie(def);
            const lockTxt = wsLvl < (def.reqWorkshop || 0) ? `Taller Nv.${def.reqWorkshop}` : forgeLvl < (def.reqForge || 0) ? `Forja Nv.${def.reqForge}` : '';
            return `<article class="dice-card-item ${can ? 'ready' : lockTxt ? 'locked' : ''}">
              <div class="die-cube ${def.cssCls} die-mini">${renderDiePipsSvg(6, def.pipColor)}</div>
              <div class="dci-info">
                <div class="dci-title">${esc(def.name)} <span class="frc-vi">(${esc(def.viName)})</span></div>
                <div class="dci-sub">[${def.faces.join(',')}] · ${esc(def.passive)}</div>
                <div class="frc-req-row" style="margin-top:3px">
                  ${fmtMatPills(def.craft.mats)}
                  <span class="frc-mat-pill ${state.dong >= dongNeed ? 'ok' : 'low'}">${dongNeed}₫</span>
                  ${def.craft.essence ? `<span class="frc-mat-pill ${state.essence >= def.craft.essence ? 'ok' : 'low'}">${def.craft.essence}◈</span>` : ''}
                </div>
              </div>
              <div class="dci-actions">
                <button type="button" class="btn ${can ? 'btn-arcade' : 'btn-soft'} btn-sm" data-craft-die="${esc(def.id)}" ${can ? '' : 'disabled'}>${lockTxt || '🎲 Tallar'}</button>
              </div>
            </article>`;
          }).join('')}
        </div>

        <h3 class="section-title" style="font-size:14px;margin:10px 0 6px">Grimorio de Combos y Maldiciones</h3>
        <div class="dice-combo-list">
          ${(DATA.DICE_COMBOS || []).map((c) => {
            const unlocked = c.alwaysActive || (ds.unlockedCombos || []).includes(c.id);
            const canU = canUnlockCombo(c);
            return `<div class="dice-combo-card ${c.curse ? 'is-curse' : unlocked ? 'unlocked' : ''}">
              <div class="dcc-top">
                <strong>${c.curse ? '💀 ' : unlocked ? '✨ ' : '🔒 '}${esc(c.name)} <span class="frc-vi">(${esc(c.pattern)})</span></strong>
                ${c.curse ? '<span class="chip chip-danger">Maldición</span>' : unlocked ? '<span class="chip chip-jade">Activo</span>' : `<button type="button" class="btn ${canU ? 'btn-gold' : 'btn-soft'} btn-sm" data-unlock-combo="${esc(c.id)}" ${canU ? '' : 'disabled'}>Abrir</button>`}
              </div>
              <div class="dcc-desc">${esc(c.desc)}</div>
              ${!c.curse && !unlocked && c.unlock ? `<div class="frc-req-row" style="margin-top:3px">
                ${ds.slotsUnlocked < c.reqSlot ? `<span class="frc-mat-pill low">Ranura ${c.reqSlot}</span>` : ''}
                ${fmtMatPills(c.unlock.mats)}
                ${c.unlock.dong ? `<span class="frc-mat-pill ${state.dong >= c.unlock.dong ? 'ok' : 'low'}">${c.unlock.dong}₫</span>` : ''}
                ${c.unlock.essence ? `<span class="frc-mat-pill ${state.essence >= c.unlock.essence ? 'ok' : 'low'}">${c.unlock.essence}◈</span>` : ''}
              </div>` : ''}
            </div>`;
          }).join('')}
        </div>
      `;
    }

    main.innerHTML = `<div class="view-pad">
      <div class="section-head village-top-banner">
        <div>
          <h2 class="section-title">Aldea del Dojo · Làng Võ Đường</h2>
          <div class="dojo-rates">
            <span>+${rates.wisdomPerSec.toFixed(1)} ✦/s</span>
            <span>+${rates.dongPerSec.toFixed(1)} ₫/s</span>
            <span>+${rates.maxHpBonus} HP</span>
            <span>+${rates.atkBonus} ATK</span>
          </div>
        </div>
      </div>
      <div class="dojo-milestone-bar">${esc(getNextProgressionMilestone())}</div>
      ${subTabHtml}
      ${bodyHtml}
    </div>`;

    main.querySelectorAll('[data-dsub]').forEach((btn) => {
      btn.onclick = () => {
        dojoSubTab = btn.dataset.dsub;
        playSfx('cardPick');
        render();
      };
    });

    main.querySelectorAll('[data-sel-bld]').forEach((btn) => {
      btn.onclick = () => {
        selectedBuildingId = btn.dataset.selBld;
        playSfx('cardPick');
        render();
      };
    });

    const jfBtn = document.getElementById('btn-jump-forge');
    if (jfBtn) jfBtn.onclick = () => { dojoSubTab = 'forge'; playSfx('cardPick'); render(); };
    const gfBtn = document.getElementById('btn-go-build-forge');
    if (gfBtn) gfBtn.onclick = () => { dojoSubTab = 'map'; selectedBuildingId = 'forge'; render(); };
    const jdBtn = document.getElementById('btn-jump-dice');
    if (jdBtn) jdBtn.onclick = () => { dojoSubTab = 'dice'; playSfx('cardPick'); render(); };
    const gdBtn = document.getElementById('btn-go-build-dice');
    if (gdBtn) gdBtn.onclick = () => { dojoSubTab = 'map'; selectedBuildingId = 'dice_workshop'; render(); };

    const unlockSlotBtn = document.getElementById('btn-unlock-dice-slot');
    if (unlockSlotBtn) {
      unlockSlotBtn.onclick = () => {
        const nextSlot = getNextDiceSlotDef();
        if (!nextSlot || !canUnlockDiceSlot(nextSlot)) return;
        const dong = Math.round(nextSlot.dong * vb.diceDiscountMult);
        spendMatsCost(nextSlot.mats);
        state.dong -= dong;
        state.essence -= nextSlot.essence || 0;
        state.dice.slotsUnlocked = nextSlot.slot;
        if (nextSlot.slot === 2 && !state.dice.unlockedCombos.includes('pair_low')) state.dice.unlockedCombos.push('pair_low');
        playSfx('gong');
        FX.confetti(34);
        persist();
        updateHud();
        toast(`🎉 ¡Ranura ${nextSlot.slot} (${nextSlot.viName}) desbloqueada!`);
        render();
      };
    }

    main.querySelectorAll('[data-eq-die]').forEach((btn) => {
      btn.onclick = () => {
        const uid = btn.dataset.eqDie;
        const ds = state.dice;
        const idx = ds.equipped.indexOf(uid);
        if (idx >= 0) {
          if (ds.equipped.length <= 1) { toast('Debes llevar al menos 1 dado equipado.'); return; }
          ds.equipped.splice(idx, 1);
        } else {
          if (ds.equipped.length >= ds.slotsUnlocked) ds.equipped.shift();
          ds.equipped.push(uid);
        }
        playSfx('cardPick');
        persist();
        render();
      };
    });

    main.querySelectorAll('[data-upg-die]').forEach((btn) => {
      btn.onclick = () => {
        const it = state.dice.owned.find((d) => d.uid === btn.dataset.upgDie);
        if (!it || !canUpgradeDie(it)) return;
        const c = getDieUpgradeCost(it);
        state.materials[c.matId] = Math.max(0, (state.materials[c.matId] || 0) - c.matQty);
        state.dong -= c.dong;
        state.essence -= c.essence;
        it.upg += 1;
        playSfx('diceRoll');
        FX.confetti(18);
        persist();
        updateHud();
        toast(`⬆ ¡${DICE_TYPES_MAP[it.type]?.name || 'Dado'} subió a +${it.upg}!`);
        render();
      };
    });

    main.querySelectorAll('[data-craft-die]').forEach((btn) => {
      btn.onclick = () => {
        const def = DICE_TYPES_MAP[btn.dataset.craftDie];
        if (!def || !canCraftDie(def)) return;
        const dongNeed = getDiceCraftDongCost(def);
        spendMatsCost(def.craft.mats);
        state.dong -= dongNeed;
        state.essence -= def.craft.essence || 0;
        const uid = `d_${Date.now()}_${Math.floor(Math.random() * 999)}`;
        state.dice.owned.push({ uid, type: def.id, upg: 0 });
        if (state.dice.equipped.length < state.dice.slotsUnlocked) state.dice.equipped.push(uid);
        playSfx('gong');
        FX.confetti(30);
        persist();
        updateHud();
        toast(`🎲 ¡${def.name} (${def.viName}) tallado!`);
        render();
      };
    });

    main.querySelectorAll('[data-unlock-combo]').forEach((btn) => {
      btn.onclick = () => {
        const c = DICE_COMBOS_MAP[btn.dataset.unlockCombo];
        if (!c || !canUnlockCombo(c)) return;
        spendMatsCost(c.unlock.mats);
        state.dong -= c.unlock.dong || 0;
        state.essence -= c.unlock.essence || 0;
        state.dice.unlockedCombos.push(c.id);
        playSfx('victoryFanfare');
        FX.confetti(28);
        persist();
        updateHud();
        toast(`✨ ¡Combo desbloqueado: ${c.name}!`);
        render();
      };
    });

    main.querySelectorAll('[data-buy-upg]').forEach((btn) => {
      btn.onclick = () => {
        const upg = UPGRADES_MAP[btn.dataset.buyUpg];
        if (!upg) return;
        const cost = getUpgradeCost(upg);
        if (state.dong < cost) return;
        state.dong -= cost;
        recordQuestProgress('spend', cost);
        state.upgrades[upg.id] = (state.upgrades[upg.id] || 0) + 1;
        playSfx(upg.id === 'forge' ? 'gong' : 'coin');
        FX.confetti(22);
        haptic(14);
        persist();
        toast(`¡${upg.name} (${upg.viName}) subió a Nivel ${state.upgrades[upg.id]}!`);
        render();
        spawnVillageFloat(upg.id, `⬆ Nv.${state.upgrades[upg.id]}`, '#ffe47a');
      };
    });

    main.querySelectorAll('[data-craft-rec]').forEach((btn) => {
      btn.onclick = () => {
        if (craftForgeRecipe(btn.dataset.craftRec)) render();
      };
    });

    const practiceBtn = document.getElementById('btn-practice');
    if (practiceBtn) {
      practiceBtn.onclick = () => {
        const owned = DATA.CARDS.filter((c) => state.cards[c.id]);
        const card = owned[Math.floor(Math.random() * owned.length)];
        lastPracticeCard = card;
        feverCount = Math.min(10, feverCount + 1);
        feverExpiresAt = Date.now() + 7000;
        if (feverTimer) clearTimeout(feverTimer);
        feverTimer = setTimeout(() => {
          feverCount = 0;
          feverExpiresAt = 0;
          if (currentTab === 'dojo' && dojoSubTab === 'map') render();
        }, 7000);

        const isGolden = ((state.stats.practiceClicks || 0) + 1) % 5 === 0;
        const newMult = getFeverMult() * (isGolden ? 3 : 1);
        const gainW = Math.round((4 + Math.floor(state.badges.length * 3 + rates.wisdomPerSec * 0.25)) * vb.wisdomBattleMult * newMult);
        const gainD = Math.round((3 + Math.floor(state.badges.length * 2 + rates.dongPerSec * 0.2)) * newMult);
        state.wisdom += gainW;
        state.dong += gainD;
        state.stats.practiceClicks += 1;
        recordQuestProgress('practice', 1);

        let matBonusTxt = '';
        if (isGolden || Math.random() < 0.25) {
          const rawPool = ['bamboo', 'coffee_bean', 'copper_ore'];
          const mid = rawPool[Math.floor(Math.random() * rawPool.length)];
          state.materials[mid] = (state.materials[mid] || 0) + 1;
          matBonusTxt = ` +1 ${MATERIALS_MAP[mid]?.name || mid}`;
        }

        if (isGolden) {
          const others = DATA.CARDS.filter((c) => c.id !== card.id);
          const wrong = others[Math.floor(Math.random() * others.length)];
          const opts = Math.random() < 0.5 ? [card, wrong] : [wrong, card];
          dojoQuiz = { card, options: opts, bonusD: Math.max(20, gainD) };
          FX.confetti(22);
          FX.flyCoinsFrom(practiceBtn, 5);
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
          pop.textContent = `${isGolden ? '🌟 ' : ''}+${gainW}✦ +${gainD}₫${matBonusTxt}`;
          wrap.appendChild(pop);
          setTimeout(() => pop.remove(), 980);
        }
      };
    }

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

    // v10.0 Bonus Deck Booster drop (never replaces vocabulary cards!)
    let bonusBooster = null;
    const bChance = pack.id === 'pack_dragon' ? 0.45 : pack.id === 'pack_sage' ? 0.28 : 0.15;
    if (DATA.DECK_BOOSTERS && DATA.DECK_BOOSTERS.length && Math.random() < bChance) {
      const rarityOk = pack.id === 'pack_dragon'
        ? ['rare', 'epic', 'legendary']
        : pack.id === 'pack_sage'
          ? ['common', 'rare', 'epic']
          : ['common', 'rare'];
      const bPool = DATA.DECK_BOOSTERS.filter((b) => rarityOk.includes(b.rarity));
      const pickB = (bPool.length ? bPool : DATA.DECK_BOOSTERS)[Math.floor(Math.random() * (bPool.length ? bPool.length : DATA.DECK_BOOSTERS.length))];
      if (!state.boosters) state.boosters = {};
      const prev = state.boosters[pickB.id] || { qty: 0, lvl: 1 };
      const nextQty = prev.qty + 1;
      const nextLvl = Math.min(5, 1 + Math.floor(nextQty / 2));
      state.boosters[pickB.id] = { qty: nextQty, lvl: nextLvl };
      bonusBooster = { booster: pickB, isNew: prev.qty === 0, lvl: nextLvl };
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
                    <div class="ff-top">
                      <span class="ff-badge ${p.isNew ? 'is-new' : p.mergeReadyNow ? 'is-ready' : ''}">${p.isNew ? '¡NUEVA!' : p.mergeReadyNow ? '⬆ ¡LISTA!' : '+1 copia'}</span>
                      <span class="ff-tier">T${p.card.tier}</span>
                    </div>
                    <img class="ff-art" src="assets/images/cards/${esc(p.card.id)}.webp" alt="${esc(p.card.spoken)}" />
                    <div class="ff-plate">
                      <div class="ff-vi">${esc(p.card.vi)}</div>
                      <div class="ff-es">${esc(p.card.spoken)}</div>
                      <div class="ff-phon">${esc(p.card.phonetic)}</div>
                    </div>
                  </div>
                </div>
              </button>`;
            }).join('')}
          </div>
          ${bonusBooster ? `<div class="pack-bonus-booster" style="--bst-color:${esc(bonusBooster.booster.color)}"><strong>${bonusBooster.isNew ? '✨ ¡POTENCIADOR NUEVO!' : '⬆ ¡POTENCIADOR MEJORADO!'}</strong> ${bonusBooster.booster.icon} ${esc(bonusBooster.booster.name)} (Nv.${bonusBooster.lvl}) · <span>${esc(bonusBooster.booster.shortEff)}</span></div>` : ''}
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
          <p class="section-sub">Colección: ${ownedCount}/${DATA.CARDS.length} cartas · ${state.stats.mergesDone || 0} fusiones ★ · Guardado local</p>
        </div>
      </div>

      <section class="gacha-shop-banner">
        <div class="gsb-left">
          <img class="gsb-hero" src="${esc(getEquippedHero().portrait)}" alt="${esc(getEquippedHero().name)}" />
          <div>
            <div class="gsb-title">⛩ Altar Gacha &amp; Héroes ${hasDailyGacha() ? '<span class="dojo-golden-badge">GRATIS HOY</span>' : ''}</div>
            <div class="gsb-sub">100 % sin dinero real · Pity ${state.gacha.pity}/${DATA.GACHA_CONFIG.pityMax} · ${Object.keys(state.gacha.heroes).length}/${DATA.HEROES.length} héroes</div>
          </div>
        </div>
        <button type="button" class="btn btn-gold btn-sm" id="btn-shop-open-gacha">${hasDailyGacha() ? '🎁 Tirar' : 'Abrir'}</button>
      </section>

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
                <img class="shop-art-img" src="${esc(it.img)}" alt="${esc(it.name)}" />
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
                <img class="shop-art-img" src="${esc(r.img)}" alt="${esc(r.name)}" />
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
        <p style="margin:4px 0 8px;font-size:11.5px;color:#4f3e2d">${esc(DATA.DIFFICULTIES[state.difficulty].desc)}</p>
        <div style="display:flex;gap:6px">
          <button type="button" class="btn ${state.fastFlow ? 'btn-arcade' : 'btn-soft'} btn-sm" id="btn-set-fast" style="flex:1">${state.fastFlow ? '⚡ Rápido' : '📖 Estudio'}</button>
          <button type="button" class="btn ${!state.bgmMuted ? 'btn-primary' : 'btn-soft'} btn-sm" id="btn-set-bgm" style="flex:1">${!state.bgmMuted ? '🎵 Música' : '♪ Mute'}</button>
          <button type="button" class="btn ${!state.fxReduced ? 'btn-gold' : 'btn-soft'} btn-sm" id="btn-set-fx" style="flex:1">${!state.fxReduced ? '✨ FX Anime' : '🌿 FX Suave'}</button>
        </div>
      </section>

      <section class="settings-card">
        <h3 class="settings-title">Respaldo de Progreso Local</h3>
        <p style="margin:0 0 8px;font-size:11.5px;color:#4f3e2d">Todo tu mazo, aldea, materiales, lingotes, estrellas, misiones, reliquias y medallas se guardan en este navegador sin usar cuota externa.</p>
        <div class="save-actions">
          <button type="button" class="btn btn-soft btn-sm" id="btn-export-save">Exportar JSON</button>
          <button type="button" class="btn btn-soft btn-sm" id="btn-import-save">Importar JSON</button>
          <button type="button" class="btn btn-crimson btn-sm" id="btn-reset-save">Reiniciar</button>
        </div>
      </section>
      <div class="version-stamp">VietCards Dojo · Versión 11.0 · Reforma 2.5D &amp; Cámara Dual por Turnos</div>
    </div>`;

    document.getElementById('btn-open-roulette').onclick = openRouletteModal;
    const sgBtn = document.getElementById('btn-shop-open-gacha');
    if (sgBtn) sgBtn.onclick = () => openGachaModal('summon');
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
    const fxBtn = document.getElementById('btn-set-fx');
    if (fxBtn) {
      fxBtn.onclick = () => {
        state.fxReduced = !state.fxReduced;
        applyReducedMotionPref();
        persist();
        toast(state.fxReduced ? '🌿 FX Suave activado (sin destellos B/N).' : '✨ FX Anime Sakuga activado.');
        render();
      };
    }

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
        hideCutin();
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
    const vb = getVillageBonuses();
    state.wisdom += rates.wisdomPerSec;
    state.dong += rates.dongPerSec;
    if (!state.villageAcc) state.villageAcc = {};
    Object.entries(vb.matPerMin || {}).forEach(([matId, perMin]) => {
      if (perMin <= 0) return;
      state.villageAcc[matId] = (state.villageAcc[matId] || 0) + (perMin / 60);
      if (state.villageAcc[matId] >= 1) {
        const gain = Math.floor(state.villageAcc[matId]);
        state.villageAcc[matId] -= gain;
        state.materials[matId] = (state.materials[matId] || 0) + gain;
      }
    });
    updateHud();
    tickCount += 1;
    if (tickCount % 5 === 0) persist();
    if (currentTab === 'dojo') {
      if (dojoSubTab === 'map') {
        document.querySelectorAll('[data-buy-upg]').forEach((btn) => {
          const upg = UPGRADES_MAP[btn.dataset.buyUpg];
          if (!upg) return;
          const can = state.dong >= getUpgradeCost(upg);
          btn.disabled = !can;
          btn.classList.toggle('btn-arcade', can);
          btn.classList.toggle('btn-soft', !can);
        });
        if (tickCount % 3 === 0) {
          const built = DATA.DOJO_UPGRADES.filter((b) => (state.upgrades[b.id] || 0) > 0);
          if (built.length) {
            const pick = built[Math.floor(Math.random() * built.length)];
            const lv = state.upgrades[pick.id] || 1;
            const txt = pick.dongPerSec > pick.wisdomPerSec
              ? `+${(pick.dongPerSec * lv).toFixed(1)}₫`
              : pick.matId && Math.random() < 0.45
                ? `+${MATERIALS_MAP[pick.matId]?.name.split(' ').pop() || 'mat'}`
                : `+${(pick.wisdomPerSec * lv).toFixed(1)}✦`;
            spawnVillageFloat(pick.id, txt, pick.dongPerSec > pick.wisdomPerSec ? '#ffe47a' : '#9cf7d4');
          }
        }
      } else if (dojoSubTab === 'forge') {
        (DATA.MATERIALS || []).forEach((m) => {
          const el = document.getElementById(`mat-qty-${m.id}`);
          if (el) el.textContent = String(state.materials[m.id] || 0);
        });
        document.querySelectorAll('[data-craft-rec]').forEach((btn) => {
          const rec = FORGE_RECIPES_MAP[btn.dataset.craftRec];
          if (!rec) return;
          const can = canCraftRecipe(rec);
          btn.disabled = !can;
          btn.classList.toggle('btn-arcade', can);
          btn.classList.toggle('btn-soft', !can);
        });
      }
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

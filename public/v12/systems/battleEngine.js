/**
 * VietCards Dojo v12 — Motor puro de batalla por turnos
 * Integra todas las regiones (SUBMAPS, GYMS, LEAGUE_BOSSES, Repaso rápido),
 * niveles de carta, Forja, 1 dado mejorable, Racha (0-3) y hasta 2 Amuletos.
 */

import { DIE_MULTIPLIERS, getDieFaces, stripEmoji } from '../data/v12Config.js';

export { DIE_MULTIPLIERS };

function getData() {
  const data = window.VIET_DATA;
  if (!data) {
    throw new Error('window.VIET_DATA no está disponible.');
  }
  return data;
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function cleanMeaning(str) {
  return String(str || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeMeaning(str) {
  return cleanMeaning(str)
    .toLowerCase()
    .replace(/[¡!¿?.,;:«»"']/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getCardById(id) {
  return getData().CARDS.find((c) => c.id === id) || null;
}

export function getRecipeById(id) {
  return getData().RECIPES.find((r) => r.id === id) || null;
}

/**
 * Construye una lista normalizada de las 4 etapas de un submapa.
 */
export function getRegionStages(regionId) {
  const data = getData();
  const sub = (data.SUBMAPS || []).find((s) => s.id === regionId);
  const gym = (data.GYMS || []).find((g) => g.id === regionId);
  if (!sub || !gym) return [];

  const regionOrder = sub.order || gym.order || 1;
  return (sub.stages || []).map((st, idx) => {
    const isGym = st.kind === 'gym';
    const base = isGym ? { ...gym, ...st, kind: 'gym', regionId } : { ...st, regionId };
    const hpScaled = computeBalancedHp(base.kind, regionOrder, idx);
    const atkScaled = computeBalancedAtk(base.kind, regionOrder);
    const trait = isGym
      ? `Líder · ${base.title} · Sin ayudas`
      : base.kind === 'specialist'
      ? stripEmoji(base.specialty?.tag || base.themeRule?.label || base.title)
      : base.title;
    return {
      ...base,
      regionOrder,
      hp: hpScaled,
      enemyAtk: atkScaled,
      noAids: isGym ? true : Boolean(base.noAids),
      trait,
      modeLabel: isGym ? 'Sin ayudas' : base.kind === 'specialist' ? 'Especialista' : 'Discípulo',
      badgeId: isGym ? gym.id : null,
      badgeName: isGym ? gym.badge : null,
    };
  });
}

export function getLeagueRivals() {
  const data = getData();
  return (data.LEAGUE_BOSSES || []).map((b, idx) => ({
    ...b,
    kind: 'league',
    regionOrder: idx + 1,
    hp: 360 + idx * 55,
    enemyAtk: 26 + idx * 2,
    noAids: true,
    trait: stripEmoji(b.title || 'Maestro de la Liga Dragón'),
    modeLabel: 'Liga',
    badgeId: null,
    badgeName: null,
  }));
}

export function createReviewRival(regionId, save) {
  const data = getData();
  const sub = (data.SUBMAPS || []).find((s) => s.id === regionId) || data.SUBMAPS?.[0];
  const gym = (data.GYMS || []).find((g) => g.id === regionId) || data.GYMS?.[0];
  const missedIds = Object.entries(save?.missedCards || {})
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id)
    .filter((id) => Boolean(getCardById(id)))
    .slice(0, 6);
  const regionPool = (sub?.reviewCards || gym?.allowedCards || []).filter((id) => Boolean(getCardById(id)));
  const pool = [...new Set([...missedIds, ...regionPool])].slice(0, 12);

  return {
    id: `review_${regionId}`,
    kind: 'review',
    regionId,
    regionOrder: sub?.order || 1,
    name: `Repaso · ${gym?.city || 'Dojo'}`,
    title: 'Sesión rápida de estudio',
    city: gym?.city || 'Dojo',
    portrait: gym?.portrait || 'assets/images/prof_lan.webp',
    hp: 90,
    enemyAtk: 14,
    noAids: false,
    trait: missedIds.length ? `Refuerza ${missedIds.length} fallos recientes` : 'Práctica rápida de la región',
    modeLabel: 'Repaso',
    allowedCards: pool.length >= 4 ? pool : data.CARDS.filter((c) => c.starter).map((c) => c.id),
    allowedRecipes: sub?.reviewRecipes || gym?.allowedRecipes || [],
    dropPool: [],
    rewardDong: 55 + (sub?.order || 1) * 15,
    rewardWisdom: 45 + (sub?.order || 1) * 12,
  };
}

function computeBalancedHp(kind, regionOrder, stageIdx) {
  const ord = Math.max(1, Math.min(6, regionOrder));
  if (kind === 'specialist') return 155 + (ord - 1) * 50;
  if (kind === 'gym') return 190 + (ord - 1) * 58;
  return 125 + (ord - 1) * 44 + (stageIdx > 0 ? 22 : 0);
}

function computeBalancedAtk(kind, regionOrder) {
  const ord = Math.max(1, Math.min(6, regionOrder));
  if (kind === 'gym') return 20 + (ord - 1) * 2;
  if (kind === 'specialist') return 18 + (ord - 1) * 2;
  return 16 + (ord - 1) * 2;
}

/**
 * Conserva helper getDemoRivals() para compatibilidad con tests existentes.
 */
export function getDemoRivals() {
  const stages = getRegionStages('lan');
  const first = stages[0];
  const leader = stages.find((s) => s.kind === 'gym');
  return [first, leader].filter(Boolean);
}

function getPoolCardIds(rival) {
  const data = getData();
  if (Array.isArray(rival.allowedCards) && rival.allowedCards.length >= 4) {
    return rival.allowedCards.filter((id) => Boolean(getCardById(id)));
  }
  return data.CARDS.filter((c) => c.starter).map((c) => c.id);
}

function getPoolRecipes(rival, poolCardIds) {
  const poolSet = new Set(poolCardIds);
  return (rival.allowedRecipes || [])
    .map((id) => getRecipeById(id))
    .filter((r) => r && r.cards.length >= 2 && r.cards.length <= 3 && r.cards.every((cid) => poolSet.has(cid)));
}

/**
 * Crea una nueva batalla limpia integrando mejoras del jugador desde save.
 */
export function createBattle(rival, save = null) {
  const poolCardIds = getPoolCardIds(rival);
  const poolRecipes = getPoolRecipes(rival, poolCardIds);
  const amulets = new Set(save?.equippedAmulets || []);
  const maxHp = 100 + (amulets.has('lotus_bell') ? 20 : 0);
  const startStreak = amulets.has('ink_brush') ? 1 : 0;

  const battle = {
    rival,
    saveSnapshot: {
      cards: { ...(save?.cards || {}) },
      dieLevel: save?.dieLevel || 1,
      forgeLevel: save?.buildings?.forge || 1,
      equippedAmulets: [...amulets],
    },
    poolCardIds,
    poolRecipes,
    turn: 1,
    phase: 'player', // 'player' | 'player_result' | 'rival' | 'rival_result' | 'victory' | 'defeat'
    playerHp: maxHp,
    playerMaxHp: maxHp,
    enemyHp: rival.hp || 135,
    enemyMaxHp: rival.hp || 135,
    streak: startStreak,
    streakMax: 3,
    tray: [],
    hand: [],
    mission: null,
    lastAttack: null,
    rivalAttack: null,
    lastDefense: null,
    recentMissionIds: [],
    recentRivalIds: [],
    missedCardIds: [],
    usedRecipeIds: [],
    stats: {
      turns: 0,
      correct: 0,
      wrong: 0,
      blocks: 0,
      wordsPracticed: [],
    },
  };
  generateMission(battle);
  return battle;
}

function recordWord(battle, vi) {
  if (!vi) return;
  if (!battle.stats.wordsPracticed.includes(vi)) {
    battle.stats.wordsPracticed.push(vi);
  }
}

function getCardDamageMult(battle, cardIds) {
  const cards = battle.saveSnapshot?.cards || {};
  if (!cardIds.length) return 1;
  const avgLvl = cardIds.reduce((sum, id) => sum + (cards[id] || 1), 0) / cardIds.length;
  return 1 + (avgLvl - 1) * 0.14;
}

export function generateMission(battle) {
  const candidates = [];

  for (const r of battle.poolRecipes) {
    candidates.push({
      id: `r:${r.id}`,
      recipeId: r.id,
      isRecipe: true,
      recipe: r,
      targetCardIds: [...r.cards],
      targetVi: r.vi,
      promptEs: cleanMeaning(r.spoken) || r.literal,
      literal: r.literal || '',
      audio: r.audio || '',
    });
  }

  for (const cid of battle.poolCardIds) {
    const c = getCardById(cid);
    if (!c) continue;
    candidates.push({
      id: `c:${c.id}`,
      cardId: c.id,
      isRecipe: false,
      card: c,
      targetCardIds: [c.id],
      targetVi: c.vi,
      promptEs: cleanMeaning(c.spoken) || c.literal,
      literal: c.literal || '',
      audio: c.audio || '',
    });
  }

  const recentSet = new Set(battle.recentMissionIds);
  let fresh = candidates.filter((m) => !recentSet.has(m.id));
  if (!fresh.length) fresh = candidates;

  const freshRecipes = fresh.filter((m) => m.isRecipe);
  const freshWords = fresh.filter((m) => !m.isRecipe);
  let chosen;
  if (freshRecipes.length && (!freshWords.length || Math.random() < 0.62)) {
    chosen = pickRandom(freshRecipes);
  } else {
    chosen = pickRandom(freshWords.length ? freshWords : fresh);
  }

  battle.mission = chosen;
  battle.recentMissionIds = [...battle.recentMissionIds, chosen.id].slice(-3);

  const needed = [...new Set(chosen.targetCardIds)];
  const distractors = shuffle(battle.poolCardIds.filter((id) => !needed.includes(id)));
  const handIds = [...needed];
  while (handIds.length < 4 && distractors.length) {
    handIds.push(distractors.shift());
  }
  battle.hand = shuffle(handIds)
    .map((id) => getCardById(id))
    .filter(Boolean);
  battle.tray = [];
  battle.lastAttack = null;
}

export function toggleCardInTray(battle, cardId) {
  if (battle.phase !== 'player') return;
  const idx = battle.tray.indexOf(cardId);
  if (idx >= 0) {
    battle.tray.splice(idx, 1);
  } else {
    battle.tray.push(cardId);
  }
}

export function clearTray(battle) {
  if (battle.phase !== 'player') return;
  battle.tray = [];
}

function arraysEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function playPhrase(battle) {
  if (battle.phase !== 'player' || !battle.mission || battle.tray.length === 0) {
    return null;
  }
  const mission = battle.mission;
  const exactMatch = arraysEqual(battle.tray, mission.targetCardIds);
  const altRecipe =
    !exactMatch &&
    battle.poolRecipes.find(
      (r) =>
        arraysEqual(battle.tray, r.cards) &&
        normalizeMeaning(r.spoken) === normalizeMeaning(mission.promptEs)
    );

  const amulets = new Set(battle.saveSnapshot?.equippedAmulets || []);
  battle.stats.turns += 1;
  recordWord(battle, mission.targetVi);

  if (exactMatch || altRecipe) {
    const faces = getDieFaces(battle.saveSnapshot?.dieLevel || 1);
    let die = pickRandom(faces);
    if (amulets.has('crimson_die')) die = Math.min(6, die + 1);
    const mult = DIE_MULTIPLIERS[die];

    const base = mission.isRecipe ? 26 : 19;
    const cardMult = getCardDamageMult(battle, mission.targetCardIds);
    const forgeMult = 1 + ((battle.saveSnapshot?.forgeLevel || 1) - 1) * 0.05;
    const goldStampMult = mission.isRecipe && amulets.has('gold_stamp') ? 1.15 : 1;
    const isCrit = battle.streak >= battle.streakMax;
    const critMult = isCrit ? (amulets.has('dragon_seal') ? 1.75 : 1.5) : 1.0;

    const dmg = Math.round(base * mult * cardMult * forgeMult * goldStampMult * critMult);

    battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
    battle.stats.correct += 1;
    battle.streak = isCrit ? 0 : Math.min(battle.streakMax, battle.streak + 1);

    const usedId = altRecipe ? altRecipe.id : mission.recipeId;
    if (usedId && !battle.usedRecipeIds.includes(usedId)) {
      battle.usedRecipeIds.push(usedId);
    }

    battle.lastAttack = {
      kind: 'hit',
      die,
      mult,
      dmg,
      isCrit,
      vi: mission.targetVi,
      es: mission.promptEs,
      audio: mission.audio,
      note: isCrit
        ? `¡Crítico de Racha (×${critMult.toFixed(2).replace('.', ',')})! Racha reiniciada.`
        : mission.isRecipe
        ? 'Frase correcta · +1 Racha'
        : 'Palabra correcta · +1 Racha',
    };
  } else {
    const dmg = 5;
    battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
    battle.stats.wrong += 1;
    battle.streak = 0;

    for (const cid of mission.targetCardIds) {
      if (!battle.missedCardIds.includes(cid)) battle.missedCardIds.push(cid);
    }

    battle.lastAttack = {
      kind: 'weak',
      dmg,
      correction: {
        vi: mission.targetVi,
        es: mission.promptEs,
        literal: mission.literal,
        audio: mission.audio,
      },
    };
  }

  battle.phase = battle.enemyHp <= 0 ? 'victory' : 'player_result';
  return battle.lastAttack;
}

export function startRivalTurn(battle) {
  const data = getData();
  const candidates = [];

  for (const r of battle.poolRecipes) {
    candidates.push({
      id: `r:${r.id}`,
      isRecipe: true,
      cards: r.cards.map((id) => getCardById(id)).filter(Boolean),
      vi: r.vi,
      es: cleanMeaning(r.spoken) || r.literal,
      audio: r.audio || '',
    });
  }

  for (const cid of battle.poolCardIds) {
    const c = getCardById(cid);
    if (!c) continue;
    candidates.push({
      id: `c:${c.id}`,
      isRecipe: false,
      cards: [c],
      vi: c.vi,
      es: cleanMeaning(c.spoken) || c.literal,
      audio: c.audio || '',
      toneId: Array.isArray(c.tones) ? c.tones[0] : 'ngang',
    });
  }

  const recentSet = new Set(battle.recentRivalIds);
  let fresh = candidates.filter((item) => !recentSet.has(item.id));
  if (!fresh.length) fresh = candidates;
  const chosen = pickRandom(fresh);
  battle.recentRivalIds = [...battle.recentRivalIds, chosen.id].slice(-3);
  recordWord(battle, chosen.vi);

  const askTone = !chosen.isRecipe && chosen.toneId && !battle.rival.noAids && Math.random() < 0.35;
  let question;
  let options;

  if (askTone) {
    const correctTone = data.TONES[chosen.toneId];
    const otherTones = Object.values(data.TONES).filter((t) => t.id !== chosen.toneId);
    const pickedWrong = shuffle(otherTones).slice(0, 2);
    question = `¿Qué tono lleva «${chosen.vi}»?`;
    options = shuffle([
      { id: correctTone.id, label: `${correctTone.name} (${correctTone.label})`, correct: true },
      ...pickedWrong.map((t) => ({ id: t.id, label: `${t.name} (${t.label})`, correct: false })),
    ]);
  } else {
    const targetKey = normalizeMeaning(chosen.es);
    const seenKeys = new Set([targetKey]);
    const uniqueWrong = [];
    for (const candidate of shuffle(candidates)) {
      if (candidate.id === chosen.id) continue;
      const key = normalizeMeaning(candidate.es);
      if (!key || seenKeys.has(key)) continue;
      seenKeys.add(key);
      uniqueWrong.push(candidate.es);
      if (uniqueWrong.length >= 2) break;
    }
    question = `¿Qué significa «${chosen.vi}»?`;
    options = shuffle([
      { id: 'correct', label: chosen.es, correct: true },
      ...uniqueWrong.map((lbl, idx) => ({ id: `wrong_${idx}`, label: lbl, correct: false })),
    ]);
  }

  battle.rivalAttack = {
    ...chosen,
    question,
    options,
    correctLabel: options.find((o) => o.correct)?.label || chosen.es,
  };
  battle.lastDefense = null;
  battle.phase = 'rival';
  return battle.rivalAttack;
}

export function resolveDefense(battle, optionId) {
  if (battle.phase !== 'rival' || !battle.rivalAttack) return null;
  const picked = battle.rivalAttack.options.find((o) => o.id === optionId);
  const baseAtk = battle.rival.enemyAtk || 18;
  const isCorrect = Boolean(picked && picked.correct);
  const amulets = new Set(battle.saveSnapshot?.equippedAmulets || []);

  let dmg;
  let healed = 0;
  if (isCorrect) {
    dmg = Math.max(3, Math.round(baseAtk * 0.25));
    battle.streak = Math.min(battle.streakMax, battle.streak + 1);
    battle.stats.blocks += 1;
    if (amulets.has('jade_leaf')) healed = 8;
  } else {
    dmg = baseAtk;
    if (!battle.rivalAttack.isRecipe && battle.rivalAttack.cards?.[0]?.id) {
      const cid = battle.rivalAttack.cards[0].id;
      if (!battle.missedCardIds.includes(cid)) battle.missedCardIds.push(cid);
    }
  }

  battle.playerHp = Math.min(battle.playerMaxHp, Math.max(0, battle.playerHp - dmg + healed));
  battle.lastDefense = {
    optionId,
    isCorrect,
    dmg,
    healed,
    baseAtk,
    vi: battle.rivalAttack.vi,
    correctLabel: battle.rivalAttack.correctLabel,
    audio: battle.rivalAttack.audio,
  };

  battle.phase = battle.playerHp <= 0 ? 'defeat' : 'rival_result';
  return battle.lastDefense;
}

export function advanceToPlayerTurn(battle) {
  battle.turn += 1;
  battle.rivalAttack = null;
  battle.lastDefense = null;
  generateMission(battle);
  battle.phase = 'player';
}

export function computeRewards(battle, save) {
  const rival = battle.rival || {};
  const ord = rival.regionOrder || 1;
  const matPool = ['bamboo', 'lacquer', 'ink'];
  const matId = matPool[(ord + (rival.kind === 'gym' ? 1 : rival.kind === 'specialist' ? 2 : 0)) % matPool.length];
  const matQty = rival.kind === 'gym' ? 3 : rival.kind === 'league' ? 4 : rival.kind === 'specialist' ? 2 : 1;

  const baseDong = rival.rewardDong || 70 + ord * 35;
  const baseWisdom = rival.rewardWisdom || 55 + ord * 25;

  let unlockedCardId = null;
  const dropPool = Array.isArray(rival.dropPool) ? rival.dropPool : [];
  if (dropPool.length > 0 && rival.kind !== 'review') {
    const missing = dropPool.filter((id) => !save?.cards?.[id]);
    if (missing.length > 0) unlockedCardId = pickRandom(missing);
    else if (rival.kind === 'gym' || rival.kind === 'specialist') {
      unlockedCardId = pickRandom(dropPool);
    }
  }

  const badge =
    rival.kind === 'gym' && rival.badgeId && !save?.badges?.includes(rival.badgeId)
      ? rival.badgeId
      : null;

  return {
    dong: baseDong,
    wisdom: baseWisdom,
    material: { id: matId, qty: matQty },
    unlockedCardId,
    badge,
    badgeName: badge ? rival.badgeName : null,
  };
}

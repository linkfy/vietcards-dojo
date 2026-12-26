/**
 * VietCards Dojo v12 — Motor puro de batalla por turnos
 * Reglas: 1 dado de poder (1-6 -> x0.8 a x1.5), barra de Racha (0-3),
 * defensa activa en el turno rival y aprendizaje en cada fallo.
 */

export const DIE_MULTIPLIERS = {
  1: 0.8,
  2: 0.9,
  3: 1.0,
  4: 1.2,
  5: 1.35,
  6: 1.5,
};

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
 * Rivales disponibles para el prototipo jugable de Fase 2.
 */
export function getDemoRivals() {
  const data = getData();
  const subAn = data.SUBMAPS?.[0]?.stages?.[0];
  const coLan = data.GYMS?.[0];
  const list = [];
  if (subAn) {
    list.push({
      ...subAn,
      trait: 'Discípulo de saludos y números',
      modeLabel: 'Con ayudas',
      noAids: false,
      enemyAtk: 18,
    });
  }
  if (coLan) {
    list.push({
      ...coLan,
      trait: 'Maestra del Loto · Sin pistas',
      modeLabel: 'Sin ayudas',
      noAids: true,
      enemyAtk: 22,
    });
  }
  return list;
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
  const candidates = (rival.allowedRecipes || [])
    .map((id) => getRecipeById(id))
    .filter((r) => r && r.cards.length >= 2 && r.cards.length <= 3 && r.cards.every((cid) => poolSet.has(cid)));
  return candidates;
}

/**
 * Crea una nueva batalla limpia.
 * @param {object} rival
 */
export function createBattle(rival) {
  const poolCardIds = getPoolCardIds(rival);
  const poolRecipes = getPoolRecipes(rival, poolCardIds);
  const battle = {
    rival,
    poolCardIds,
    poolRecipes,
    turn: 1,
    phase: 'player', // 'player' | 'player_result' | 'rival' | 'rival_result' | 'victory' | 'defeat'
    playerHp: 100,
    playerMaxHp: 100,
    enemyHp: rival.hp || 135,
    enemyMaxHp: rival.hp || 135,
    streak: 0,
    streakMax: 3,
    tray: [],
    hand: [],
    mission: null,
    lastAttack: null,
    rivalAttack: null,
    lastDefense: null,
    recentMissionIds: [],
    recentRivalIds: [],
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

/**
 * Genera la misión del turno actual y una mano de 4 cartas con todas las piezas necesarias.
 */
export function generateMission(battle) {
  const candidates = [];

  // Priorizar frases (recetas) para que el juego enseñe a combinar
  for (const r of battle.poolRecipes) {
    candidates.push({
      id: `r:${r.id}`,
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

  // Preferir recetas ~60% de las veces cuando existen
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

  // Construir mano de exactamente 4 cartas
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

/**
 * Resuelve el ataque del jugador con la frase en bandeja.
 */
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

  battle.stats.turns += 1;
  recordWord(battle, mission.targetVi);

  if (exactMatch || altRecipe) {
    const die = Math.floor(Math.random() * 6) + 1;
    const mult = DIE_MULTIPLIERS[die];
    const base = mission.isRecipe ? 26 : 19;
    const isCrit = battle.streak >= battle.streakMax;
    const critMult = isCrit ? 1.5 : 1.0;
    const dmg = Math.round(base * mult * critMult);

    battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
    battle.stats.correct += 1;
    battle.streak = isCrit ? 0 : Math.min(battle.streakMax, battle.streak + 1);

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
        ? '¡Crítico de Racha (×1,5)! Racha reiniciada.'
        : mission.isRecipe
        ? 'Frase correcta · +1 Racha'
        : 'Palabra correcta · +1 Racha',
    };
  } else {
    const dmg = 5;
    battle.enemyHp = Math.max(0, battle.enemyHp - dmg);
    battle.stats.wrong += 1;
    battle.streak = 0;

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

/**
 * Prepara el turno rival: el enemigo juega boca arriba y el jugador se defiende respondiendo.
 */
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

  // Alternar significado vs tono cuando es carta simple y no estamos en modo sin pistas de tono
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

/**
 * Resuelve la defensa elegida por el jugador.
 */
export function resolveDefense(battle, optionId) {
  if (battle.phase !== 'rival' || !battle.rivalAttack) return null;
  const picked = battle.rivalAttack.options.find((o) => o.id === optionId);
  const baseAtk = battle.rival.enemyAtk || 18;
  const isCorrect = Boolean(picked && picked.correct);

  let dmg;
  if (isCorrect) {
    dmg = Math.max(3, Math.round(baseAtk * 0.25));
    battle.streak = Math.min(battle.streakMax, battle.streak + 1);
    battle.stats.blocks += 1;
  } else {
    dmg = baseAtk;
  }

  battle.playerHp = Math.max(0, battle.playerHp - dmg);
  battle.lastDefense = {
    optionId,
    isCorrect,
    dmg,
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

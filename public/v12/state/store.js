/**
 * VietCards Dojo v12 — Persistencia localStorage (vietcards_save_v2) + migración v1 -> v2
 */

import {
  AMULETS,
  BUILDINGS,
  CARD_MAX_LEVEL,
  CARD_UPGRADE_COSTS,
  DIE_UPGRADE_COSTS,
  MAX_EQUIPPED_AMULETS,
  getAmuletById,
  getBuildingById,
} from '../data/v12Config.js';

export const SAVE_KEY_V2 = 'vietcards_save_v2';
export const SAVE_KEY_V1 = 'vietcards_save_v1';

function getData() {
  return window.VIET_DATA || { CARDS: [], RECIPES: [], GYMS: [], SUBMAPS: [], PACKS: [] };
}

function nowMs() {
  return Date.now();
}

export function createDefaultSave() {
  const data = getData();
  const cards = {};
  for (const c of data.CARDS || []) {
    if (c.starter) cards[c.id] = 1;
  }
  return {
    version: 2,
    createdAt: nowMs(),
    dong: 180,
    wisdom: 0,
    materials: { lacquer: 3, bamboo: 4, ink: 2 },
    cards,
    discoveredRecipes: [],
    missedCards: {},
    badges: [],
    wins: {},
    dieLevel: 1,
    buildings: { library: 1, cafe: 1, forge: 1, temple: 1 },
    unlockedAmulets: ['jade_leaf'],
    equippedAmulets: ['jade_leaf'],
    cafeLastClaimAt: nowMs(),
    cafeBonusDong: 0,
  };
}

function normalizeSave(raw) {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const cards = { ...base.cards };
  if (raw.cards && typeof raw.cards === 'object') {
    for (const [id, val] of Object.entries(raw.cards)) {
      const lvl = Math.max(1, Math.min(CARD_MAX_LEVEL, Number(val) || 1));
      cards[id] = lvl;
    }
  }
  const buildings = { ...base.buildings };
  if (raw.buildings && typeof raw.buildings === 'object') {
    for (const b of BUILDINGS) {
      const lvl = Number(raw.buildings[b.id]);
      if (Number.isFinite(lvl)) buildings[b.id] = Math.max(1, Math.min(b.maxLevel, Math.round(lvl)));
    }
  }
  const materials = {
    lacquer: Math.max(0, Math.round(Number(raw.materials?.lacquer) || 0)),
    bamboo: Math.max(0, Math.round(Number(raw.materials?.bamboo) || 0)),
    ink: Math.max(0, Math.round(Number(raw.materials?.ink) || 0)),
  };
  const unlocked = Array.isArray(raw.unlockedAmulets)
    ? [...new Set(['jade_leaf', ...raw.unlockedAmulets.filter((id) => Boolean(getAmuletById(id)))])]
    : ['jade_leaf'];
  const equipped = Array.isArray(raw.equippedAmulets)
    ? [...new Set(raw.equippedAmulets.filter((id) => unlocked.includes(id)))].slice(0, MAX_EQUIPPED_AMULETS)
    : ['jade_leaf'];

  return {
    version: 2,
    createdAt: Number(raw.createdAt) || base.createdAt,
    dong: Math.max(0, Math.round(Number(raw.dong) || 0)),
    wisdom: Math.max(0, Math.round(Number(raw.wisdom) || 0)),
    materials,
    cards,
    discoveredRecipes: Array.isArray(raw.discoveredRecipes) ? [...new Set(raw.discoveredRecipes)] : [],
    missedCards: raw.missedCards && typeof raw.missedCards === 'object' ? { ...raw.missedCards } : {},
    badges: Array.isArray(raw.badges) ? [...new Set(raw.badges)] : [],
    wins: raw.wins && typeof raw.wins === 'object' ? { ...raw.wins } : {},
    dieLevel: Math.max(1, Math.min(5, Math.round(Number(raw.dieLevel) || 1))),
    buildings,
    unlockedAmulets: unlocked,
    equippedAmulets: equipped,
    cafeLastClaimAt: Number(raw.cafeLastClaimAt) || nowMs(),
    cafeBonusDong: Math.max(0, Math.round(Number(raw.cafeBonusDong) || 0)),
  };
}

/**
 * Convierte una partida v1 (vietcards_save_v1) al formato limpio v2 sin borrar v1.
 * @param {object} v1
 */
export function migrateFromV1(v1) {
  const base = createDefaultSave();
  if (!v1 || typeof v1 !== 'object') return base;

  const cards = { ...base.cards };
  if (v1.cards && typeof v1.cards === 'object') {
    for (const [id, owned] of Object.entries(v1.cards)) {
      if (!owned) continue;
      const star = Number(v1.cardStars?.[id]) || 1;
      const forge = Number(v1.cardForge?.[id]) || 0;
      cards[id] = Math.max(1, Math.min(CARD_MAX_LEVEL, Math.max(star, 1 + forge)));
    }
  }

  const wins = {};
  const mergeWins = (obj) => {
    if (!obj || typeof obj !== 'object') return;
    for (const [id, count] of Object.entries(obj)) {
      const n = Math.round(Number(count) || 0);
      if (n > 0) wins[id] = (wins[id] || 0) + n;
    }
  };
  mergeWins(v1.subbossWins);
  mergeWins(v1.specialistWins);
  mergeWins(v1.gymWins);
  mergeWins(v1.leagueWins);

  // Convertir recursos eliminados en Đồng y los 3 materiales nuevos
  const oldEssence = Math.max(0, Number(v1.essence) || 0);
  const oldItems = v1.items && typeof v1.items === 'object'
    ? Object.values(v1.items).reduce((sum, n) => sum + Math.max(0, Number(n) || 0), 0)
    : 0;
  const oldRelics = v1.relics && typeof v1.relics === 'object'
    ? Object.values(v1.relics).reduce((sum, n) => sum + Math.max(0, Number(n) || 0), 0)
    : 0;

  const dongBonus = Math.round(oldEssence * 8 + oldItems * 20 + oldRelics * 60);
  const oldMat = v1.materials && typeof v1.materials === 'object' ? v1.materials : {};
  const bamboo = Math.max(
    4,
    Math.round((Number(oldMat.bamboo) || 0) + (Number(oldMat.coffee_bean) || 0) + (Number(oldMat.copper_ore) || 0))
  );
  const lacquer = Math.max(
    3,
    Math.round((Number(oldMat.ingot_copper) || 0) * 2 + (Number(oldMat.silver_ore) || 0) + (Number(oldMat.ingot_silver) || 0) * 2)
  );
  const ink = Math.max(
    2,
    Math.round((Number(oldMat.jade_shard) || 0) + (Number(oldMat.ingot_gold) || 0) * 2 + (Number(oldMat.ingot_dragon) || 0) * 3)
  );

  return normalizeSave({
    ...base,
    dong: Math.max(120, Math.round((Number(v1.dong) || 0) + dongBonus)),
    wisdom: Math.max(0, Math.round(Number(v1.wisdom) || 0)),
    materials: { lacquer, bamboo, ink },
    cards,
    discoveredRecipes: Array.isArray(v1.discoveredRecipes) ? v1.discoveredRecipes : [],
    missedCards: v1.missedCards && typeof v1.missedCards === 'object' ? v1.missedCards : {},
    badges: Array.isArray(v1.badges) ? v1.badges : [],
    wins,
    dieLevel: oldRelics >= 3 ? 2 : 1,
    unlockedAmulets: oldRelics >= 1 ? ['jade_leaf', 'gold_stamp'] : ['jade_leaf'],
    equippedAmulets: ['jade_leaf'],
  });
}

export function persistSave(save) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SAVE_KEY_V2, JSON.stringify(save));
    }
  } catch (_) {
    // ignore storage quota errors
  }
  return save;
}

export function loadSave() {
  try {
    if (typeof localStorage !== 'undefined') {
      const rawV2 = localStorage.getItem(SAVE_KEY_V2);
      if (rawV2) {
        const parsed = JSON.parse(rawV2);
        return { save: normalizeSave(parsed), migrated: false };
      }
      const rawV1 = localStorage.getItem(SAVE_KEY_V1);
      if (rawV1) {
        const parsedV1 = JSON.parse(rawV1);
        const migrated = migrateFromV1(parsedV1);
        persistSave(migrated);
        return { save: migrated, migrated: true };
      }
    }
  } catch (_) {
    // fallback to default save
  }
  const fresh = createDefaultSave();
  persistSave(fresh);
  return { save: fresh, migrated: false };
}

export function getCafePendingDong(save, currentTime = nowMs()) {
  const cafeLvl = save.buildings?.cafe || 1;
  const perHour = 12 + cafeLvl * 8;
  const elapsedHours = Math.max(0, Math.min(12, (currentTime - (save.cafeLastClaimAt || currentTime)) / 3600000));
  const passive = Math.floor(elapsedHours * perHour);
  return passive + Math.max(0, Math.round(save.cafeBonusDong || 0));
}

export function claimCafeDong(save, currentTime = nowMs()) {
  const amount = getCafePendingDong(save, currentTime);
  if (amount <= 0) return { ok: false, amount: 0 };
  save.dong += amount;
  save.cafeLastClaimAt = currentTime;
  save.cafeBonusDong = 0;
  persistSave(save);
  return { ok: true, amount };
}

export function recordBattleOutcome(save, battle, reward) {
  // Guardar palabras falladas para el modo Repaso rápido
  for (const cid of battle.missedCardIds || []) {
    save.missedCards[cid] = (save.missedCards[cid] || 0) + 1;
  }

  if (battle.phase === 'victory' && reward) {
    const libBonus = 1 + (save.buildings?.library || 1) * 0.12;
    const wisdomGain = Math.round((reward.wisdom || 0) * libBonus);
    save.dong += reward.dong || 0;
    save.wisdom += wisdomGain;
    save.cafeBonusDong = (save.cafeBonusDong || 0) + 10 + (save.buildings?.cafe || 1) * 4;

    if (reward.material) {
      const { id, qty } = reward.material;
      if (save.materials[id] !== undefined) {
        save.materials[id] += qty;
      }
    }

    if (battle.rival?.id && battle.rival.kind !== 'review') {
      save.wins[battle.rival.id] = (save.wins[battle.rival.id] || 0) + 1;
    }

    if (reward.badge && !save.badges.includes(reward.badge)) {
      save.badges.push(reward.badge);
    }

    if (reward.unlockedCardId) {
      const cid = reward.unlockedCardId;
      if (!save.cards[cid]) {
        save.cards[cid] = 1;
      } else if (save.cards[cid] < CARD_MAX_LEVEL) {
        save.cards[cid] += 1;
      }
    }

    for (const rid of battle.usedRecipeIds || []) {
      if (!save.discoveredRecipes.includes(rid)) {
        save.discoveredRecipes.push(rid);
      }
    }

    persistSave(save);
    return { ...reward, wisdom: wisdomGain };
  }

  persistSave(save);
  return null;
}

export function upgradeCard(save, cardId) {
  const current = save.cards[cardId];
  if (!current) return { ok: false, reason: 'Carta bloqueada' };
  if (current >= CARD_MAX_LEVEL) return { ok: false, reason: 'Nivel máximo' };
  const cost = CARD_UPGRADE_COSTS[current + 1];
  if (!cost) return { ok: false, reason: 'Nivel máximo' };
  if (save.dong < cost.dong) return { ok: false, reason: 'Faltan Đồng' };
  if ((save.materials[cost.mat] || 0) < cost.qty) return { ok: false, reason: 'Faltan materiales' };

  save.dong -= cost.dong;
  save.materials[cost.mat] -= cost.qty;
  save.cards[cardId] = current + 1;
  persistSave(save);
  return { ok: true, level: save.cards[cardId] };
}

export function upgradeDie(save) {
  if (save.dieLevel >= 5) return { ok: false, reason: 'Nivel máximo' };
  const next = save.dieLevel + 1;
  const cost = DIE_UPGRADE_COSTS[next];
  if (save.dong < cost.dong) return { ok: false, reason: 'Faltan Đồng' };
  if ((save.materials[cost.mat] || 0) < cost.qty) return { ok: false, reason: 'Faltan materiales' };

  save.dong -= cost.dong;
  save.materials[cost.mat] -= cost.qty;
  save.dieLevel = next;
  persistSave(save);
  return { ok: true, dieLevel: next };
}

export function upgradeBuilding(save, buildingId) {
  const def = getBuildingById(buildingId);
  if (!def) return { ok: false, reason: 'Edificio desconocido' };
  const current = save.buildings[buildingId] || 1;
  if (current >= def.maxLevel) return { ok: false, reason: 'Nivel máximo' };
  const cost = def.cost(current + 1);
  if (save.dong < cost.dong) return { ok: false, reason: 'Faltan Đồng' };
  if ((save.materials[cost.mat] || 0) < cost.qty) return { ok: false, reason: 'Faltan materiales' };

  save.dong -= cost.dong;
  save.materials[cost.mat] -= cost.qty;
  save.buildings[buildingId] = current + 1;
  persistSave(save);
  return { ok: true, level: save.buildings[buildingId] };
}

export function unlockAmulet(save, amuletId) {
  const def = getAmuletById(amuletId);
  if (!def) return { ok: false, reason: 'Amuleto desconocido' };
  if (save.unlockedAmulets.includes(amuletId)) return { ok: false, reason: 'Ya desbloqueado' };
  const templeLvl = save.buildings?.temple || 1;
  if (templeLvl < def.reqTemple) {
    return { ok: false, reason: `Requiere Templo Nv. ${def.reqTemple}` };
  }
  if (save.dong < def.costDong) return { ok: false, reason: 'Faltan Đồng' };
  if (def.costMat && (save.materials[def.costMat.id] || 0) < def.costMat.qty) {
    return { ok: false, reason: 'Faltan materiales' };
  }

  save.dong -= def.costDong;
  if (def.costMat) save.materials[def.costMat.id] -= def.costMat.qty;
  save.unlockedAmulets.push(amuletId);
  if (save.equippedAmulets.length < MAX_EQUIPPED_AMULETS) {
    save.equippedAmulets.push(amuletId);
  }
  persistSave(save);
  return { ok: true };
}

export function toggleEquipAmulet(save, amuletId) {
  if (!save.unlockedAmulets.includes(amuletId)) return { ok: false, reason: 'Bloqueado' };
  const idx = save.equippedAmulets.indexOf(amuletId);
  if (idx >= 0) {
    save.equippedAmulets.splice(idx, 1);
    persistSave(save);
    return { ok: true, equipped: false };
  }
  if (save.equippedAmulets.length >= MAX_EQUIPPED_AMULETS) {
    return { ok: false, reason: 'Máx. 2 amuletos equipados' };
  }
  save.equippedAmulets.push(amuletId);
  persistSave(save);
  return { ok: true, equipped: true };
}

export function buyPack(save, packId) {
  const data = getData();
  const pack = (data.PACKS || []).find((p) => p.id === packId);
  if (!pack) return { ok: false, reason: 'Sobre no encontrado' };
  if (save.dong < pack.cost) return { ok: false, reason: 'Faltan Đồng' };

  const tierSet = new Set(pack.tiers || [1, 2]);
  const pool = (data.CARDS || []).filter((c) => tierSet.has(c.tier));
  if (!pool.length) return { ok: false, reason: 'Sin cartas disponibles' };

  save.dong -= pack.cost;
  const pulls = [];

  for (let i = 0; i < 3; i += 1) {
    const unowned = pool.filter((c) => !save.cards[c.id]);
    const pickNew = unowned.length > 0 && Math.random() < Math.max(0.55, pack.newRate || 0.45);
    const chosen = pickNew
      ? unowned[Math.floor(Math.random() * unowned.length)]
      : pool[Math.floor(Math.random() * pool.length)];

    if (!save.cards[chosen.id]) {
      save.cards[chosen.id] = 1;
      pulls.push({ card: chosen, status: 'new', level: 1 });
    } else if (save.cards[chosen.id] < CARD_MAX_LEVEL) {
      save.cards[chosen.id] += 1;
      pulls.push({ card: chosen, status: 'levelup', level: save.cards[chosen.id] });
    } else {
      save.dong += 45;
      pulls.push({ card: chosen, status: 'dup', level: CARD_MAX_LEVEL, bonusDong: 45 });
    }
  }

  persistSave(save);
  return { ok: true, pack, pulls };
}

export function getUnlockedRegionIds(save) {
  const data = getData();
  const gyms = [...(data.GYMS || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
  const unlocked = [];
  for (let i = 0; i < gyms.length; i += 1) {
    const g = gyms[i];
    if (i === 0) {
      unlocked.push(g.id);
      continue;
    }
    const prev = gyms[i - 1];
    if (save.badges.includes(prev.id) || (save.wins[prev.id] || 0) > 0) {
      unlocked.push(g.id);
    }
  }
  return unlocked;
}

export function hasAllBadges(save) {
  const gyms = getData().GYMS || [];
  return gyms.length > 0 && gyms.every((g) => save.badges.includes(g.id) || (save.wins[g.id] || 0) > 0);
}

export { AMULETS };

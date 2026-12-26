/**
 * VietCards Dojo v12 — Configuración de progresión, dado, amuletos, aldea y mapa
 */

export const DIE_MULTIPLIERS = {
  1: 0.8,
  2: 0.9,
  3: 1.0,
  4: 1.2,
  5: 1.35,
  6: 1.5,
};

export const DIE_FACES = {
  1: [1, 2, 3, 4, 5, 6],
  2: [2, 2, 3, 4, 5, 6],
  3: [2, 3, 4, 5, 6, 6],
  4: [3, 4, 5, 5, 6, 6],
  5: [4, 4, 5, 5, 6, 6],
};

export const DIE_UPGRADE_COSTS = {
  2: { dong: 180, mat: 'bamboo', qty: 4 },
  3: { dong: 360, mat: 'lacquer', qty: 5 },
  4: { dong: 650, mat: 'ink', qty: 6 },
  5: { dong: 1050, mat: 'lacquer', qty: 9 },
};

export const CARD_MAX_LEVEL = 5;
export const CARD_UPGRADE_COSTS = {
  2: { dong: 90, mat: 'bamboo', qty: 2 },
  3: { dong: 180, mat: 'lacquer', qty: 3 },
  4: { dong: 320, mat: 'ink', qty: 4 },
  5: { dong: 520, mat: 'lacquer', qty: 6 },
};

export const MATERIAL_META = {
  lacquer: { id: 'lacquer', name: 'Laca', icon: 'lacquer', color: '#E06B64' },
  bamboo: { id: 'bamboo', name: 'Bambú', icon: 'bamboo', color: '#7ED6BE' },
  ink: { id: 'ink', name: 'Tinta', icon: 'ink', color: '#EFE6D5' },
};

export const AMULETS = [
  {
    id: 'jade_leaf',
    name: 'Hoja de Jade',
    desc: 'Cada bloqueo perfecto cura +8 HP.',
    costDong: 0,
    costMat: null,
    reqTemple: 1,
    starter: true,
  },
  {
    id: 'gold_stamp',
    name: 'Sello de Oro',
    desc: 'Las frases de 2+ cartas hacen +15% daño.',
    costDong: 160,
    costMat: { id: 'bamboo', qty: 3 },
    reqTemple: 1,
  },
  {
    id: 'ink_brush',
    name: 'Pincel de Tinta',
    desc: 'Empiezas cada combate con Racha 1/3.',
    costDong: 240,
    costMat: { id: 'ink', qty: 3 },
    reqTemple: 1,
  },
  {
    id: 'lotus_bell',
    name: 'Campana de Loto',
    desc: '+20 HP máximo al entrar en combate.',
    costDong: 320,
    costMat: { id: 'lacquer', qty: 4 },
    reqTemple: 2,
  },
  {
    id: 'crimson_die',
    name: 'Dado Carmesí',
    desc: 'Suma +1 a tu tirada de dado (máx. 6).',
    costDong: 480,
    costMat: { id: 'lacquer', qty: 6 },
    reqTemple: 3,
  },
  {
    id: 'dragon_seal',
    name: 'Sello del Dragón',
    desc: 'Los críticos de Racha hacen ×1,75.',
    costDong: 720,
    costMat: { id: 'ink', qty: 8 },
    reqTemple: 4,
  },
];

export const BUILDINGS = [
  {
    id: 'library',
    name: 'Biblioteca',
    role: 'Cartas y frases',
    icon: 'deck',
    maxLevel: 5,
    effect: (lvl) => `Bono de estudio: +${lvl * 12}% XP`,
    cost: (nextLvl) => ({ dong: 120 * nextLvl, mat: 'ink', qty: nextLvl + 1 }),
  },
  {
    id: 'cafe',
    name: 'Café',
    role: 'Monedas (Đồng)',
    icon: 'coin',
    maxLevel: 5,
    effect: (lvl) => `Genera +${12 + lvl * 8} ₫ / hora`,
    cost: (nextLvl) => ({ dong: 100 * nextLvl, mat: 'bamboo', qty: nextLvl + 2 }),
  },
  {
    id: 'forge',
    name: 'Forja',
    role: 'Cartas y dado',
    icon: 'die',
    maxLevel: 5,
    effect: (lvl) => `Bono de ataque: +${lvl * 5}%`,
    cost: (nextLvl) => ({ dong: 150 * nextLvl, mat: 'lacquer', qty: nextLvl + 1 }),
  },
  {
    id: 'temple',
    name: 'Templo',
    role: 'Amuletos',
    icon: 'amulet',
    maxLevel: 5,
    effect: (lvl) => `Amuletos hasta nivel ${lvl}`,
    cost: (nextLvl) => ({ dong: 160 * nextLvl, mat: 'ink', qty: nextLvl + 1 }),
  },
];

export const MAP_COORDS = {
  lan: { x: 140, y: 72, short: 'Hanói', side: 'right' },
  bao: { x: 102, y: 120, short: 'Templo', side: 'left' },
  hung: { x: 204, y: 120, short: 'Hạ Long', side: 'right' },
  linh: { x: 160, y: 170, short: 'Huế', side: 'right' },
  mai: { x: 192, y: 218, short: 'Hội An', side: 'left' },
  minh: { x: 150, y: 304, short: 'Saigón', side: 'right' },
};

export const REGION_ROUTE_ORDER = ['lan', 'minh', 'mai', 'hung', 'linh', 'bao'];

export const MAX_EQUIPPED_AMULETS = 2;

export function getAmuletById(id) {
  return AMULETS.find((a) => a.id === id) || null;
}

export function getBuildingById(id) {
  return BUILDINGS.find((b) => b.id === id) || null;
}

export function getDieFaces(dieLevel = 1) {
  const clamped = Math.max(1, Math.min(5, Math.round(dieLevel)));
  return DIE_FACES[clamped] || DIE_FACES[1];
}

export function stripEmoji(str) {
  return String(str || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

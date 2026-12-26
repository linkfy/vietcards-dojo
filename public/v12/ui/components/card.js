/**
 * VietCards Dojo v12 — Plantilla única de carta (Sơn mài)
 * Regla de integridad: si noAids === true nunca muestra traducción española.
 */

const TONE_PATHS = {
  ngang: 'M4 10 C18 10, 38 10, 52 10',
  huyen: 'M4 6 C18 9, 36 14, 52 17',
  sac: 'M4 16 C18 13, 36 8, 52 4',
  hoi: 'M4 11 C16 17, 30 18, 52 8',
  nga: 'M4 12 C16 16, 26 6, 36 10 C42 12, 48 6, 52 4',
  nang: 'M4 10 C20 12, 34 15, 50 18',
};

const TONE_LABELS = {
  ngang: 'Ngang',
  huyen: 'Huyền',
  sac: 'Sắc',
  hoi: 'Hỏi',
  nga: 'Ngã',
  nang: 'Nặng',
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Curva vectorial minimalista para el tono vietnamita.
 * @param {string} toneId
 * @param {string} [color='#B52B24']
 * @returns {string}
 */
export function renderToneCurve(toneId, color = '#B52B24') {
  const path = TONE_PATHS[toneId] || TONE_PATHS.ngang;
  const dot = toneId === 'nang' ? `<circle cx="50" cy="18" r="2.2" fill="${color}" />` : '';
  return `<svg width="56" height="22" viewBox="0 0 56 22" fill="none" aria-hidden="true">
    <path d="M2 18 H54" stroke="rgba(30,24,21,0.16)" stroke-width="1" stroke-dasharray="2 2" />
    <path d="${path}" stroke="${color}" stroke-width="2.4" stroke-linecap="round" />
    ${dot}
  </svg>`;
}

/**
 * Renderiza una carta v12 reutilizable en mano y mesa rival.
 * @param {object} card
 * @param {object} [opts]
 * @param {boolean} [opts.interactive=true]
 * @param {number} [opts.order=0] Posición 1-based si está en la bandeja
 * @param {'normal'|'selected'|'valid'|'error'} [opts.state='normal']
 * @param {boolean} [opts.noAids=false]
 * @param {boolean} [opts.hidePower=false]
 * @param {string} [opts.action='toggle-card']
 * @returns {string}
 */
export function renderCard(card, opts = {}) {
  const {
    interactive = true,
    order = 0,
    state = 'normal',
    noAids = false,
    hidePower = false,
    action = 'toggle-card',
  } = opts;

  const primaryTone = Array.isArray(card.tones) && card.tones.length ? card.tones[0] : 'ngang';
  const toneLabel = TONE_LABELS[primaryTone] || 'Ngang';
  const curveColor =
    state === 'valid' ? '#2D6A5B' : state === 'error' ? '#C23B33' : state === 'selected' ? '#A9721F' : '#B52B24';
  const stateCls =
    state === 'selected'
      ? ' is-selected'
      : state === 'valid'
      ? ' is-valid'
      : state === 'error'
      ? ' is-error'
      : '';

  const orderBadge = order > 0 ? `<span class="v12-card-order">${order}</span>` : '';
  const footer = hidePower
    ? ''
    : `<span class="v12-card-footer">Poder ${Math.round((card.basePower || 24) / 2.5)}</span>`;
  const inner = `
    ${orderBadge}
    <span class="v12-card-tone">${noAids ? 'Tono oculto' : escapeHtml(toneLabel)}</span>
    <span class="v12-card-word">${escapeHtml(card.vi)}</span>
    <span class="v12-card-curve">${noAids ? '' : renderToneCurve(primaryTone, curveColor)}</span>
    ${footer}
  `;

  if (!interactive) {
    return `<div class="v12-card${stateCls}">${inner}</div>`;
  }
  return `<button type="button" class="v12-card${stateCls}" data-action="${escapeHtml(action)}" data-card-id="${escapeHtml(card.id)}">${inner}</button>`;
}

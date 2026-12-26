/**
 * VietCards Dojo v12 — Tienda de sobres (Gacha y Torneo aparcados según plan)
 */

import { icon } from '../icons.js';
import { renderCard } from '../components/card.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderPackModal(packResult) {
  return `
    <div class="v12-modal-backdrop" role="dialog" aria-modal="true" aria-label="Cartas obtenidas">
      <div class="v12-panel v12-modal v12-pack-modal">
        <div style="text-align:center">
          <div class="v12-kicker">${escapeHtml(packResult.pack.name)}</div>
          <h3 class="v12-submap-title">Nuevas cartas</h3>
        </div>
        <div class="v12-pack-pulls">
          ${packResult.pulls
            .map((pull) => {
              const badge =
                pull.status === 'new'
                  ? 'Nueva'
                  : pull.status === 'levelup'
                  ? `Nv. ${pull.level}`
                  : `+${pull.bonusDong} ₫`;
              return `
                <div class="v12-pull-slot">
                  <span class="v12-pull-badge${pull.status === 'new' ? ' is-new' : ''}">${escapeHtml(badge)}</span>
                  ${renderCard(pull.card, {
                    interactive: true,
                    action: 'play-pull-audio',
                    hidePower: false,
                  })}
                </div>
              `;
            })
            .join('')}
        </div>
        <button type="button" class="v12-btn-primary" data-action="close-pack-modal">
          <span>Guardar en mazo</span>
        </button>
      </div>
    </div>
  `;
}

export function renderShopScreen(save, ui) {
  const packs = window.VIET_DATA?.PACKS || [];

  return `
    <div class="v12-screen">
      <div class="v12-panel v12-shop-intro">
        <div>
          <div class="v12-kicker">Mercado lacado</div>
          <h2 class="v12-submap-title">Sobres de cartas</h2>
        </div>
        <p class="v12-submap-focus">
          Cada sobre entrega 3 cartas para ampliar tu vocabulario o subir de nivel las que ya dominas.
        </p>
      </div>

      <div class="v12-pack-list">
        ${packs
          .map((pack) => {
            const canAfford = save.dong >= pack.cost;
            return `
              <article class="v12-paper v12-pack-card">
                <div class="v12-pack-top">
                  <span class="v12-pack-crest">${icon('shop', 22)}</span>
                  <div class="v12-pack-meta">
                    <span class="v12-rival-tag">${escapeHtml(pack.badge || 'Sobre')}</span>
                    <h3 class="v12-building-name">${escapeHtml(pack.name)}</h3>
                    <div class="v12-building-role">${escapeHtml(pack.subtitle || '')}</div>
                  </div>
                </div>
                <button type="button" class="v12-btn-primary" data-action="buy-pack" data-pack-id="${escapeHtml(pack.id)}" ${canAfford ? '' : 'disabled'}>
                  ${icon('coin', 16)}
                  <span>Abrir por ${pack.cost} ₫</span>
                </button>
              </article>
            `;
          })
          .join('')}
      </div>

      <div class="v12-panel v12-parked-note">
        Gacha y Torneo están aparcados mientras se consolida el núcleo de aprendizaje v12.
      </div>

      ${ui.lastPackResult ? renderPackModal(ui.lastPackResult) : ''}
    </div>
  `;
}

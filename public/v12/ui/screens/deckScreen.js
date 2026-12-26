/**
 * VietCards Dojo v12 — Pantalla de Mazo (Cartas + Frases) con plantilla única y detalle
 */

import { icon } from '../icons.js';
import { renderCard, renderToneCurve } from '../components/card.js';
import { CARD_MAX_LEVEL, CARD_UPGRADE_COSTS, MATERIAL_META } from '../../data/v12Config.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderCardDetailModal(card, save) {
  const lvl = save.cards[card.id] || 0;
  const owned = lvl > 0;
  const nextCost = owned && lvl < CARD_MAX_LEVEL ? CARD_UPGRADE_COSTS[lvl + 1] : null;
  const canAfford =
    nextCost && save.dong >= nextCost.dong && (save.materials[nextCost.mat] || 0) >= nextCost.qty;
  const primaryTone = Array.isArray(card.tones) && card.tones.length ? card.tones[0] : 'ngang';
  const matName = nextCost ? MATERIAL_META[nextCost.mat]?.name || nextCost.mat : '';

  return `
    <div class="v12-modal-backdrop" role="dialog" aria-modal="true" aria-label="Detalle de carta">
      <div class="v12-paper v12-modal v12-card-detail">
        <div class="v12-detail-head">
          <span class="v12-mission-tag">${owned ? `Nivel ${lvl}/${CARD_MAX_LEVEL}` : 'Bloqueada'}</span>
          <button type="button" class="v12-audio-btn" data-action="play-audio" data-src="${escapeHtml(card.audio || '')}">
            ${icon('audio', 16)}
            <span>Oír</span>
          </button>
        </div>

        <div class="v12-detail-word-block">
          <div class="v12-detail-word">${escapeHtml(card.vi)}</div>
          <div class="v12-detail-curve">${renderToneCurve(primaryTone, '#B52B24')}</div>
          <div class="v12-detail-phonetic">${escapeHtml(card.phonetic || '')}</div>
        </div>

        <div class="v12-detail-rows">
          <div class="v12-detail-row">
            <span class="v12-detail-lbl">Coloquial</span>
            <strong>${escapeHtml(card.spoken || '')}</strong>
          </div>
          <div class="v12-detail-row">
            <span class="v12-detail-lbl">Literal</span>
            <span>${escapeHtml(card.literal || '')}</span>
          </div>
          ${
            card.note
              ? `<p class="v12-detail-note">${escapeHtml(card.note)}</p>`
              : ''
          }
        </div>

        ${
          nextCost
            ? `<button type="button" class="v12-btn-primary" data-action="upgrade-card" data-card-id="${escapeHtml(card.id)}" ${canAfford ? '' : 'disabled'}>
                ${icon('spark', 16)}
                <span>Mejorar a Nv. ${lvl + 1} (${nextCost.dong} ₫ · ${nextCost.qty} ${escapeHtml(matName)})</span>
              </button>`
            : owned
            ? `<div class="v12-max-badge">Carta al nivel máximo</div>`
            : `<div class="v12-max-badge">Gana combates o abre sobres para conseguirla</div>`
        }

        <button type="button" class="v12-btn-secondary v12-detail-close" data-action="close-card-detail">
          Cerrar
        </button>
      </div>
    </div>
  `;
}

export function renderDeckScreen(save, ui) {
  const data = window.VIET_DATA || { CARDS: [], RECIPES: [] };
  const allCards = data.CARDS || [];
  const allRecipes = data.RECIPES || [];
  const ownedCount = allCards.filter((c) => Boolean(save.cards[c.id])).length;
  const subTab = ui.deckSubTab === 'phrases' ? 'phrases' : 'cards';
  const discoveredSet = new Set(save.discoveredRecipes || []);
  const detailCard = ui.detailCardId ? allCards.find((c) => c.id === ui.detailCardId) : null;

  let contentHtml;
  if (subTab === 'phrases') {
    const sorted = [...allRecipes].sort((a, b) => {
      const da = discoveredSet.has(a.id) ? 0 : 1;
      const db = discoveredSet.has(b.id) ? 0 : 1;
      return da - db || (a.minGym || 1) - (b.minGym || 1);
    });
    contentHtml = `
      <div class="v12-phrase-list">
        ${sorted
          .map((r) => {
            const known = discoveredSet.has(r.id);
            return `
              <article class="${known ? 'v12-paper' : 'v12-panel'} v12-phrase-row${known ? '' : ' is-locked'}">
                <div class="v12-phrase-main">
                  <div class="v12-phrase-vi">${known ? escapeHtml(r.vi) : 'Frase por descubrir'}</div>
                  <div class="v12-phrase-es">${known ? escapeHtml(r.spoken) : `Combina ${r.cards.length} cartas en batalla`}</div>
                  ${known ? `<div class="v12-phrase-lit">Literal: ${escapeHtml(r.literal)}</div>` : ''}
                </div>
                ${
                  known && r.audio
                    ? `<button type="button" class="v12-audio-btn" data-action="play-audio" data-src="${escapeHtml(r.audio)}">
                        ${icon('audio', 16)}
                        <span>Oír</span>
                      </button>`
                    : `<span class="v12-locked-pill">Nv. ${r.minGym || 1}</span>`
                }
              </article>
            `;
          })
          .join('')}
      </div>
    `;
  } else {
    const sortedCards = [...allCards].sort((a, b) => {
      const oa = save.cards[a.id] ? 0 : 1;
      const ob = save.cards[b.id] ? 0 : 1;
      return oa - ob || (a.tier || 1) - (b.tier || 1);
    });
    contentHtml = `
      <div class="v12-deck-grid">
        ${sortedCards
          .map((c) => {
            const lvl = save.cards[c.id] || 0;
            const owned = lvl > 0;
            return `<div class="v12-deck-cell${owned ? '' : ' is-locked'}">
              ${owned ? `<span class="v12-lvl-badge">Nv. ${lvl}</span>` : ''}
              ${renderCard(c, {
                interactive: true,
                action: 'open-card-detail',
                hidePower: !owned,
                noAids: !owned,
              })}
            </div>`;
          })
          .join('')}
      </div>
    `;
  }

  return `
    <div class="v12-screen">
      <div class="v12-subtabs">
        <button type="button" class="v12-subtab${subTab === 'cards' ? ' is-active' : ''}" data-action="deck-subtab" data-subtab="cards">
          Cartas (${ownedCount}/${allCards.length})
        </button>
        <button type="button" class="v12-subtab${subTab === 'phrases' ? ' is-active' : ''}" data-action="deck-subtab" data-subtab="phrases">
          Frases (${discoveredSet.size}/${allRecipes.length})
        </button>
      </div>
      ${contentHtml}
      ${detailCard ? renderCardDetailModal(detailCard, save) : ''}
    </div>
  `;
}

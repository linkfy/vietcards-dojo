/**
 * VietCards Dojo v12 — Pantalla de Mapa de Vietnam, Submapas y Liga
 */

import { icon } from '../icons.js';
import { MAP_COORDS, REGION_ROUTE_ORDER } from '../../data/v12Config.js';
import { getUnlockedRegionIds, hasAllBadges } from '../../state/store.js';
import { getRegionStages, getLeagueRivals } from '../../systems/battleEngine.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderMapScreen(save, ui) {
  const data = window.VIET_DATA || { GYMS: [], SUBMAPS: [] };
  const gyms = data.GYMS || [];
  const unlockedIds = new Set(getUnlockedRegionIds(save));
  const selectedId = ui.selectedRegionId || 'lan';
  const showLeague = Boolean(ui.showLeague);
  const leagueUnlocked = hasAllBadges(save);

  const selectedGym = gyms.find((g) => g.id === selectedId) || gyms[0];
  const selectedSub = (data.SUBMAPS || []).find((s) => s.id === selectedGym?.id);
  const isRegionUnlocked = selectedGym && unlockedIds.has(selectedGym.id);
  const stages = selectedGym ? getRegionStages(selectedGym.id) : [];

  const nodesSvg = REGION_ROUTE_ORDER.map((rid) => {
    const coord = MAP_COORDS[rid];
    const gym = gyms.find((g) => g.id === rid);
    if (!coord || !gym) return '';
    const isUnlocked = unlockedIds.has(rid);
    const isCleared = save.badges.includes(rid) || (save.wins[rid] || 0) > 0;
    const isSelected = rid === selectedId && !showLeague;
    const fill = isCleared ? '#2D6A5B' : isUnlocked ? '#B52B24' : '#3A2F2A';
    const stroke = isSelected ? '#D9A441' : '#F4ECD8';
    const isLeft = coord.side ? coord.side === 'left' : coord.x > 165;
    const textX = isLeft ? coord.x - 16 : coord.x + 16;
    const rectX = isLeft ? textX - 68 : textX;
    return `
      <g class="v12-map-node" data-action="select-region" data-region-id="${escapeHtml(rid)}">
        ${isSelected ? `<circle cx="${coord.x}" cy="${coord.y}" r="18" fill="none" stroke="#D9A441" stroke-width="2" />` : ''}
        <circle cx="${coord.x}" cy="${coord.y}" r="11" fill="${fill}" stroke="${stroke}" stroke-width="2" />
        <rect x="${rectX}" y="${coord.y - 12}" width="68" height="24" rx="6" fill="rgba(22,17,16,0.92)" stroke="${isSelected ? '#D9A441' : 'rgba(217,164,65,0.4)'}" stroke-width="1" />
        <text x="${rectX + 34}" y="${coord.y + 5}" text-anchor="middle" fill="${isUnlocked ? '#EFE6D5' : '#9B8C7E'}" font-size="13" font-weight="700">${escapeHtml(coord.short)}</text>
      </g>
    `;
  }).join('');

  const routePath = REGION_ROUTE_ORDER
    .map((id) => MAP_COORDS[id])
    .filter(Boolean)
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x} ${c.y}`)
    .join(' ');

  const submapHtml = showLeague
    ? `
      <section class="v12-panel v12-submap-card">
        <div class="v12-submap-head">
          <div>
            <div class="v12-kicker">Desafío final</div>
            <h2 class="v12-submap-title">Liga Dragón</h2>
          </div>
          <button type="button" class="v12-btn-secondary v12-btn-compact" data-action="toggle-league">Ver mapa</button>
        </div>
        <div class="v12-stage-list">
          ${getLeagueRivals()
            .map((boss) => {
              const wins = save.wins[boss.id] || 0;
              return `
                <div class="v12-paper v12-stage-row">
                  <img class="v12-avatar is-sm" src="${escapeHtml(boss.portrait)}" alt="${escapeHtml(boss.name)}" />
                  <div class="v12-stage-info">
                    <div class="v12-stage-name">${escapeHtml(boss.name)}</div>
                    <div class="v12-stage-sub">${boss.hp} HP · ${wins > 0 ? `Vencido ×${wins}` : 'Sin ayudas'}</div>
                  </div>
                  <button type="button" class="v12-btn-primary v12-btn-compact" data-action="start-league" data-rival-id="${escapeHtml(boss.id)}">
                    Luchar
                  </button>
                </div>
              `;
            })
            .join('')}
        </div>
      </section>
    `
    : `
      <section class="v12-panel v12-submap-card">
        <div class="v12-submap-head">
          <div>
            <div class="v12-kicker">${escapeHtml(selectedGym?.city || '')} · Etapa ${selectedGym?.order || 1}/6</div>
            <h2 class="v12-submap-title">${escapeHtml(selectedSub?.name || selectedGym?.name || '')}</h2>
          </div>
          ${
            isRegionUnlocked
              ? `<button type="button" class="v12-btn-secondary v12-btn-compact" data-action="start-review" data-region-id="${escapeHtml(selectedGym.id)}">
                  ${icon('streak', 15)}
                  <span>Repaso</span>
                </button>`
              : ''
          }
        </div>
        <p class="v12-submap-focus">${escapeHtml(selectedSub?.vocabFocus || '')}</p>
        ${
          isRegionUnlocked
            ? `<div class="v12-stage-list">
                ${stages
                  .map((st) => {
                    const wins = save.wins[st.id] || 0;
                    const badgeCls = st.kind === 'gym' ? ' is-hard' : st.kind === 'specialist' ? ' is-spec' : '';
                    return `
                      <div class="v12-paper v12-stage-row">
                        <img class="v12-avatar is-sm" src="${escapeHtml(st.portrait)}" alt="${escapeHtml(st.name)}" />
                        <div class="v12-stage-info">
                          <div class="v12-stage-top">
                            <span class="v12-stage-name">${escapeHtml(st.name)}</span>
                            ${wins > 0 ? `<span class="v12-stage-done">${icon('check', 14)}</span>` : ''}
                          </div>
                          <div class="v12-stage-sub">${escapeHtml(st.trait)}</div>
                          <span class="v12-rival-tag${badgeCls}">${escapeHtml(st.modeLabel)} · ${st.hp} HP</span>
                        </div>
                        <button type="button" class="v12-btn-primary v12-btn-compact" data-action="start-stage" data-region-id="${escapeHtml(selectedGym.id)}" data-stage-id="${escapeHtml(st.id)}">
                          Ir
                        </button>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
            : `<div class="v12-locked-box">Gana la medalla de la región anterior para desbloquear ${escapeHtml(selectedGym?.city || 'esta zona')}.</div>`
        }
      </section>
    `;

  return `
    <div class="v12-screen">
      <div class="v12-panel v12-map-card">
        <div class="v12-map-top-row">
          <span class="v12-kicker">Mapa de Vietnam · ${save.badges.length}/6 medallas</span>
          ${
            leagueUnlocked
              ? `<button type="button" class="v12-btn-secondary v12-btn-compact" data-action="toggle-league">${showLeague ? 'Regiones' : 'Liga'}</button>`
              : ''
          }
        </div>
        <svg viewBox="0 0 320 345" width="100%" height="250" role="img" aria-label="Mapa de regiones de Vietnam">
          <path d="M18 52 Q155 34 292 56" stroke="rgba(217,164,65,0.12)" stroke-width="1" fill="none" />
          <path d="M18 148 Q155 130 292 152" stroke="rgba(217,164,65,0.1)" stroke-width="1" fill="none" />
          <path d="M18 248 Q155 230 292 252" stroke="rgba(217,164,65,0.1)" stroke-width="1" fill="none" />
          <path d="M92 34 C112 22, 152 32, 178 52 C196 66, 218 92, 214 114 C208 134, 178 148, 176 170 C196 192, 214 218, 206 250 C198 282, 174 300, 160 320 C144 338, 124 332, 114 314 C108 294, 132 272, 144 254 C162 226, 150 192, 126 162 C104 134, 78 112, 86 76 C88 56, 84 44, 92 34 Z"
            fill="#261B18" stroke="#D9A441" stroke-width="2" />
          <path d="${routePath}" stroke="#D9A441" stroke-width="1.8" stroke-dasharray="5 5" fill="none" opacity="0.6" />
          ${nodesSvg}
        </svg>
      </div>
      ${submapHtml}
    </div>
  `;
}

/**
 * VietCards Dojo v12 — Pantalla de Aldea (4 edificios, 3 materiales, Forja de 1 dado y Amuletos)
 */

import { icon } from '../icons.js';
import {
  AMULETS,
  BUILDINGS,
  DIE_UPGRADE_COSTS,
  MATERIAL_META,
  MAX_EQUIPPED_AMULETS,
  getDieFaces,
} from '../../data/v12Config.js';
import { getCafePendingDong } from '../../state/store.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderVillageScreen(save) {
  const cafePending = getCafePendingDong(save);
  const dieFaces = getDieFaces(save.dieLevel);
  const nextDieCost = save.dieLevel < 5 ? DIE_UPGRADE_COSTS[save.dieLevel + 1] : null;
  const canUpgradeDie =
    nextDieCost && save.dong >= nextDieCost.dong && (save.materials[nextDieCost.mat] || 0) >= nextDieCost.qty;
  const templeLvl = save.buildings.temple || 1;

  return `
    <div class="v12-screen">
      <div class="v12-res-strip">
        <div class="v12-panel v12-res-box">
          <span class="v12-res-ico" style="color:var(--lacquer-gold)">${icon('coin', 18)}</span>
          <strong>${save.dong}</strong>
          <span class="v12-res-lbl">Đồng</span>
        </div>
        ${['lacquer', 'bamboo', 'ink']
          .map((id) => {
            const meta = MATERIAL_META[id];
            return `
              <div class="v12-panel v12-res-box">
                <span class="v12-res-ico" style="color:${meta.color}">${icon(meta.icon, 18)}</span>
                <strong>${save.materials[id] || 0}</strong>
                <span class="v12-res-lbl">${escapeHtml(meta.name)}</span>
              </div>
            `;
          })
          .join('')}
      </div>

      <section class="v12-village-grid">
        ${BUILDINGS.map((b) => {
          const lvl = save.buildings[b.id] || 1;
          const isMax = lvl >= b.maxLevel;
          const cost = isMax ? null : b.cost(lvl + 1);
          const canAfford =
            cost && save.dong >= cost.dong && (save.materials[cost.mat] || 0) >= cost.qty;
          const matName = cost ? MATERIAL_META[cost.mat]?.name || cost.mat : '';

          return `
            <article class="v12-paper v12-building-card">
              <div class="v12-building-top">
                <span class="v12-building-ico">${icon(b.icon, 20)}</span>
                <span class="v12-building-lvl">Nv. ${lvl}</span>
              </div>
              <div>
                <h3 class="v12-building-name">${escapeHtml(b.name)}</h3>
                <div class="v12-building-role">${escapeHtml(b.role)}</div>
              </div>
              <div class="v12-building-eff">${escapeHtml(b.effect(lvl))}</div>
              ${
                b.id === 'cafe' && cafePending > 0
                  ? `<button type="button" class="v12-btn-primary v12-btn-compact" data-action="claim-cafe">
                      Reclamar +${cafePending} ₫
                    </button>`
                  : ''
              }
              ${
                cost
                  ? `<button type="button" class="v12-btn-secondary v12-btn-compact v12-building-btn" data-action="upgrade-building" data-building-id="${escapeHtml(b.id)}" ${canAfford ? '' : 'disabled'}>
                      Subir (${cost.dong} ₫ · ${cost.qty} ${escapeHtml(matName)})
                    </button>`
                  : `<span class="v12-max-tag">Nivel máx.</span>`
              }
            </article>
          `;
        }).join('')}
      </section>

      <section class="v12-panel v12-forge-card">
        <div class="v12-submap-head">
          <div>
            <div class="v12-kicker">Forja del dado</div>
            <h2 class="v12-submap-title">Dado de poder · Nv. ${save.dieLevel}/5</h2>
          </div>
          ${icon('die', 24)}
        </div>
        <div class="v12-die-faces">
          ${dieFaces.map((val) => `<span class="v12-die-face">${val}</span>`).join('')}
        </div>
        ${
          nextDieCost
            ? `<button type="button" class="v12-btn-primary" data-action="upgrade-die" ${canUpgradeDie ? '' : 'disabled'}>
                Mejorar dado (${nextDieCost.dong} ₫ · ${nextDieCost.qty} ${escapeHtml(MATERIAL_META[nextDieCost.mat].name)})
              </button>`
            : `<div class="v12-max-tag" style="color:var(--lacquer-gold)">Dado forjado al máximo</div>`
        }
      </section>

      <section class="v12-panel v12-amulets-card">
        <div class="v12-submap-head">
          <div>
            <div class="v12-kicker">Templo · Equipamiento único</div>
            <h2 class="v12-submap-title">Amuletos (${save.equippedAmulets.length}/${MAX_EQUIPPED_AMULETS})</h2>
          </div>
          ${icon('amulet', 22)}
        </div>
        <div class="v12-amulet-list">
          ${AMULETS.map((am) => {
            const unlocked = save.unlockedAmulets.includes(am.id);
            const equipped = save.equippedAmulets.includes(am.id);
            const templeOk = templeLvl >= am.reqTemple;
            const canBuy =
              !unlocked &&
              templeOk &&
              save.dong >= am.costDong &&
              (!am.costMat || (save.materials[am.costMat.id] || 0) >= am.costMat.qty);
            const costLabel = am.costMat
              ? `${am.costDong} ₫ · ${am.costMat.qty} ${MATERIAL_META[am.costMat.id].name}`
              : `${am.costDong} ₫`;

            return `
              <div class="v12-paper v12-amulet-row${equipped ? ' is-equipped' : ''}">
                <div class="v12-amulet-info">
                  <div class="v12-amulet-name">${escapeHtml(am.name)}</div>
                  <div class="v12-amulet-desc">${escapeHtml(am.desc)}</div>
                </div>
                ${
                  unlocked
                    ? `<button type="button" class="${equipped ? 'v12-btn-primary' : 'v12-btn-secondary'} v12-btn-compact" data-action="toggle-amulet" data-amulet-id="${escapeHtml(am.id)}">
                        ${equipped ? 'Equipado' : 'Equipar'}
                      </button>`
                    : templeOk
                    ? `<button type="button" class="v12-btn-secondary v12-btn-compact v12-building-btn" data-action="unlock-amulet" data-amulet-id="${escapeHtml(am.id)}" ${canBuy ? '' : 'disabled'}>
                        ${escapeHtml(costLabel)}
                      </button>`
                    : `<span class="v12-locked-pill">Templo ${am.reqTemple}</span>`
                }
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <a class="v12-back-link" href="./?ui=v11">Abrir versión anterior (v11)</a>
    </div>
  `;
}

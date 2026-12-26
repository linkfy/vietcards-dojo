/**
 * VietCards Dojo v12 — Pantalla de batalla y lobby inicial de Fase 2
 * Dirección Sơn mài, cero emojis, texto mínimo 13px, sin menú inferior en batalla.
 */

import { icon } from '../icons.js';
import { renderCard } from '../components/card.js';
import { isMuted } from '../../systems/audio.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderAudioButton(src, label, dark = false, playingSrc = '') {
  if (!src) return '';
  const playing = playingSrc && playingSrc === src ? ' is-playing' : '';
  const darkCls = dark ? ' is-dark' : '';
  return `<button type="button" class="v12-audio-btn${darkCls}${playing}" data-action="play-audio" data-src="${escapeHtml(src)}" aria-label="${escapeHtml(label)}">
    ${icon('audio', 16)}
    <span>${escapeHtml(label)}</span>
  </button>`;
}

export function renderLobby(rivals) {
  return `
    <section class="v12-lobby">
      <header class="v12-lobby-header">
        <div class="v12-kicker">Vista previa v12 · Lacado vietnamita</div>
        <h1 class="v12-lobby-title">VietCards Dojo</h1>
        <p class="v12-lobby-sub">
          Fase 2: nuevo núcleo de batalla. Elige un rival para probar tu turno, el dado de poder, la barra de Racha y la defensa activa.
        </p>
      </header>

      <div class="v12-rival-list">
        ${rivals
          .map(
            (rival) => `
              <article class="v12-paper v12-rival-card">
                <div class="v12-rival-card-top">
                  <img class="v12-avatar" src="${escapeHtml(rival.portrait)}" alt="${escapeHtml(rival.name)}" />
                  <div class="v12-rival-meta">
                    <div class="v12-rival-name">${escapeHtml(rival.name)}</div>
                    <div class="v12-rival-role">${escapeHtml(rival.trait)}</div>
                    <span class="v12-rival-tag${rival.noAids ? ' is-hard' : ''}">${escapeHtml(rival.modeLabel)}</span>
                  </div>
                </div>
                <div class="v12-rival-stats">
                  <span>${escapeHtml(rival.city)}</span>
                  <span>${rival.hp} HP · ${rival.enemyAtk} ATQ</span>
                </div>
                <button type="button" class="v12-btn-primary" data-action="start-battle" data-rival-id="${escapeHtml(rival.id)}">
                  ${icon('spark', 18)}
                  <span>Entrar al combate</span>
                </button>
              </article>
            `
          )
          .join('')}
      </div>

      <a class="v12-back-link" href="./">Volver a la versión anterior (v11)</a>
    </section>
  `;
}

function renderHud(battle) {
  const rival = battle.rival;
  const enemyPct = Math.max(0, Math.min(100, Math.round((battle.enemyHp / battle.enemyMaxHp) * 100)));
  const playerPct = Math.max(0, Math.min(100, Math.round((battle.playerHp / battle.playerMaxHp) * 100)));
  const streakPct = Math.max(0, Math.min(100, Math.round((battle.streak / battle.streakMax) * 100)));
  const isRivalPhase = battle.phase === 'rival' || battle.phase === 'rival_result';
  const muted = isMuted();

  return `
    <header class="v12-battle-hud">
      <div class="v12-hud-top">
        <button type="button" class="v12-btn-secondary v12-btn-compact" data-action="open-retreat">
          ${icon('retreat', 16)}
          <span>Retirada</span>
        </button>
        <div class="v12-turn-pill${isRivalPhase ? ' is-rival' : ''}">
          ${isRivalPhase ? `Turno rival` : `Turno ${battle.turn}`}
        </div>
        <button type="button" class="v12-btn-secondary v12-btn-compact" data-action="toggle-mute" aria-label="${muted ? 'Activar audio' : 'Silenciar audio'}">
          ${icon(muted ? 'close' : 'audio', 16)}
          <span>${muted ? 'Off' : 'Audio'}</span>
        </button>
      </div>

      ${
        isRivalPhase
          ? ''
          : `
      <div class="v12-panel v12-enemy-bar">
        <div class="v12-enemy-row">
          <img class="v12-avatar is-sm" src="${escapeHtml(rival.portrait)}" alt="${escapeHtml(rival.name)}" />
          <div class="v12-enemy-info">
            <div class="v12-enemy-name-line">
              <span class="v12-enemy-name">${escapeHtml(rival.name)}</span>
              <span class="v12-hp-num">${battle.enemyHp}/${battle.enemyMaxHp}</span>
            </div>
            <div class="v12-enemy-trait">${escapeHtml(rival.trait)}</div>
          </div>
        </div>
        <div class="v12-meter" aria-label="Vida del rival">
          <div class="v12-meter-fill is-enemy" style="width:${enemyPct}%"></div>
        </div>
      </div>`
      }

      <div class="v12-status-grid">
        <div class="v12-panel v12-status-box">
          <div class="v12-status-line">
            <span class="v12-status-label">${icon('heart', 15)} Vida</span>
            <span>${battle.playerHp}/${battle.playerMaxHp}</span>
          </div>
          <div class="v12-meter" aria-label="Tu vida">
            <div class="v12-meter-fill is-player" style="width:${playerPct}%"></div>
          </div>
        </div>

        <div class="v12-panel v12-status-box${battle.streak >= battle.streakMax ? ' is-crit-ready' : ''}">
          <div class="v12-status-line">
            <span class="v12-status-label is-streak">${icon('streak', 15)} Racha${battle.streak >= battle.streakMax ? ' · CRÍT' : ''}</span>
            <span class="v12-hp-num">${battle.streak}/${battle.streakMax}</span>
          </div>
          <div class="v12-meter" aria-label="Barra de racha">
            <div class="v12-meter-fill is-streak" style="width:${streakPct}%"></div>
          </div>
        </div>
      </div>
    </header>
  `;
}

function renderPlayerStage(battle, ui) {
  const mission = battle.mission;
  const trayCards = battle.tray
    .map((id) => battle.hand.find((c) => c.id === id))
    .filter(Boolean);
  const res = battle.lastAttack;
  const isResult = battle.phase === 'player_result' && res;

  let resultBlock = '';
  if (isResult) {
    if (res.kind === 'hit') {
      resultBlock = `
        <div class="v12-panel v12-result${ui.animateResult ? ' v12-pop' : ''}" data-action="go-rival-turn">
          <div class="v12-result-top">
            <div class="v12-die-badge">
              <span class="${ui.dieRolling ? 'v12-die-rolling' : ''}" style="display:inline-flex">${icon('die', 22)}</span>
              <span>Dado ${res.die} (×${res.mult})${res.isCrit ? ' · CRÍTICO' : ''}</span>
            </div>
            <span class="v12-dmg-num">-${res.dmg} HP</span>
          </div>
          <p class="v12-result-text">
            <strong>${escapeHtml(res.vi)}</strong> — ${escapeHtml(res.note)}
          </p>
          <div class="v12-tray-actions">
            ${renderAudioButton(res.audio, 'Oír', true, ui.playingSrc)}
            <button type="button" class="v12-btn-primary" data-action="go-rival-turn">
              <span>Turno rival</span>
            </button>
          </div>
        </div>
      `;
    } else {
      const fix = res.correction;
      resultBlock = `
        <div class="v12-result is-weak${ui.animateResult ? ' v12-pop' : ''}">
          <div class="v12-result-top">
            <strong style="color:#FFB7B2">Golpe débil · -${res.dmg} HP</strong>
            ${renderAudioButton(fix.audio, 'Oír', true, ui.playingSrc)}
          </div>
          <p class="v12-result-text">
            Forma correcta: <span class="v12-result-fix">${escapeHtml(fix.vi)}</span>
          </p>
          <p class="v12-result-text" style="color:var(--text-muted)">
            Significa «${escapeHtml(fix.es)}». ${fix.literal ? `Literal: ${escapeHtml(fix.literal)}.` : ''}
          </p>
          <button type="button" class="v12-btn-primary" data-action="go-rival-turn">
            <span>Entendido · Turno rival</span>
          </button>
        </div>
      `;
    }
  }

  return `
    <div class="v12-stage-player${ui.animateStage ? ' v12-stage-enter' : ''}">
      <section class="v12-paper v12-mission">
        <div class="v12-mission-head">
          <span class="v12-mission-tag">${mission.isRecipe ? 'Construye la frase' : 'Elige la palabra'}</span>
          ${renderAudioButton(mission.audio, 'Oír', false, ui.playingSrc)}
        </div>
        <p class="v12-mission-text">«${escapeHtml(mission.promptEs)}»</p>
      </section>

      ${
        isResult
          ? resultBlock
          : `
            <section class="v12-panel v12-tray${trayCards.length ? ' is-ready' : ''}">
              <div class="v12-tray-head">
                <span>Tu frase</span>
                <span>${trayCards.length ? `${trayCards.length} carta${trayCards.length > 1 ? 's' : ''}` : 'Toca cartas abajo'}</span>
              </div>
              <div class="v12-tray-slots">
                ${
                  trayCards.length === 0
                    ? `<div class="v12-tray-empty">Selecciona las cartas en orden</div>`
                    : trayCards
                        .map(
                          (card, idx) => `
                            <button type="button" class="v12-tray-chip" data-action="toggle-card" data-card-id="${escapeHtml(card.id)}">
                              <span class="v12-tray-chip-num">${idx + 1}.</span>
                              <span class="v12-serif">${escapeHtml(card.vi)}</span>
                            </button>
                          `
                        )
                        .join('')
                }
              </div>
              <div class="v12-tray-actions">
                <button type="button" class="v12-btn-primary" data-action="play-phrase" ${trayCards.length === 0 ? 'disabled' : ''}>
                  ${icon('die', 18)}
                  <span>Jugar frase</span>
                </button>
                <button type="button" class="v12-btn-secondary" data-action="clear-tray" ${trayCards.length === 0 ? 'disabled' : ''}>
                  Limpiar
                </button>
              </div>
            </section>
          `
      }

      ${
        isResult
          ? ''
          : `
      <section class="v12-hand-wrap">
        <div class="v12-hand-head">
          <span>Tu mano (${battle.hand.length})</span>
          <span style="color:var(--lacquer-gold)">${battle.rival.noAids ? 'Sin ayudas' : 'Toca para añadir'}</span>
        </div>
        <div class="v12-hand-grid">
          ${battle.hand
            .map((card) => {
              const order = battle.tray.indexOf(card.id) + 1;
              const cardState = order > 0 ? 'selected' : 'normal';
              return renderCard(card, {
                interactive: true,
                order,
                state: cardState,
                noAids: battle.rival.noAids,
              });
            })
            .join('')}
        </div>
      </section>`
      }
    </div>
  `;
}

function renderRivalStage(battle, ui) {
  const atk = battle.rivalAttack;
  const def = battle.lastDefense;
  const isResult = battle.phase === 'rival_result' && def;
  const isToneQuestion = atk.question.toLowerCase().includes('tono');
  const enemyPct = Math.max(0, Math.min(100, Math.round((battle.enemyHp / battle.enemyMaxHp) * 100)));

  return `
    <div class="v12-stage-rival${ui.animateStage ? ' v12-stage-enter' : ''}">
      <section class="v12-panel v12-rival-arena">
        <div class="v12-rival-hero-row">
          <img class="v12-avatar" src="${escapeHtml(battle.rival.portrait)}" alt="${escapeHtml(battle.rival.name)}" />
          <div class="v12-rival-hero-meta">
            <div class="v12-enemy-name-line">
              <h2 class="v12-rival-hero-name">${escapeHtml(battle.rival.name)}</h2>
              <span class="v12-hp-num">${battle.enemyHp}/${battle.enemyMaxHp}</span>
            </div>
            <div class="v12-rival-hero-trait">${escapeHtml(battle.rival.trait)}</div>
            <div class="v12-meter" aria-label="Vida del rival">
              <div class="v12-meter-fill is-enemy" style="width:${enemyPct}%"></div>
            </div>
          </div>
        </div>

        <div class="v12-rival-cards-block">
          <div class="v12-tray-head">
            <span>Juega boca arriba</span>
            ${renderAudioButton(atk.audio, 'Oír frase', true, ui.playingSrc)}
          </div>
          <div class="v12-rival-cards-row">
            ${atk.cards
              .map((card) =>
                renderCard(card, {
                  interactive: false,
                  hidePower: true,
                  noAids: battle.rival.noAids || isToneQuestion,
                })
              )
              .join('')}
          </div>
        </div>
      </section>

      ${
        isResult
          ? def.isCorrect
            ? `
              <div class="v12-result is-block${ui.animateResult ? ' v12-pop' : ''}">
                <div class="v12-result-top">
                  <strong style="color:#9EE8D5;display:inline-flex;align-items:center;gap:6px">
                    ${icon('shield', 18)} Bloqueo perfecto · +1 Racha
                  </strong>
                  <span class="v12-dmg-num">-${def.dmg} HP${def.healed ? ` (+${def.healed})` : ''}</span>
                </div>
                <p class="v12-result-text">
                  «${escapeHtml(def.vi)}» → <strong style="color:var(--lacquer-gold)">${escapeHtml(def.correctLabel)}</strong>. Redujiste el golpe de ${def.baseAtk} a ${def.dmg} HP${def.healed ? ` y Hoja de Jade curó +${def.healed}` : ''}.
                </p>
                <div class="v12-tray-actions">
                  ${renderAudioButton(def.audio, 'Oír', true, ui.playingSrc)}
                  <button type="button" class="v12-btn-primary" data-action="go-player-turn">
                    <span>Siguiente turno</span>
                  </button>
                </div>
              </div>
            `
            : `
              <div class="v12-result is-weak${ui.animateResult ? ' v12-pop v12-hit-shake' : ''}">
                <div class="v12-result-top">
                  <strong style="color:#FFB7B2">Golpe directo · -${def.dmg} HP</strong>
                  ${renderAudioButton(def.audio, 'Oír', true, ui.playingSrc)}
                </div>
                <p class="v12-result-text">
                  «${escapeHtml(def.vi)}» → <strong style="color:var(--lacquer-gold)">${escapeHtml(def.correctLabel)}</strong>
                </p>
                <button type="button" class="v12-btn-primary" data-action="go-player-turn">
                  <span>Siguiente turno</span>
                </button>
              </div>
            `
          : `
      <section class="v12-paper v12-defense-panel">
        <div class="v12-mission-head">
          <span class="v12-mission-tag" style="display:inline-flex;align-items:center;gap:6px">
            ${icon('shield', 16)} Defiéndete
          </span>
        </div>
        <p class="v12-defense-question">${escapeHtml(atk.question)}</p>
        <div class="v12-defense-list">
          ${atk.options
            .map(
              (opt) => `<button type="button" class="v12-defense-btn" data-action="pick-defense" data-option-id="${escapeHtml(opt.id)}">
                <span>${escapeHtml(opt.label)}</span>
              </button>`
            )
            .join('')}
        </div>
      </section>`
      }
    </div>
  `;
}

function renderOutcome(battle, ui) {
  const won = battle.phase === 'victory';
  const rew = ui.lastReward;
  const matNames = { lacquer: 'Laca', bamboo: 'Bambú', ink: 'Tinta' };
  const unlockedCard = rew?.unlockedCardId
    ? (window.VIET_DATA?.CARDS || []).find((c) => c.id === rew.unlockedCardId)
    : null;

  return `
    <section class="v12-paper v12-outcome${ui.animateResult ? ' v12-pop' : ''}">
      <div class="v12-kicker" style="color:${won ? 'var(--lacquer-jade)' : 'var(--lacquer-vermilion)'}">
        ${won ? 'Combate superado' : 'Has caído en el dojo'}
      </div>
      <h2 class="v12-outcome-title">${won ? 'Victoria' : 'Derrota'}</h2>
      <p style="margin:0;color:var(--text-muted-on-paper);font-size:var(--fs-sm)">
        ${won ? `Venciste a ${escapeHtml(battle.rival.name)}.` : `${escapeHtml(battle.rival.name)} ganó esta ronda. Repasa las palabras y vuelve a intentarlo.`}
      </p>

      ${
        won && rew
          ? `<div class="v12-rewards-row">
              <span class="v12-reward-chip is-gold">+${rew.dong} ₫</span>
              <span class="v12-reward-chip">+${rew.wisdom} XP</span>
              ${rew.material ? `<span class="v12-reward-chip">+${rew.material.qty} ${escapeHtml(matNames[rew.material.id] || rew.material.id)}</span>` : ''}
              ${rew.badgeName ? `<span class="v12-reward-chip is-gold">${escapeHtml(rew.badgeName)}</span>` : ''}
              ${unlockedCard ? `<span class="v12-reward-chip is-gold">Carta: ${escapeHtml(unlockedCard.vi)}</span>` : ''}
            </div>`
          : ''
      }

      <div class="v12-outcome-stats">
        <div class="v12-stat-pill">
          <span class="v12-stat-val">${battle.turn}</span>
          <span class="v12-stat-lbl">Turnos</span>
        </div>
        <div class="v12-stat-pill">
          <span class="v12-stat-val">${battle.stats.correct}</span>
          <span class="v12-stat-lbl">Aciertos</span>
        </div>
        <div class="v12-stat-pill">
          <span class="v12-stat-val">${battle.stats.blocks}</span>
          <span class="v12-stat-lbl">Bloqueos</span>
        </div>
      </div>

      ${
        battle.stats.wordsPracticed.length
          ? `<div class="v12-word-chips">
              ${battle.stats.wordsPracticed
                .slice(0, 8)
                .map((w) => `<span class="v12-word-chip">${escapeHtml(w)}</span>`)
                .join('')}
            </div>`
          : ''
      }

      <div class="v12-tray-actions">
        <button type="button" class="v12-btn-primary" data-action="rematch">Revancha</button>
        <button type="button" class="v12-btn-secondary" data-action="exit-lobby" style="color:var(--lacquer-ink);border-color:rgba(30,24,21,0.28);background:transparent">
          Volver al mapa
        </button>
      </div>
    </section>
  `;
}

function renderRetreatModal(ui) {
  return `
    <div class="v12-modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirmar retirada">
      <div class="v12-paper v12-modal${ui.animateModal ? ' v12-pop' : ''}">
        <div style="display:flex;align-items:center;gap:8px;color:var(--lacquer-vermilion)">
          ${icon('retreat', 22)}
          <h3 class="v12-serif" style="margin:0;font-size:var(--fs-md);color:var(--lacquer-ink)">¿Retirarte del combate?</h3>
        </div>
        <p style="margin:0;font-size:var(--fs-sm);color:var(--text-muted-on-paper)">
          Volverás al selector de rivales. Podrás empezar de nuevo cuando quieras.
        </p>
        <div class="v12-tray-actions">
          <button type="button" class="v12-btn-secondary" data-action="close-retreat" style="flex:1;color:var(--lacquer-ink);border-color:rgba(30,24,21,0.28);background:transparent">Seguir</button>
          <button type="button" class="v12-btn-primary" data-action="confirm-retreat" style="flex:1">Retirarme</button>
        </div>
      </div>
    </div>
  `;
}

export function renderBattleScreen(battle, ui) {
  let body;
  if (battle.phase === 'victory' || battle.phase === 'defeat') {
    body = renderOutcome(battle, ui);
  } else if (battle.phase === 'rival' || battle.phase === 'rival_result') {
    body = renderRivalStage(battle, ui);
  } else {
    body = renderPlayerStage(battle, ui);
  }

  return `
    <section class="v12-battle">
      ${renderHud(battle)}
      ${body}
      ${ui.showRetreatModal ? renderRetreatModal(ui) : ''}
    </section>
  `;
}

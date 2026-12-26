/**
 * VietCards Dojo v12 — Aplicación completa (Sơn mài)
 * Mapa · Mazo/Frases · Aldea (4 edificios + Dado + Amuletos) · Tienda · Batalla
 */

import { icon } from './ui/icons.js';
import {
  loadSave,
  claimCafeDong,
  recordBattleOutcome,
  upgradeCard,
  upgradeDie,
  upgradeBuilding,
  unlockAmulet,
  toggleEquipAmulet,
  buyPack,
} from './state/store.js';
import {
  getRegionStages,
  getLeagueRivals,
  createReviewRival,
  createBattle,
  toggleCardInTray,
  clearTray,
  playPhrase,
  startRivalTurn,
  resolveDefense,
  advanceToPlayerTurn,
  computeRewards,
  getCardById,
} from './systems/battleEngine.js';
import { playClip, playSfx, toggleMute, isMuted, haptic } from './systems/audio.js';
import { renderBattleScreen } from './ui/screens/battleScreen.js';
import { renderMapScreen } from './ui/screens/mapScreen.js';
import { renderDeckScreen } from './ui/screens/deckScreen.js';
import { renderVillageScreen } from './ui/screens/villageScreen.js';
import { renderShopScreen } from './ui/screens/shopScreen.js';

const root = document.getElementById('v12-root');
let pendingAudioTimer = null;
let toastTimer = null;

const appState = {
  save: null,
  tab: 'map', // 'map' | 'deck' | 'village' | 'shop'
  battle: null,
  ui: {
    selectedRegionId: 'lan',
    showLeague: false,
    deckSubTab: 'cards',
    detailCardId: null,
    lastPackResult: null,
    lastReward: null,
    showRetreatModal: false,
    playingSrc: '',
    dieRolling: false,
    animateStage: false,
    animateResult: false,
    animateModal: false,
    toast: '',
  },
};

function clearPendingAudio() {
  if (pendingAudioTimer !== null) {
    clearTimeout(pendingAudioTimer);
    pendingAudioTimer = null;
  }
}

function showToast(msg) {
  appState.ui.toast = msg;
  if (toastTimer !== null) clearTimeout(toastTimer);
  syncToast();
  toastTimer = setTimeout(() => {
    appState.ui.toast = '';
    syncToast();
    toastTimer = null;
  }, 2400);
}

function syncToast() {
  if (!root) return;
  const existing = root.querySelector('.v12-toast');
  if (!appState.ui.toast) {
    if (existing) existing.remove();
    return;
  }
  if (existing) {
    existing.textContent = appState.ui.toast;
    return;
  }
  const el = document.createElement('div');
  el.className = 'v12-toast';
  el.setAttribute('role', 'status');
  el.textContent = appState.ui.toast;
  root.appendChild(el);
}

function syncAudioButtons() {
  if (!root) return;
  const buttons = root.querySelectorAll('[data-action="play-audio"]');
  for (const btn of buttons) {
    const matches = Boolean(appState.ui.playingSrc) && btn.dataset.src === appState.ui.playingSrc;
    btn.classList.toggle('is-playing', matches);
  }
}

function renderTopBar() {
  const muted = isMuted();
  const badgesCount = appState.save.badges.length;
  return `
    <header class="v12-top-bar">
      <div class="v12-brand">
        <span class="v12-brand-title">VietCards Dojo</span>
        <span class="v12-brand-sub">${badgesCount}/6 medallas · Dado Nv. ${appState.save.dieLevel}</span>
      </div>
      <div class="v12-top-right">
        <div class="v12-coin-pill" aria-label="Đồng">
          ${icon('coin', 16)}
          <span>${appState.save.dong}</span>
        </div>
        <button type="button" class="v12-btn-secondary v12-btn-compact" data-action="toggle-mute" aria-label="${muted ? 'Activar audio' : 'Silenciar audio'}">
          ${icon(muted ? 'close' : 'audio', 16)}
        </button>
      </div>
    </header>
  `;
}

function renderBottomNav() {
  const items = [
    { id: 'map', label: 'Mapa', ico: 'map' },
    { id: 'deck', label: 'Mazo', ico: 'deck' },
    { id: 'village', label: 'Aldea', ico: 'village' },
    { id: 'shop', label: 'Tienda', ico: 'shop' },
  ];
  return `
    <nav class="v12-bottom-nav" aria-label="Navegación principal">
      ${items
        .map(
          (item) => `<button type="button" class="v12-nav-item${appState.tab === item.id ? ' is-active' : ''}" data-action="nav-tab" data-tab="${item.id}">
            ${icon(item.ico, 20)}
            <span>${item.label}</span>
          </button>`
        )
        .join('')}
    </nav>
  `;
}

function render() {
  if (!root) return;
  if (appState.battle) {
    root.innerHTML = renderBattleScreen(appState.battle, appState.ui);
  } else {
    let content;
    if (appState.tab === 'deck') content = renderDeckScreen(appState.save, appState.ui);
    else if (appState.tab === 'village') content = renderVillageScreen(appState.save, appState.ui);
    else if (appState.tab === 'shop') content = renderShopScreen(appState.save, appState.ui);
    else content = renderMapScreen(appState.save, appState.ui);

    root.innerHTML = `
      ${renderTopBar()}
      <main class="v12-main">${content}</main>
      ${renderBottomNav()}
    `;
  }
  syncToast();
  appState.ui.animateStage = false;
  appState.ui.animateResult = false;
  appState.ui.animateModal = false;
}

function triggerAudio(src) {
  clearPendingAudio();
  if (!src) return;
  appState.ui.playingSrc = src;
  syncAudioButtons();
  playClip(src, () => {
    if (appState.ui.playingSrc === src) {
      appState.ui.playingSrc = '';
      syncAudioButtons();
    }
  });
}

function scheduleAudio(src, delayMs) {
  clearPendingAudio();
  if (!src) return;
  pendingAudioTimer = setTimeout(() => {
    pendingAudioTimer = null;
    triggerAudio(src);
  }, delayMs);
}

function startBattle(rival) {
  if (!rival) return;
  clearPendingAudio();
  appState.battle = createBattle(rival, appState.save);
  appState.ui.lastReward = null;
  appState.ui.showRetreatModal = false;
  appState.ui.dieRolling = false;
  appState.ui.animateStage = true;
  appState.ui.animateResult = false;
  appState.ui.animateModal = false;
  render();
  if (appState.battle.mission && appState.battle.mission.audio) {
    triggerAudio(appState.battle.mission.audio);
  } else {
    playSfx('tap');
  }
}

function finalizeBattleIfOver(battle) {
  if (battle.phase === 'victory') {
    const rawReward = computeRewards(battle, appState.save);
    appState.ui.lastReward = recordBattleOutcome(appState.save, battle, rawReward);
  } else if (battle.phase === 'defeat') {
    recordBattleOutcome(appState.save, battle, null);
    appState.ui.lastReward = null;
  }
}

function handleAction(action, target) {
  const battle = appState.battle;

  // Navegación global fuera de batalla
  if (action === 'nav-tab') {
    clearPendingAudio();
    appState.tab = target.dataset.tab || 'map';
    appState.ui.detailCardId = null;
    appState.ui.lastPackResult = null;
    haptic('tap');
    render();
    return;
  }

  if (action === 'play-audio') {
    triggerAudio(target.dataset.src);
    return;
  }

  if (action === 'toggle-mute') {
    clearPendingAudio();
    toggleMute();
    appState.ui.playingSrc = '';
    render();
    return;
  }

  // Mapa y submapas
  if (action === 'select-region') {
    appState.ui.selectedRegionId = target.dataset.regionId || 'lan';
    appState.ui.showLeague = false;
    haptic('tap');
    render();
    return;
  }

  if (action === 'toggle-league') {
    appState.ui.showLeague = !appState.ui.showLeague;
    haptic('tap');
    render();
    return;
  }

  if (action === 'start-stage') {
    const stages = getRegionStages(target.dataset.regionId || 'lan');
    const rival = stages.find((s) => s.id === target.dataset.stageId) || stages[0];
    startBattle(rival);
    return;
  }

  if (action === 'start-league') {
    const rival = getLeagueRivals().find((b) => b.id === target.dataset.rivalId);
    startBattle(rival);
    return;
  }

  if (action === 'start-review') {
    const rival = createReviewRival(target.dataset.regionId || 'lan', appState.save);
    startBattle(rival);
    return;
  }

  // Mazo y Frases
  if (action === 'deck-subtab') {
    appState.ui.deckSubTab = target.dataset.subtab || 'cards';
    haptic('tap');
    render();
    return;
  }

  if (action === 'open-card-detail') {
    const card = getCardById(target.dataset.cardId);
    if (!card) return;
    appState.ui.detailCardId = card.id;
    render();
    if (card.audio) triggerAudio(card.audio);
    return;
  }

  if (action === 'close-card-detail') {
    clearPendingAudio();
    appState.ui.detailCardId = null;
    render();
    return;
  }

  if (action === 'upgrade-card') {
    const res = upgradeCard(appState.save, target.dataset.cardId);
    if (res.ok) {
      playSfx('block');
      haptic('block');
      showToast(`Carta mejorada a Nv. ${res.level}`);
    } else {
      showToast(res.reason);
    }
    render();
    return;
  }

  // Aldea, Forja y Amuletos
  if (action === 'claim-cafe') {
    const res = claimCafeDong(appState.save);
    if (res.ok) {
      playSfx('block');
      haptic('hit');
      showToast(`+${res.amount} ₫ del Café`);
    }
    render();
    return;
  }

  if (action === 'upgrade-building') {
    const res = upgradeBuilding(appState.save, target.dataset.buildingId);
    if (res.ok) {
      playSfx('block');
      haptic('block');
      showToast(`Edificio subido a Nv. ${res.level}`);
    } else {
      showToast(res.reason);
    }
    render();
    return;
  }

  if (action === 'upgrade-die') {
    const res = upgradeDie(appState.save);
    if (res.ok) {
      playSfx('crit');
      haptic('crit');
      showToast(`Dado forjado a Nv. ${res.dieLevel}`);
    } else {
      showToast(res.reason);
    }
    render();
    return;
  }

  if (action === 'unlock-amulet') {
    const res = unlockAmulet(appState.save, target.dataset.amuletId);
    if (res.ok) {
      playSfx('block');
      haptic('block');
      showToast('Amuleto desbloqueado');
    } else {
      showToast(res.reason);
    }
    render();
    return;
  }

  if (action === 'toggle-amulet') {
    const res = toggleEquipAmulet(appState.save, target.dataset.amuletId);
    if (res.ok) {
      haptic('tap');
      showToast(res.equipped ? 'Amuleto equipado' : 'Amuleto guardado');
    } else {
      showToast(res.reason);
    }
    render();
    return;
  }

  // Tienda de sobres
  if (action === 'buy-pack') {
    const res = buyPack(appState.save, target.dataset.packId);
    if (res.ok) {
      playSfx('victory');
      haptic('pack');
      appState.ui.lastPackResult = res;
    } else {
      showToast(res.reason);
    }
    render();
    return;
  }

  if (action === 'play-pull-audio') {
    const card = getCardById(target.dataset.cardId);
    if (card && card.audio) playClip(card.audio);
    return;
  }

  if (action === 'close-pack-modal') {
    appState.ui.lastPackResult = null;
    render();
    return;
  }

  // Acciones dentro de batalla
  if (!battle) return;

  switch (action) {
    case 'toggle-card': {
      clearPendingAudio();
      const cardId = target.dataset.cardId;
      const card = battle.hand.find((c) => c.id === cardId);
      toggleCardInTray(battle, cardId);
      haptic('tap');
      render();
      if (card && card.audio) playClip(card.audio);
      else playSfx('tap');
      break;
    }
    case 'clear-tray':
      clearPendingAudio();
      clearTray(battle);
      haptic('tap');
      playSfx('tap');
      render();
      break;
    case 'play-phrase': {
      const result = playPhrase(battle);
      if (!result) return;
      clearPendingAudio();
      appState.ui.animateResult = true;
      if (battle.phase === 'victory') {
        finalizeBattleIfOver(battle);
        playSfx('victory');
        haptic('crit');
        render();
        if (result.audio) scheduleAudio(result.audio, 220);
      } else if (result.kind === 'hit') {
        playSfx(result.isCrit ? 'crit' : 'die');
        haptic(result.isCrit ? 'crit' : 'hit');
        appState.ui.dieRolling = true;
        setTimeout(() => {
          appState.ui.dieRolling = false;
        }, 560);
        render();
        if (result.audio) scheduleAudio(result.audio, 180);
      } else {
        playSfx('weak');
        haptic('weak');
        render();
        if (result.correction && result.correction.audio) {
          scheduleAudio(result.correction.audio, 160);
        }
      }
      break;
    }
    case 'go-rival-turn':
      if (battle.phase !== 'player_result') return;
      clearPendingAudio();
      startRivalTurn(battle);
      appState.ui.animateStage = true;
      render();
      if (battle.rivalAttack && battle.rivalAttack.audio) {
        triggerAudio(battle.rivalAttack.audio);
      } else {
        playSfx('tap');
      }
      break;
    case 'pick-defense': {
      const def = resolveDefense(battle, target.dataset.optionId);
      if (!def) return;
      clearPendingAudio();
      appState.ui.animateResult = true;
      if (battle.phase === 'defeat') {
        finalizeBattleIfOver(battle);
        playSfx('defeat');
        haptic('weak');
      } else {
        playSfx(def.isCorrect ? 'block' : 'weak');
        haptic(def.isCorrect ? 'block' : 'weak');
      }
      render();
      if (def.audio) scheduleAudio(def.audio, 180);
      break;
    }
    case 'go-player-turn':
      if (battle.phase !== 'rival_result') return;
      clearPendingAudio();
      advanceToPlayerTurn(battle);
      appState.ui.animateStage = true;
      render();
      if (battle.mission && battle.mission.audio) {
        triggerAudio(battle.mission.audio);
      } else {
        playSfx('tap');
      }
      break;
    case 'open-retreat':
      appState.ui.showRetreatModal = true;
      appState.ui.animateModal = true;
      render();
      break;
    case 'close-retreat':
      appState.ui.showRetreatModal = false;
      render();
      break;
    case 'confirm-retreat':
    case 'exit-lobby':
      clearPendingAudio();
      appState.battle = null;
      appState.ui.showRetreatModal = false;
      appState.ui.lastReward = null;
      appState.ui.playingSrc = '';
      render();
      break;
    case 'rematch':
      startBattle(battle.rival);
      break;
    default:
      break;
  }
}

function init() {
  if (!root) return;
  if (!window.VIET_DATA) {
    root.innerHTML = `<div class="v12-main"><div class="v12-paper v12-submap-card">Error cargando datos del currículo. Recarga la página.</div></div>`;
    return;
  }
  const { save, migrated } = loadSave();
  appState.save = save;

  root.addEventListener('click', (e) => {
    const target = e.target.closest('[data-action]');
    if (!target) return;
    handleAction(target.dataset.action, target);
  });

  render();
  if (migrated) {
    showToast('Progreso v1 migrado a v12');
  }
}

init();

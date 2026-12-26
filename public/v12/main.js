/**
 * VietCards Dojo v12 — Punto de entrada (Fase 2: Núcleo de batalla en ?ui=v12)
 */

import {
  getDemoRivals,
  createBattle,
  toggleCardInTray,
  clearTray,
  playPhrase,
  startRivalTurn,
  resolveDefense,
  advanceToPlayerTurn,
} from './systems/battleEngine.js';
import { playClip, playSfx, toggleMute } from './systems/audio.js';
import { renderLobby, renderBattleScreen } from './ui/screens/battleScreen.js';

const root = document.getElementById('v12-root');

const appState = {
  rivals: [],
  battle: null,
  ui: {
    showRetreatModal: false,
    playingSrc: '',
    dieRolling: false,
    animateStage: false,
    animateResult: false,
    animateModal: false,
  },
};

function syncAudioButtons() {
  if (!root) return;
  const buttons = root.querySelectorAll('[data-action="play-audio"]');
  for (const btn of buttons) {
    const matches = Boolean(appState.ui.playingSrc) && btn.dataset.src === appState.ui.playingSrc;
    btn.classList.toggle('is-playing', matches);
  }
}

function render() {
  if (!root) return;
  if (!appState.battle) {
    root.innerHTML = renderLobby(appState.rivals);
  } else {
    root.innerHTML = renderBattleScreen(appState.battle, appState.ui);
  }
  appState.ui.animateStage = false;
  appState.ui.animateResult = false;
  appState.ui.animateModal = false;
}

function triggerAudio(src) {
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

function startBattle(rivalId) {
  const rival = appState.rivals.find((r) => r.id === rivalId) || appState.rivals[0];
  if (!rival) return;
  appState.battle = createBattle(rival);
  appState.ui.showRetreatModal = false;
  appState.ui.dieRolling = false;
  appState.ui.animateStage = true;
  appState.ui.animateResult = false;
  appState.ui.animateModal = false;
  playSfx('tap');
  render();
}

function handleAction(action, target) {
  const battle = appState.battle;

  if (action === 'start-battle') {
    startBattle(target.dataset.rivalId);
    return;
  }

  if (action === 'play-audio') {
    triggerAudio(target.dataset.src);
    return;
  }

  if (action === 'toggle-mute') {
    toggleMute();
    appState.ui.playingSrc = '';
    render();
    return;
  }

  if (!battle) return;

  switch (action) {
    case 'toggle-card':
      toggleCardInTray(battle, target.dataset.cardId);
      playSfx('tap');
      render();
      break;
    case 'clear-tray':
      clearTray(battle);
      playSfx('tap');
      render();
      break;
    case 'play-phrase': {
      const result = playPhrase(battle);
      if (!result) return;
      appState.ui.animateResult = true;
      if (battle.phase === 'victory') {
        playSfx('victory');
      } else if (result.kind === 'hit') {
        playSfx(result.isCrit ? 'crit' : 'die');
        appState.ui.dieRolling = true;
        setTimeout(() => {
          appState.ui.dieRolling = false;
        }, 560);
      } else {
        playSfx('weak');
      }
      render();
      break;
    }
    case 'go-rival-turn':
      if (battle.phase !== 'player_result') return;
      startRivalTurn(battle);
      appState.ui.animateStage = true;
      playSfx('tap');
      render();
      if (battle.rivalAttack && battle.rivalAttack.audio) {
        triggerAudio(battle.rivalAttack.audio);
      }
      break;
    case 'pick-defense': {
      const def = resolveDefense(battle, target.dataset.optionId);
      if (!def) return;
      appState.ui.animateResult = true;
      if (battle.phase === 'defeat') playSfx('defeat');
      else playSfx(def.isCorrect ? 'block' : 'weak');
      render();
      break;
    }
    case 'go-player-turn':
      if (battle.phase !== 'rival_result') return;
      advanceToPlayerTurn(battle);
      appState.ui.animateStage = true;
      playSfx('tap');
      render();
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
      appState.battle = null;
      appState.ui.showRetreatModal = false;
      appState.ui.playingSrc = '';
      render();
      break;
    case 'rematch':
      startBattle(battle.rival.id);
      break;
    default:
      break;
  }
}

function init() {
  if (!root) return;
  if (!window.VIET_DATA) {
    root.innerHTML = `<div class="v12-lobby"><div class="v12-paper v12-rival-card">Error cargando datos del currículo. Recarga la página.</div></div>`;
    return;
  }
  appState.rivals = getDemoRivals();
  root.addEventListener('click', (e) => {
    const target = e.target.closest('[data-action]');
    if (!target) return;
    handleAction(target.dataset.action, target);
  });
  render();
}

init();

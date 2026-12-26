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
let pendingAudioTimer = null;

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

function clearPendingAudio() {
  if (pendingAudioTimer !== null) {
    clearTimeout(pendingAudioTimer);
    pendingAudioTimer = null;
  }
}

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

function startBattle(rivalId) {
  clearPendingAudio();
  const rival = appState.rivals.find((r) => r.id === rivalId) || appState.rivals[0];
  if (!rival) return;
  appState.battle = createBattle(rival);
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
    clearPendingAudio();
    toggleMute();
    appState.ui.playingSrc = '';
    render();
    return;
  }

  if (!battle) return;

  switch (action) {
    case 'toggle-card': {
      clearPendingAudio();
      const cardId = target.dataset.cardId;
      const card = battle.hand.find((c) => c.id === cardId);
      toggleCardInTray(battle, cardId);
      render();
      if (card && card.audio) {
        playClip(card.audio);
      } else {
        playSfx('tap');
      }
      break;
    }
    case 'clear-tray':
      clearPendingAudio();
      clearTray(battle);
      playSfx('tap');
      render();
      break;
    case 'play-phrase': {
      const result = playPhrase(battle);
      if (!result) return;
      clearPendingAudio();
      appState.ui.animateResult = true;
      if (battle.phase === 'victory') {
        playSfx('victory');
        render();
        if (result.audio) {
          scheduleAudio(result.audio, 220);
        }
      } else if (result.kind === 'hit') {
        playSfx(result.isCrit ? 'crit' : 'die');
        appState.ui.dieRolling = true;
        setTimeout(() => {
          appState.ui.dieRolling = false;
        }, 560);
        render();
        if (result.audio) {
          scheduleAudio(result.audio, 180);
        }
      } else {
        playSfx('weak');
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
      if (battle.phase === 'defeat') playSfx('defeat');
      else playSfx(def.isCorrect ? 'block' : 'weak');
      render();
      if (def.audio) {
        scheduleAudio(def.audio, 180);
      }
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

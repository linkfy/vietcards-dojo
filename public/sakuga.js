/* VietCards Dojo — Sakuga Anime Combat FX Engine (v6.0)
 * Pure Vanilla JS + HTML5 Canvas 2D + Web Animations API.
 * DPR-safe, offscreen glow cache (zero shadowBlur in particle loops) for 60fps iOS Safari.
 */
(function () {
  'use strict';

  const TONE_PALETTE = {
    ngang: { core: '#e9fff9', main: '#38e6b4', edge: '#0e7d63', label: 'Lanza Jade' },
    huyen: { core: '#eaf5ff', main: '#5aa9ff', edge: '#1b4f8a', label: 'Cascada Azul' },
    sac: { core: '#fff1ed', main: '#ff5a3c', edge: '#991e12', label: 'Colmillo Carmesí' },
    hoi: { core: '#fff8e1', main: '#ffbe33', edge: '#a66208', label: 'Bumerán Loto' },
    nga: { core: '#ffeaf4', main: '#ff4da0', edge: '#8b174f', label: 'Rayo Quebrado' },
    nang: { core: '#fff2d8', main: '#d99e42', edge: '#5a3d14', label: 'Sello Sísmico' },
    gold: { core: '#fffbe6', main: '#ffd24c', edge: '#9e6804', label: 'Dragón' },
    crimson: { core: '#ffebe8', main: '#ff3b30', edge: '#7a0f08', label: 'Carmesí' },
    cyan: { core: '#e8fffb', main: '#00f5d4', edge: '#087d73', label: 'Parry' },
  };

  const MAX_ARENA_PARTICLES = 85;
  const MAX_GLOBAL_PARTICLES = 110;
  const MAX_SPEEDLINES = 44;

  const CITY_CLIMATES = {
    hanoi: { count: 16, colors: ['#ffd5e2', '#ffb8cf', '#fff0f5'], speedY: 0.45, speedX: -0.35, rMin: 2.2, rMax: 4.5, glow: false },
    saigon: { count: 18, colors: ['#ffe29a', '#ffb347', '#fff2cf'], speedY: -0.38, speedX: 0.25, rMin: 1.5, rMax: 3.1, glow: true },
    hoian: { count: 16, colors: ['#ff9d42', '#ffd166', '#ff6b6b'], speedY: -0.58, speedX: 0.14, rMin: 2.6, rMax: 4.8, glow: true },
    halong: { count: 18, colors: ['#d6fff5', '#9ee6dc', '#f0fffe'], speedY: 0.16, speedX: 0.32, rMin: 3.0, rMax: 5.8, glow: false },
    hue: { count: 20, colors: ['#c2d9ff', '#ffdf8e', '#e5b8ff'], speedY: 0.62, speedX: -0.22, rMin: 1.8, rMax: 3.4, glow: true },
    imperial: { count: 22, colors: ['#ffe484', '#ff9b42', '#fff7d4'], speedY: -0.52, speedX: 0.16, rMin: 1.9, rMax: 3.8, glow: true },
  };

  function nowMs() {
    return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function buildGlowSprite(mainColor, coreColor) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const gctx = c.getContext('2d');
    if (!gctx) return null;
    const grad = gctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, coreColor || '#ffffff');
    grad.addColorStop(0.32, mainColor);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 32, 32);
    return c;
  }

  const Sakuga = {
    globalCanvas: null,
    globalCtx: null,
    arenaCanvas: null,
    arenaCtx: null,
    arenaRaf: null,
    globalRaf: null,
    arenaLastTs: 0,
    globalLastTs: 0,
    frameCount: 0,
    climate: 'hanoi',
    reducedMotion: false,
    timeScale: 1.0,
    hitstopUntil: 0,
    invertTimer: null,
    shakeTimer: null,
    koTimer: null,
    cutinTimer: null,
    activeOverlayCleanup: null,
    weatherParticles: [],
    arenaParticles: [],
    globalParticles: [],
    flyingCoins: [],
    projectiles: [],
    slashes: [],
    rings: [],
    speedlineFX: null,
    clashState: null, // { active, ratio, targetRatio, pulse, playerColor, enemyColor, resolving, resolveStart }
    impactFlash: null, // { t, dur, ox, oy, kind }
    glowCache: {},
    pendingTimers: [],

    initGlowCache() {
      if (Object.keys(this.glowCache).length > 0 || typeof document === 'undefined') return;
      Object.keys(TONE_PALETTE).forEach((k) => {
        const pal = TONE_PALETTE[k];
        this.glowCache[k] = buildGlowSprite(pal.main, pal.core);
      });
    },

    getGlow(keyOrColor) {
      this.initGlowCache();
      if (this.glowCache[keyOrColor]) return this.glowCache[keyOrColor];
      if (typeof keyOrColor === 'string' && keyOrColor.startsWith('#')) {
        if (!this.glowCache[keyOrColor]) {
          this.glowCache[keyOrColor] = buildGlowSprite(keyOrColor, '#ffffff');
        }
        return this.glowCache[keyOrColor];
      }
      return this.glowCache.gold || null;
    },

    setReducedMotion(flag) {
      this.reducedMotion = !!flag;
    },

    clearPendingTimers() {
      this.pendingTimers.forEach((id) => clearTimeout(id));
      this.pendingTimers = [];
      if (this.koTimer) { clearTimeout(this.koTimer); this.koTimer = null; }
      if (this.invertTimer) { clearTimeout(this.invertTimer); this.invertTimer = null; }
    },

    initGlobal() {
      this.initGlowCache();
      this.globalCanvas = document.getElementById('global-fx-canvas');
      if (!this.globalCanvas) return;
      this.globalCtx = this.globalCanvas.getContext('2d');
      this.resizeCanvas(this.globalCanvas, this.globalCtx);
    },

    resizeCanvas(canvas, ctx) {
      if (!canvas || !ctx) return;
      const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
      const r = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width));
      const h = Math.max(1, Math.round(r.height));
      const tw = Math.round(w * dpr);
      const th = Math.round(h * dpr);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      canvas._cssW = w;
      canvas._cssH = h;
    },

    animateEl(el, keyframes, opts) {
      if (!el) return;
      if (this.reducedMotion) return;
      if (typeof el.animate === 'function') {
        try {
          el.animate(keyframes, opts);
          return;
        } catch (_e) {}
      }
    },

    shakeArena(intensity = 7, dur = 320) {
      const arena = document.getElementById('arena-box');
      if (!arena || this.reducedMotion) return;
      const steps = 8;
      const frames = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const amp = intensity * Math.exp(-t * 4.2);
        const dx = i === steps ? 0 : Math.sin(i * 2.4) * amp;
        const dy = i === steps ? 0 : Math.cos(i * 3.1) * amp * 0.55;
        frames.push({ transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)` });
      }
      this.animateEl(arena, frames, { duration: dur, easing: 'linear' });
    },

    hitstop(ms = 80, kind = 'hit', normX = 0.78, normY = 0.34) {
      const dur = this.reducedMotion ? Math.min(45, ms) : ms;
      const t = nowMs();
      this.hitstopUntil = Math.max(this.hitstopUntil, t + dur);

      const arena = document.getElementById('arena-box');
      if (arena && !this.reducedMotion) {
        arena.classList.add('arena-impact-invert');
        if (this.invertTimer) clearTimeout(this.invertTimer);
        const invertMs = kind === 'break' || kind === 'ko' ? 88 : kind === 'parry' ? 68 : 48;
        this.invertTimer = setTimeout(() => {
          arena.classList.remove('arena-impact-invert');
        }, invertMs);
      }

      const w = this.arenaCanvas ? (this.arenaCanvas._cssW || 374) : 374;
      const h = this.arenaCanvas ? (this.arenaCanvas._cssH || 176) : 176;
      this.impactFlash = {
        t0: t,
        dur: Math.max(110, dur + 55),
        ox: w * normX,
        oy: h * normY,
        kind,
      };
      this.shakeArena(kind === 'ko' || kind === 'break' ? 12 : kind === 'parry' ? 9 : 6, kind === 'ko' ? 480 : 280);
    },

    speedlines(opts = {}) {
      const { cx = 0.5, cy = 0.25, color = '#fff7d6', accent = '#ffd24c', count = 38, dur = 380, global = true } = opts;
      if (this.reducedMotion && count > 18) {
        this.speedlineFX = { cx, cy, color, accent, count: 16, dur: Math.min(240, dur), t0: nowMs(), global };
      } else {
        this.speedlineFX = { cx, cy, color, accent, count: Math.min(MAX_SPEEDLINES, count), dur, t0: nowMs(), global };
      }
      if (global) this.startGlobalLoop();
    },

    pushArenaParticle(p) {
      if (this.arenaParticles.length >= MAX_ARENA_PARTICLES) {
        this.arenaParticles.shift();
      }
      this.arenaParticles.push(p);
    },

    pushGlobalParticle(p) {
      if (this.globalParticles.length >= MAX_GLOBAL_PARTICLES) {
        this.globalParticles.shift();
      }
      this.globalParticles.push(p);
    },

    attachArena(canvas, climate = 'hanoi') {
      this.detachArena();
      this.initGlowCache();
      this.arenaCanvas = canvas;
      this.climate = CITY_CLIMATES[climate] ? climate : 'hanoi';
      if (!canvas) return;
      this.arenaCtx = canvas.getContext('2d');
      this.resizeCanvas(canvas, this.arenaCtx);
      this.arenaParticles = [];
      this.projectiles = [];
      this.slashes = [];
      this.rings = [];
      this.clashState = null;
      this.impactFlash = null;
      this.timeScale = 1.0;
      this.hitstopUntil = 0;

      const cfg = CITY_CLIMATES[this.climate];
      this.weatherParticles = Array.from({ length: cfg.count }, () => this.makeWeather(true));
      this.arenaLastTs = nowMs();

      const tick = (ts) => {
        if (!this.arenaCanvas || !this.arenaCtx) return;
        const rawDt = Math.max(0.001, Math.min(0.05, (ts - this.arenaLastTs) / 1000));
        this.arenaLastTs = ts;
        this.frameCount += 1;

        const frozen = ts < this.hitstopUntil;
        const dt = frozen ? 0 : rawDt * this.timeScale;

        this.resizeCanvas(this.arenaCanvas, this.arenaCtx);
        this.renderArenaFrame(this.arenaCtx, this.arenaCanvas._cssW || 374, this.arenaCanvas._cssH || 176, dt, ts, frozen);
        this.arenaRaf = requestAnimationFrame(tick);
      };
      this.arenaRaf = requestAnimationFrame(tick);
    },

    detachArena() {
      if (this.arenaRaf) {
        cancelAnimationFrame(this.arenaRaf);
        this.arenaRaf = null;
      }
      if (this.activeOverlayCleanup) {
        const prev = this.activeOverlayCleanup;
        this.activeOverlayCleanup = null;
        prev(false);
      }
      this.clearPendingTimers();
      this.arenaCanvas = null;
      this.arenaCtx = null;
      this.projectiles = [];
      this.slashes = [];
      this.rings = [];
      this.arenaParticles = [];
      this.clashState = null;
      this.impactFlash = null;
      this.timeScale = 1.0;
      const arena = document.getElementById('arena-box');
      if (arena) arena.classList.remove('arena-impact-invert');
    },

    makeWeather(randomY) {
      const cfg = CITY_CLIMATES[this.climate] || CITY_CLIMATES.hanoi;
      const w = this.arenaCanvas ? (this.arenaCanvas._cssW || 374) : 374;
      const h = this.arenaCanvas ? (this.arenaCanvas._cssH || 176) : 176;
      const vy = cfg.speedY * (0.65 + Math.random() * 0.7);
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : (vy > 0 ? -8 : h + 8),
        vx: cfg.speedX * (0.4 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.25,
        vy,
        r: cfg.rMin + Math.random() * (cfg.rMax - cfg.rMin),
        c: cfg.colors[Math.floor(Math.random() * cfg.colors.length)],
        a: 0.45 + Math.random() * 0.4,
        glow: cfg.glow,
      };
    },

    evalTonePoint(pr, t) {
      const { x0, y0, x1, y1, toneId, fromPlayer } = pr;
      const dir = fromPlayer ? 1 : -1;
      const dx = x1 - x0;
      const dy = y1 - y0;
      let x = lerp(x0, x1, t);
      let y = lerp(y0, y1, t);

      if (toneId === 'ngang') {
        // Horizontal laser dart straight across
        const e = Math.pow(t, 0.78);
        x = lerp(x0, x1, e);
        y = lerp(y0, y1, e);
      } else if (toneId === 'huyen') {
        // Cascading high->low waterfall arc
        const e = t * t * 0.45 + t * 0.55;
        x = lerp(x0, x1, t);
        y = y0 - 26 + (dy + 34) * e;
      } else if (toneId === 'sac') {
        // Rising crimson fang accelerating upward
        const e = Math.pow(t, 1.35);
        x = lerp(x0, x1, t);
        y = y0 + 22 * (1 - t) + dy * e - Math.sin(t * Math.PI * 0.7) * 28;
      } else if (toneId === 'hoi') {
        // Dipping lotus boomerang hook
        const u = 1 - t;
        const cx1 = x0 + dx * 0.32;
        const cy1 = Math.max(y0, y1) + 46;
        const cx2 = x0 + dx * 0.68;
        const cy2 = Math.min(y0, y1) + 18;
        x = u * u * u * x0 + 3 * u * u * t * cx1 + 3 * u * t * t * cx2 + t * t * t * x1;
        y = u * u * u * y0 + 3 * u * u * t * cy1 + 3 * u * t * t * cy2 + t * t * t * y1;
      } else if (toneId === 'nga') {
        // Broken lightning bolt with glottal stall mid-flight
        const z = t < 0.42 ? t / 0.42 * 0.44 : (t < 0.56 ? 0.44 : 0.44 + (t - 0.56) / 0.44 * 0.56);
        const zig = Math.sin(z * 26) * (t > 0.1 && t < 0.9 ? 11 : 0);
        x = lerp(x0, x1, z) + zig * 0.35 * dir;
        y = lerp(y0, y1, z) - Math.abs(zig) * 0.7 + (t >= 0.56 ? -14 : 6) * (1 - t);
      } else if (toneId === 'nang') {
        // Heavy seismic stamp dropping sharply from above
        if (t < 0.5) {
          const p = t / 0.5;
          x = lerp(x0, x1, p);
          y = lerp(y0, Math.max(12, y1 - 54), p);
        } else {
          const p = (t - 0.5) / 0.5;
          x = x1;
          y = lerp(Math.max(12, y1 - 54), y1 + 4, Math.pow(p, 2.1));
        }
      } else {
        const u = 1 - t;
        const cx = (x0 + x1) * 0.5;
        const cy = fromPlayer ? Math.min(y0, y1) - 34 : Math.max(y0, y1) + 34;
        x = u * u * x0 + 2 * u * t * cx + t * t * x1;
        y = u * u * y0 + 2 * u * t * cy + t * t * y1;
      }
      return { x, y };
    },

    renderArenaFrame(ctx, w, h, dt, ts, frozen) {
      ctx.clearRect(0, 0, w, h);

      // 1. Weather ambient particles (using glowCache, zero shadowBlur)
      for (let i = 0; i < this.weatherParticles.length; i++) {
        const p = this.weatherParticles[i];
        p.x += p.vx * (dt * 60);
        p.y += p.vy * (dt * 60);
        if (p.y < -14 || p.y > h + 14 || p.x < -16 || p.x > w + 16) {
          this.weatherParticles[i] = this.makeWeather(false);
          continue;
        }
        ctx.globalAlpha = p.a;
        if (p.glow) {
          const gs = this.getGlow(p.c);
          if (gs) {
            const sz = p.r * 3.4;
            ctx.drawImage(gs, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
            continue;
          }
        }
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 2. Real-time Beam Struggle (Clash)
      if (this.clashState && this.clashState.active) {
        this.renderBeamClash(ctx, w, h, dt, ts);
      }

      // 3. Tone-choreographed projectiles with ribbon trails
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        if (!frozen) pr.elapsed += dt * 1000;
        const t = Math.min(1, pr.elapsed / pr.dur);
        const pt = this.evalTonePoint(pr, t);

        if (!frozen) {
          pr.trail.push({ x: pt.x, y: pt.y });
          if (pr.trail.length > 10) pr.trail.shift();

          // Glottal stall spark for nga
          if (pr.toneId === 'nga' && t > 0.42 && t < 0.56 && !pr.glottalSparked) {
            pr.glottalSparked = true;
            this.pushArenaParticle({ x: pt.x, y: pt.y, vx: (Math.random() - 0.5) * 2.4, vy: -2.2, g: 0.1, r: 5, life: 1, decay: 0.09, c: '#ff4da0', glowKey: 'nga' });
          }

          if (Math.random() < (pr.foil ? 0.9 : 0.65)) {
            this.pushArenaParticle({
              x: pt.x + (Math.random() - 0.5) * 6,
              y: pt.y + (Math.random() - 0.5) * 6,
              vx: (Math.random() - 0.5) * 1.6,
              vy: (Math.random() - 0.5) * 1.6,
              g: pr.toneId === 'huyen' ? 0.08 : 0,
              r: pr.foil ? 4.2 : 3.0,
              life: 1,
              decay: 0.075,
              c: pr.foil && Math.random() < 0.45 ? '#ffd24c' : pr.pal.main,
              glowKey: pr.foil && Math.random() < 0.4 ? 'gold' : pr.toneId,
            });
          }
        }

        // Draw energy ribbon trail
        if (pr.trail.length > 1) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = pr.foil ? '#ffd24c' : pr.pal.main;
          ctx.lineWidth = pr.toneId === 'ngang' ? 6.5 : 8.5;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.moveTo(pr.trail[0].x, pr.trail[0].y);
          for (let j = 1; j < pr.trail.length; j++) {
            ctx.lineTo(pr.trail[j].x, pr.trail[j].y);
          }
          ctx.stroke();

          ctx.strokeStyle = pr.pal.core;
          ctx.lineWidth = 3.2;
          ctx.globalAlpha = 0.95;
          ctx.stroke();
          ctx.restore();
        }

        // Draw glowing head
        const gs = this.getGlow(pr.foil ? 'gold' : pr.toneId);
        if (gs) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const sz = pr.toneId === 'nang' ? 38 : 32;
          ctx.drawImage(gs, pt.x - sz * 0.5, pt.y - sz * 0.5, sz, sz);
          ctx.restore();
        }

        // Distinct weapon shape on head
        ctx.fillStyle = '#fffef7';
        ctx.beginPath();
        if (pr.toneId === 'nang') {
          ctx.fillRect(pt.x - 8, pt.y - 6, 16, 12);
        } else {
          ctx.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }

        if (t >= 1) {
          this.projectiles.splice(i, 1);
          this.rings.push({ x: pt.x, y: pt.y, r: 8, maxR: pr.toneId === 'nang' ? 62 : 44, life: 1, color: pr.pal.main, flat: pr.toneId === 'nang' });
          if (pr.onImpact) pr.onImpact();
        }
      }

      // 4. Expanding shockwave rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const rg = this.rings[i];
        if (!frozen) rg.life -= dt * 3.8;
        if (rg.life <= 0) { this.rings.splice(i, 1); continue; }
        const rr = lerp(rg.maxR, rg.r, rg.life);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = rg.life * 0.9;
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 4.5 * rg.life;
        ctx.beginPath();
        if (rg.flat) ctx.ellipse(rg.x, rg.y + 6, rr * 1.15, rr * 0.38, 0, 0, Math.PI * 2);
        else ctx.arc(rg.x, rg.y, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 5. Calligraphic anime slashes
      for (let i = this.slashes.length - 1; i >= 0; i--) {
        const sl = this.slashes[i];
        if (!frozen) sl.life -= dt * 4.4;
        if (sl.life <= 0) { this.slashes.splice(i, 1); continue; }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = sl.life;
        ctx.strokeStyle = sl.color;
        ctx.lineWidth = sl.w * sl.life;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sl.x1, sl.y1);
        ctx.quadraticCurveTo(sl.cx, sl.cy, sl.x2, sl.y2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.5, sl.w * sl.life * 0.35);
        ctx.stroke();
        ctx.restore();
      }

      // 6. Combat burst particles (additive glowCache)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = this.arenaParticles.length - 1; i >= 0; i--) {
        const p = this.arenaParticles[i];
        if (!frozen) {
          p.x += p.vx * (dt * 60);
          p.y += p.vy * (dt * 60);
          p.vy += (p.g || 0) * (dt * 60);
          p.life -= p.decay * (dt * 60);
        }
        if (p.life <= 0) { this.arenaParticles.splice(i, 1); continue; }
        ctx.globalAlpha = p.life;
        const gs = this.getGlow(p.glowKey || p.c);
        if (gs) {
          const sz = Math.max(4, p.r * 3.8 * p.life);
          ctx.drawImage(gs, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
        } else {
          ctx.fillStyle = p.c;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(0.8, p.r * p.life), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      ctx.globalAlpha = 1;

      // 7. Manga Impact Frame starburst + chromatic cross-slash
      if (this.impactFlash && !this.reducedMotion) {
        const age = ts - this.impactFlash.t0;
        if (age >= this.impactFlash.dur) {
          this.impactFlash = null;
        } else {
          const p = age / this.impactFlash.dur;
          const { ox, oy, kind } = this.impactFlash;
          const alpha = 1 - p;
          ctx.save();
          ctx.globalAlpha = alpha * (kind === 'break' || kind === 'ko' ? 0.92 : 0.72);
          // White manga starburst spikes
          const spikes = 12;
          const inner = 10 + p * 18;
          const outer = (kind === 'ko' ? 140 : 88) + p * 45;
          ctx.fillStyle = p < 0.35 ? '#060a08' : '#fffdf5';
          ctx.beginPath();
          for (let i = 0; i < spikes * 2; i++) {
            const ang = (Math.PI * i) / spikes + p * 0.25;
            const r = i % 2 === 0 ? outer : inner;
            const sx = ox + Math.cos(ang) * r;
            const sy = oy + Math.sin(ang) * r;
            if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
          }
          ctx.closePath();
          ctx.fill();

          // RGB chromatic cross-slash lines
          const len = kind === 'ko' ? 210 : 120;
          ctx.lineWidth = (kind === 'ko' ? 9 : 5) * (1 - p * 0.5);
          ctx.lineCap = 'round';
          ctx.strokeStyle = '#00f5d4';
          ctx.beginPath(); ctx.moveTo(ox - len - 3, oy + len * 0.45); ctx.lineTo(ox + len - 3, oy - len * 0.45); ctx.stroke();
          ctx.strokeStyle = '#ff2a5f';
          ctx.beginPath(); ctx.moveTo(ox - len + 3, oy + len * 0.45); ctx.lineTo(ox + len + 3, oy - len * 0.45); ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(2, (kind === 'ko' ? 5 : 3) * (1 - p * 0.6));
          ctx.beginPath(); ctx.moveTo(ox - len, oy + len * 0.45); ctx.lineTo(ox + len, oy - len * 0.45); ctx.stroke();
          ctx.restore();
        }
      }
    },

    renderBeamClash(ctx, w, h, dt, ts) {
      const cs = this.clashState;
      cs.ratio = lerp(cs.ratio, cs.targetRatio, Math.min(1, dt * 8.5));
      const xP = w * 0.14;
      const yP = h * 0.72;
      const xE = w * 0.86;
      const yE = h * 0.28;
      const cx = lerp(xP, xE, cs.ratio);
      const cy = lerp(yP, yE, cs.ratio);
      const wob = Math.sin(ts * 0.045) * 4 + (Math.random() - 0.5) * 2.5;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Player jade beam
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#00f5d4';
      ctx.lineWidth = 22 + wob;
      ctx.globalAlpha = 0.45;
      ctx.beginPath(); ctx.moveTo(xP, yP); ctx.lineTo(cx, cy); ctx.stroke();
      ctx.strokeStyle = '#fffde6';
      ctx.lineWidth = 9;
      ctx.globalAlpha = 0.95;
      ctx.stroke();

      // Enemy crimson beam
      ctx.strokeStyle = '#ff3b30';
      ctx.lineWidth = 24 - wob * 0.6;
      ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.moveTo(xE, yE); ctx.lineTo(cx, cy); ctx.stroke();
      ctx.strokeStyle = '#ffe5c4';
      ctx.lineWidth = 9.5;
      ctx.globalAlpha = 0.95;
      ctx.stroke();

      // Plasma collision core
      const gsP = this.getGlow('cyan');
      const gsE = this.getGlow('crimson');
      const coreSz = 64 + Math.sin(ts * 0.05) * 12;
      if (gsP) ctx.drawImage(gsP, cx - coreSz * 0.5 - 4, cy - coreSz * 0.5, coreSz, coreSz);
      if (gsE) ctx.drawImage(gsE, cx - coreSz * 0.5 + 4, cy - coreSz * 0.5, coreSz, coreSz);

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, 11 + Math.sin(ts * 0.08) * 3, 0, Math.PI * 2);
      ctx.fill();

      // Electric clash sparks
      if (Math.random() < 0.85) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.6 + Math.random() * 4.2;
        this.pushArenaParticle({
          x: cx, y: cy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, g: 0.08,
          r: 3.4, life: 1, decay: 0.085,
          c: Math.random() < 0.5 ? '#00f5d4' : '#ffcf4d',
          glowKey: Math.random() < 0.5 ? 'cyan' : 'gold',
        });
      }
      ctx.restore();
    },

    startClash(initialRatio = 0.52) {
      this.clashState = { active: true, ratio: initialRatio, targetRatio: initialRatio };
    },

    setClashRatio(r) {
      if (this.clashState) {
        this.clashState.targetRatio = Math.max(0.08, Math.min(0.96, r));
      }
    },

    resolveClash(playerWon) {
      if (!this.clashState) return;
      this.clashState.targetRatio = playerWon ? 0.94 : 0.1;
      this.hitstop(playerWon ? 105 : 80, playerWon ? 'parry' : 'enemy', playerWon ? 0.82 : 0.18, playerWon ? 0.3 : 0.72);
      if (playerWon) {
        this.speedlines({ cx: 0.78, cy: 0.18, color: '#a8fff0', accent: '#00f5d4', count: 40, dur: 380 });
      }
      const tid = setTimeout(() => {
        if (this.clashState) this.clashState = null;
      }, 280);
      this.pendingTimers.push(tid);
    },

    stopClash() {
      this.clashState = null;
    },

    launchToneAttack(tones, fromPlayer, opts = {}) {
      const { onImpact = null, dur = 260, foil = false, cascade = false, onStep = null } = opts;
      const list = (Array.isArray(tones) && tones.length ? tones : ['ngang']).slice(0, 4);
      if (!this.arenaCanvas) {
        if (onImpact) onImpact();
        return;
      }
      const w = this.arenaCanvas._cssW || 374;
      const h = this.arenaCanvas._cssH || 176;
      const x0 = fromPlayer ? w * 0.16 : w * 0.84;
      const y0 = fromPlayer ? h * 0.72 : h * 0.28;
      const x1 = fromPlayer ? w * 0.82 : w * 0.18;
      const y1 = fromPlayer ? h * 0.3 : h * 0.7;

      const stepGap = cascade ? 95 : 55;
      list.forEach((toneId, idx) => {
        const delay = idx * stepGap;
        const tid = setTimeout(() => {
          if (!this.arenaCanvas) {
            if (idx === list.length - 1 && onImpact) onImpact();
            return;
          }
          if (onStep) onStep(toneId, idx);
          const pal = TONE_PALETTE[toneId] || TONE_PALETTE.ngang;
          this.projectiles.push({
            x0, y0, x1, y1,
            toneId, pal, fromPlayer, foil,
            dur: dur + (toneId === 'nga' ? 75 : 0),
            elapsed: 0,
            trail: [],
            glottalSparked: false,
            onImpact: idx === list.length - 1 ? () => {
              this.hitstop(cascade ? 92 : 68, cascade ? 'parry' : 'hit', fromPlayer ? 0.82 : 0.18, fromPlayer ? 0.3 : 0.7);
              if (onImpact) onImpact();
            } : null,
          });
        }, delay);
        this.pendingTimers.push(tid);
      });
    },

    launchProjectile(fromPlayer, color, onImpact, dur = 240) {
      const toneGuess = color === '#ff2a1a' || color === '#ff5c42' ? 'sac' : color === '#ffd24c' ? 'hoi' : 'ngang';
      this.launchToneAttack([toneGuess], fromPlayer, { onImpact, dur, foil: color === '#ffd24c' });
    },

    burstArena(fromEnemy, colors, count = 20) {
      if (!this.arenaCanvas) return;
      const w = this.arenaCanvas._cssW || 374;
      const h = this.arenaCanvas._cssH || 176;
      const ox = fromEnemy ? w * 0.8 : w * 0.2;
      const oy = fromEnemy ? h * 0.32 : h * 0.68;
      const cList = colors && colors.length ? colors : ['#ffd24c', '#38e6b4'];
      const actual = Math.min(28, count);
      for (let i = 0; i < actual; i++) {
        const ang = (Math.PI * 2 * i) / actual + (Math.random() - 0.5) * 0.4;
        const spd = 2.4 + Math.random() * 5.2;
        this.pushArenaParticle({
          x: ox, y: oy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, g: 0.11,
          r: 3.0 + Math.random() * 3.8, life: 1, decay: 0.032 + Math.random() * 0.02,
          c: cList[i % cList.length],
          glowKey: cList[i % cList.length],
        });
      }
      this.slashes.push({
        x1: ox - 44, y1: oy + 28, x2: ox + 44, y2: oy - 28,
        cx: ox + (Math.random() - 0.5) * 26, cy: oy - 16,
        w: 10, life: 1, color: cList[0],
      });
      this.slashes.push({
        x1: ox + 32, y1: oy + 26, x2: ox - 32, y2: oy - 26,
        cx: ox, cy: oy + 8,
        w: 6, life: 0.85, color: cList[1] || '#ffffff',
      });
    },

    showAnimeCutin(opts = {}) {
      const { kind = 'vs', portrait = '', viText = 'CHIẾN!', subText = '', accent = '#ffd24c', dur = 680 } = opts;
      const root = document.getElementById('cutin-root');
      if (!root) return;
      if (this.activeOverlayCleanup) {
        const prev = this.activeOverlayCleanup;
        this.activeOverlayCleanup = null;
        prev(true);
      }
      root.innerHTML = `<div class="p5-cutin ${kind}" id="cutin-skip" style="--cutin-accent:${accent}">
        <div class="p5-band">
          <div class="p5-halftone"></div>
          ${portrait ? `<img class="p5-portrait" src="${portrait}" alt="" />` : ''}
          <div class="p5-text">
            <div class="p5-vi">${String(viText).replace(/</g, '&lt;')}</div>
            ${subText ? `<div class="p5-sub">${String(subText).replace(/</g, '&lt;')}</div>` : ''}
          </div>
        </div>
      </div>`;
      root.classList.remove('hidden');
      this.speedlines({ cx: 0.5, cy: 0.45, color: '#ffffff', accent, count: 36, dur: Math.min(dur, 480) });
      const hide = () => {
        root.classList.add('hidden');
        root.innerHTML = '';
      };
      const skip = document.getElementById('cutin-skip');
      if (skip) skip.onclick = hide;
      if (this.cutinTimer) clearTimeout(this.cutinTimer);
      this.cutinTimer = setTimeout(hide, dur);
    },

    playVsIntro(opts = {}) {
      const { gym, hero, tokens = [], speechMode = 'bilingual', onReplayAudio = null, onDone = null } = opts;
      const root = document.getElementById('cutin-root');
      if (!root || !gym || !hero) {
        if (onDone) onDone();
        return;
      }
      if (this.activeOverlayCleanup) {
        const prev = this.activeOverlayCleanup;
        this.activeOverlayCleanup = null;
        prev(true);
      }
      this.clearPendingTimers();
      if (this.cutinTimer) { clearTimeout(this.cutinTimer); this.cutinTimer = null; }

      const escHtml = (t) => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const isMuted = speechMode === 'none';
      const words = Array.isArray(tokens) ? tokens : [];

      root.innerHTML = `<div class="vs-cinema" id="vs-cinema-root">
        <div class="vs-panel-enemy">
          <div class="vs-enemy-meta">
            <div class="vs-name">${escHtml(gym.name)}</div>
            <div class="vs-city">${escHtml(gym.title || '')} · ${escHtml(gym.city || '')}</div>
          </div>
          <img class="vs-portrait-enemy" id="vs-prof-img" src="${escHtml(gym.portrait)}" alt="${escHtml(gym.name)}" />
          <div class="vs-bubble-wrap">
            ${isMuted
              ? '<div class="vs-manga-bubble muted"><span class="talk-dots"><i></i><i></i><i></i></span></div>'
              : `<div class="vs-manga-bubble" id="vs-manga-bubble">
                  ${words.map((w) => `<span class="vmb-word"><span class="vmb-vi">${escHtml(w.vi)}</span>${w.es ? `<span class="vmb-es">${escHtml(w.es)}</span>` : ''}</span>`).join('')}
                </div>`}
          </div>
        </div>

        <div class="vs-center-emblem"><span>VS</span></div>

        <div class="vs-panel-hero">
          <img class="vs-portrait-hero" src="${escHtml(hero.portrait)}" alt="${escHtml(hero.name)}" />
          <div class="vs-hero-meta">
            <div class="vs-name">${escHtml(hero.name)}</div>
            <div class="vs-city">${escHtml(hero.title || '')}</div>
            <div class="vs-cta-row">
              <button type="button" class="btn btn-soft btn-sm" id="btn-vs-replay">🔊 Repetir</button>
              <button type="button" class="btn btn-gold btn-sm" id="btn-vs-go">⚔ ¡A PELEAR!</button>
            </div>
          </div>
        </div>
      </div>`;
      root.classList.remove('hidden');
      this.speedlines({ cx: 0.5, cy: 0.48, color: '#fff7d6', accent: '#ffd24c', count: 40, dur: 900 });

      const wordEls = root.querySelectorAll('.vmb-word');
      const profImg = document.getElementById('vs-prof-img');
      if (!isMuted && wordEls.length) {
        if (profImg) profImg.classList.add('is-talking');
        wordEls.forEach((el, idx) => {
          const tid = setTimeout(() => {
            if (!el.isConnected) return;
            el.classList.add('shown');
            if (idx === wordEls.length - 1 && profImg) profImg.classList.remove('is-talking');
          }, idx === 0 ? 120 : idx * 280 + 120);
          this.pendingTimers.push(tid);
        });
      }

      let finished = false;
      const done = (keepDom = false) => {
        if (finished) return;
        finished = true;
        if (this.activeOverlayCleanup === done) this.activeOverlayCleanup = null;
        if (this.cutinTimer) { clearTimeout(this.cutinTimer); this.cutinTimer = null; }
        this.clearPendingTimers();
        if (!keepDom) {
          root.classList.add('hidden');
          root.innerHTML = '';
        }
        if (onDone) onDone();
      };
      this.activeOverlayCleanup = done;

      const goBtn = document.getElementById('btn-vs-go');
      if (goBtn) goBtn.onclick = () => done(false);
      const repBtn = document.getElementById('btn-vs-replay');
      if (repBtn) {
        repBtn.onclick = (e) => {
          e.stopPropagation();
          if (onReplayAudio) onReplayAudio();
          // Extend auto-close slightly when replaying voice
          if (this.cutinTimer) clearTimeout(this.cutinTimer);
          this.cutinTimer = setTimeout(() => done(false), 3400);
        };
      }

      const totalWait = isMuted ? 1600 : Math.max(2100, words.length * 280 + 1400);
      this.cutinTimer = setTimeout(() => done(false), totalWait);
    },

    playAttackCinema(opts = {}) {
      const {
        hero, gym, cards = [], viText = '', esText = '', literalText = '', phonText = '',
        dmgText = '', badgeText = '', toneWeapon = '', toneColor = '#38e6b4',
        recipeTierId = 'copper', enemyReplyTokens = [], speechMode = 'bilingual',
        showCardMeanings = false, revealConfirm = false,
        isCrit = false, onImpact = null, onDone = null,
      } = opts;
      const root = document.getElementById('cutin-root');
      if (!root || !hero || !gym) {
        if (onImpact) onImpact();
        if (onDone) onDone();
        return;
      }
      if (this.activeOverlayCleanup) {
        const prev = this.activeOverlayCleanup;
        this.activeOverlayCleanup = null;
        prev(true);
      }
      if (this.cutinTimer) { clearTimeout(this.cutinTimer); this.cutinTimer = null; }

      const escHtml = (t) => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const isMuted = speechMode === 'none';
      const replyTxt = isMuted ? '' : (enemyReplyTokens || []).map((x) => x.vi).join(' ');
      const replyEs = isMuted ? '' : (enemyReplyTokens || []).map((x) => x.es).filter(Boolean).join(' ');

      root.innerHTML = `<div class="atk-cinema ${isCrit ? 'is-crit' : ''} ${revealConfirm ? 'is-confirm-reveal' : ''}" id="atk-cinema-root" style="--atk-color:${toneColor}">
        <div class="ac-versus-stage">
          <div class="ac-side ac-hero-side">
            <img class="ac-portrait ac-hero-img" src="${escHtml(hero.portrait)}" alt="${escHtml(hero.name)}" />
            <div class="ac-hero-bubble">
              ${badgeText ? `<div class="ac-badge">${escHtml(badgeText)}</div>` : ''}
              <div class="ac-vi">${escHtml(viText)}</div>
              ${esText ? `<div class="ac-es">${escHtml(esText)}</div>` : ''}
              ${literalText ? `<div class="ac-lit">Lit.: ${escHtml(literalText)}</div>` : ''}
              ${phonText ? `<div class="ac-phon">🗣 ${escHtml(phonText)}</div>` : ''}
              ${toneWeapon ? `<div class="ac-weapon">${escHtml(toneWeapon)}</div>` : ''}
            </div>
          </div>

          <div class="ac-center-impact">
            <div class="ac-clash-beam"></div>
            <div class="ac-dmg-burst" id="ac-dmg-burst">${escHtml(dmgText)}</div>
          </div>

          <div class="ac-side ac-enemy-side">
            <img class="ac-portrait ac-enemy-img" id="ac-enemy-img" src="${escHtml(gym.portrait)}" alt="${escHtml(gym.name)}" />
            ${isMuted
              ? '<div class="ac-enemy-bubble muted"><span class="talk-dots"><i></i><i></i><i></i></span></div>'
              : (replyTxt ? `<div class="ac-enemy-bubble"><strong>${escHtml(replyTxt)}</strong>${replyEs ? `<span>${escHtml(replyEs)}</span>` : ''}</div>` : '')}
          </div>
        </div>

        <div class="ac-cards-dock">
          ${cards.slice(0, 4).map((c, idx) => `
            <div class="ac-card-unit tier-frame-${escHtml(recipeTierId || 'copper')}" style="--slam-i:${idx}">
              <img src="assets/images/cards/${escHtml(c.id)}.webp" alt="${escHtml(c.vi)}" />
              <div class="ac-card-vi">${escHtml(c.vi)}</div>
              ${showCardMeanings && c.spoken ? `<div class="ac-card-es">${escHtml(c.spoken.split('/')[0].trim())}</div>` : ''}
            </div>
          `).join('')}
        </div>
        <div class="ac-skip-hint">Toca para continuar</div>
      </div>`;
      root.classList.remove('hidden');
      this.speedlines({ cx: 0.56, cy: 0.36, color: '#fff8d6', accent: toneColor, count: isCrit ? 44 : 34, dur: 640 });

      let impacted = false;
      const fireImpact = () => {
        if (impacted) return;
        impacted = true;
        if (!this.reducedMotion) {
          const cinema = document.getElementById('atk-cinema-root');
          if (cinema) {
            cinema.classList.add('impact-flash');
            setTimeout(() => cinema.classList.remove('impact-flash'), 80);
          }
        }
        const dmgEl = document.getElementById('ac-dmg-burst');
        if (dmgEl) dmgEl.classList.add('boom');
        const eImg = document.getElementById('ac-enemy-img');
        if (eImg) eImg.classList.add('hit-recoil');
        if (onImpact) onImpact();
      };

      const impactTimer = setTimeout(fireImpact, 360);
      this.pendingTimers.push(impactTimer);

      let closed = false;
      const finish = (keepDom = false) => {
        if (closed) return;
        closed = true;
        if (this.activeOverlayCleanup === finish) this.activeOverlayCleanup = null;
        fireImpact();
        if (this.cutinTimer) { clearTimeout(this.cutinTimer); this.cutinTimer = null; }
        clearTimeout(impactTimer);
        if (!keepDom) {
          root.classList.add('hidden');
          root.innerHTML = '';
        }
        if (onDone) onDone();
      };
      this.activeOverlayCleanup = finish;

      const rEl = document.getElementById('atk-cinema-root');
      if (rEl) rEl.onclick = () => finish(false);
      const durMs = revealConfirm ? (cards.length >= 2 ? 1780 : 1380) : (cards.length >= 2 ? 1380 : 1020);
      this.cutinTimer = setTimeout(() => finish(false), durMs);
    },

    playKoSequence(gym, phraseVi, onDone) {
      if (this.activeOverlayCleanup) {
        const prev = this.activeOverlayCleanup;
        this.activeOverlayCleanup = null;
        prev(true);
      }
      const root = document.getElementById('cutin-root');
      this.hitstop(150, 'ko', 0.82, 0.3);
      this.speedlines({ cx: 0.78, cy: 0.25, color: '#fff8d6', accent: '#ffd24c', count: 44, dur: 900 });
      this.timeScale = 0.24;

      const eSpr = document.getElementById('enemy-sprite');
      if (eSpr) {
        this.animateEl(eSpr, [
          { transform: 'translate3d(0,0,0) scale(1)', filter: 'brightness(2.8) contrast(2)' },
          { transform: 'translate3d(26px,-18px,0) rotate(9deg) scale(0.92)', filter: 'brightness(1.8) saturate(0.2)' },
          { transform: 'translate3d(38px,-22px,0) rotate(12deg) scale(0.86)', filter: 'brightness(1.1) grayscale(0.75)' },
        ], { duration: 760, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' });
      }

      if (root) {
        const cleanPhrase = String(phraseVi || 'CHIẾN THẮNG!').replace(/</g, '&lt;');
        root.innerHTML = `<div class="ko-overlay" id="ko-skip">
          <div class="ko-phrase">${cleanPhrase}</div>
          <div class="ko-stamp">¡K.O.!<span>CHIẾN THẮNG</span></div>
        </div>`;
        root.classList.remove('hidden');
      }

      this.burstArena(true, ['#ffd24c', '#fff6d9', '#38e6b4', '#ff5a3c'], 28);
      this.confetti(64);

      let closed = false;
      const finish = (keepDom = false) => {
        if (closed) return;
        closed = true;
        if (this.activeOverlayCleanup === finish) this.activeOverlayCleanup = null;
        if (this.koTimer) { clearTimeout(this.koTimer); this.koTimer = null; }
        this.timeScale = 1.0;
        if (root && !keepDom) { root.classList.add('hidden'); root.innerHTML = ''; }
        if (onDone) onDone();
      };
      this.activeOverlayCleanup = finish;
      const skip = document.getElementById('ko-skip');
      if (skip) skip.onclick = () => finish(false);
      this.koTimer = setTimeout(() => finish(false), 1120);
    },

    startGlobalLoop() {
      if (this.globalRaf || typeof requestAnimationFrame !== 'function') return;
      if (!this.globalCanvas) this.initGlobal();
      if (!this.globalCanvas || !this.globalCtx) return;
      this.globalLastTs = nowMs();

      const tick = (ts) => {
        const dt = Math.max(0.001, Math.min(0.05, (ts - this.globalLastTs) / 1000));
        this.globalLastTs = ts;
        if (!this.globalParticles.length && !this.flyingCoins.length && !this.speedlineFX) {
          this.globalCtx.clearRect(0, 0, this.globalCanvas._cssW || 400, this.globalCanvas._cssH || 844);
          this.globalRaf = null;
          return;
        }
        this.resizeCanvas(this.globalCanvas, this.globalCtx);
        const ctx = this.globalCtx;
        const w = this.globalCanvas._cssW || 390;
        const h = this.globalCanvas._cssH || 844;
        ctx.clearRect(0, 0, w, h);

        // Radial Anime Speedlines ("on twos" 12fps jitter)
        if (this.speedlineFX) {
          const sl = this.speedlineFX;
          const age = ts - sl.t0;
          if (age >= sl.dur) {
            this.speedlineFX = null;
          } else {
            const p = age / sl.dur;
            const alpha = Math.sin(p * Math.PI) * 0.68;
            const seed = Math.floor(ts / 83); // ~12fps anime twos
            const fx = w * sl.cx;
            const fy = h * sl.cy;
            const maxR = Math.hypot(w, h) * 0.95;
            ctx.save();
            ctx.globalAlpha = alpha;
            for (let i = 0; i < sl.count; i++) {
              const pseudo = Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453;
              const rand = pseudo - Math.floor(pseudo);
              const ang = (Math.PI * 2 * i) / sl.count + (rand - 0.5) * 0.08;
              const inner = 72 + rand * 55;
              const spread = 0.009 + rand * 0.018;
              ctx.fillStyle = i % 3 === 0 ? sl.accent : sl.color;
              ctx.beginPath();
              ctx.moveTo(fx + Math.cos(ang) * inner, fy + Math.sin(ang) * inner);
              ctx.lineTo(fx + Math.cos(ang - spread) * maxR, fy + Math.sin(ang - spread) * maxR);
              ctx.lineTo(fx + Math.cos(ang + spread) * maxR, fy + Math.sin(ang + spread) * maxR);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();
          }
        }

        // Global confetti / bursts
        for (let i = this.globalParticles.length - 1; i >= 0; i--) {
          const p = this.globalParticles[i];
          p.x += p.vx * (dt * 60);
          p.y += p.vy * (dt * 60);
          p.vy += p.g * (dt * 60);
          p.rot += p.vr * (dt * 60);
          p.life -= p.decay * (dt * 60);
          if (p.life <= 0) { this.globalParticles.splice(i, 1); continue; }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = p.life;
          ctx.fillStyle = p.c;
          if (p.shape === 'rect') ctx.fillRect(-p.r, -p.r * 0.55, p.r * 2, p.r * 1.1);
          else { ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); }
          ctx.restore();
        }

        // Flying Đồng coins
        for (let i = this.flyingCoins.length - 1; i >= 0; i--) {
          const fc = this.flyingCoins[i];
          const t = Math.min(1, (ts - fc.t0) / fc.dur);
          if (t < 0) continue;
          const e = 1 - Math.pow(1 - t, 3);
          const x = fc.x0 + (fc.x1 - fc.x0) * e + Math.sin(t * Math.PI) * fc.arc;
          const y = fc.y0 + (fc.y1 - fc.y0) * e - Math.sin(t * Math.PI) * 34;
          ctx.save();
          ctx.fillStyle = '#ffd24c';
          ctx.strokeStyle = '#6b4302';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x, y, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#5b3800';
          ctx.font = 'bold 7px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('₫', x, y + 0.5);
          ctx.restore();
          if (t >= 1) this.flyingCoins.splice(i, 1);
        }

        this.globalRaf = requestAnimationFrame(tick);
      };
      this.globalRaf = requestAnimationFrame(tick);
    },

    confetti(count = 46) {
      if (!this.globalCanvas) this.initGlobal();
      if (!this.globalCanvas) return;
      const w = this.globalCanvas._cssW || 390;
      const colors = ['#ffcf4d', '#38e6b4', '#ff5a3c', '#fff6d9', '#00f5d4', '#ff4da0'];
      for (let i = 0; i < Math.min(64, count); i++) {
        this.pushGlobalParticle({
          x: w * (0.18 + Math.random() * 0.64),
          y: 120 + Math.random() * 140,
          vx: (Math.random() - 0.5) * 7.8,
          vy: -5.6 - Math.random() * 5.2,
          g: 0.22,
          r: 3 + Math.random() * 4,
          rot: Math.random() * 6,
          vr: (Math.random() - 0.5) * 0.25,
          life: 1,
          decay: 0.014 + Math.random() * 0.01,
          c: colors[i % colors.length],
          shape: i % 2 ? 'rect' : 'dot',
        });
      }
      this.startGlobalLoop();
    },

    burstGlobal(x, y, color = '#ffcf4d', count = 14) {
      if (!this.globalCanvas) this.initGlobal();
      if (!this.globalCanvas) return;
      for (let i = 0; i < Math.min(24, count); i++) {
        const ang = (Math.PI * 2 * i) / count;
        const spd = 2.2 + Math.random() * 4.2;
        this.pushGlobalParticle({
          x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, g: 0.14,
          r: 2.5 + Math.random() * 2.5, rot: 0, vr: 0,
          life: 1, decay: 0.04, c: color, shape: 'dot',
        });
      }
      this.startGlobalLoop();
    },

    flyCoinsFrom(el, count = 6) {
      if (!this.globalCanvas) this.initGlobal();
      const target = document.getElementById('res-dong');
      if (!this.globalCanvas || !el || !el.getBoundingClientRect) return;
      const r0 = el.getBoundingClientRect();
      const r1 = target && target.getBoundingClientRect ? target.getBoundingClientRect() : { left: 260, top: 20, width: 30, height: 18 };
      const x0 = r0.left + r0.width * 0.5;
      const y0 = r0.top + r0.height * 0.5;
      const x1 = r1.left + r1.width * 0.5 || 270;
      const y1 = r1.top + r1.height * 0.5 || 22;
      const tNow = nowMs();
      for (let i = 0; i < count; i++) {
        this.flyingCoins.push({ x0, y0, x1, y1, arc: (Math.random() - 0.5) * 60, t0: tNow + i * 52, dur: 500 });
      }
      this.startGlobalLoop();
    },
  };

  window.Sakuga = Sakuga;
})();

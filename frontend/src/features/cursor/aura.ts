import { AURA_CONFIG } from './aura.config';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  phase: number;
  isSparkle: boolean;
  color: string;
}

export interface CursorAuraController {
  setMenuOpen: (open: boolean) => void;
  destroy: () => void;
}

export function initCursorAura(): CursorAuraController {
  const noop: CursorAuraController = {
    setMenuOpen: () => { },
    destroy: () => { }
  };

  if (typeof window === 'undefined') return noop;

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!finePointer || reducedMotion) {
    return noop;
  }

  const canvas = document.createElement('canvas');
  canvas.className = 'cursor-aura-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: String(AURA_CONFIG.Z_INDEX)
  });
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) {
    canvas.remove();
    return noop;
  }

  let width = 0;
  let height = 0;
  let dpr = 1;

  function resize(): void {
    dpr = Math.min(window.devicePixelRatio || 1, AURA_CONFIG.MAX_DPR);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();

  // Pre-allocated reusable pool (zero allocations during animation)
  const pool: Particle[] = new Array(AURA_CONFIG.MAX_PARTICLES);
  for (let i = 0; i < AURA_CONFIG.MAX_PARTICLES; i++) {
    pool[i] = {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      age: 0,
      life: 1,
      size: 1.5,
      phase: 0,
      isSparkle: false,
      color: '#FFFFFF'
    };
  }
  let nextSlot = 0;
  let activeCount = 0;

  let isPortfolioReady = document.documentElement.dataset.state === 'PORTFOLIO';
  let isMenuOpen = false;
  let isTabHidden = document.hidden;
  let rafId: number | null = null;
  let lastTime = 0;

  let hasLastPointer = false;
  let lastPointerX = 0;
  let lastPointerY = 0;

  function clearParticles(): void {
    for (let i = 0; i < AURA_CONFIG.MAX_PARTICLES; i++) {
      pool[i].active = false;
    }
    activeCount = 0;
    ctx!.clearRect(0, 0, width, height);
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function spawnParticle(px: number, py: number, moveDx: number, moveDy: number): void {
    const p = pool[nextSlot];
    nextSlot = (nextSlot + 1) % AURA_CONFIG.MAX_PARTICLES;

    if (!p.active) {
      activeCount++;
    }

    const angle = Math.random() * Math.PI * 2;
    const radius =
      AURA_CONFIG.SPAWN_RADIUS_MIN +
      Math.random() * (AURA_CONFIG.SPAWN_RADIUS_MAX - AURA_CONFIG.SPAWN_RADIUS_MIN);

    const outSpeed =
      AURA_CONFIG.DRIFT_SPEED_MIN +
      Math.random() * (AURA_CONFIG.DRIFT_SPEED_MAX - AURA_CONFIG.DRIFT_SPEED_MIN);

    p.active = true;
    p.x = px + Math.cos(angle) * radius;
    p.y = py + Math.sin(angle) * radius;
    p.vx = Math.cos(angle) * outSpeed - moveDx * AURA_CONFIG.TRAIL_FACTOR * 12;
    p.vy = Math.sin(angle) * outSpeed - moveDy * AURA_CONFIG.TRAIL_FACTOR * 12;
    p.age = 0;
    p.life =
      AURA_CONFIG.LIFETIME_MIN +
      Math.random() * (AURA_CONFIG.LIFETIME_MAX - AURA_CONFIG.LIFETIME_MIN);
    p.size =
      AURA_CONFIG.SIZE_MIN + Math.random() * (AURA_CONFIG.SIZE_MAX - AURA_CONFIG.SIZE_MIN);
    p.phase = Math.random() * Math.PI * 2;
    p.isSparkle = Math.random() < AURA_CONFIG.SPARKLE_SHARE;
    p.color = AURA_CONFIG.COLORS[Math.floor(Math.random() * AURA_CONFIG.COLORS.length)];
  }

  function drawFourPointSparkle(x: number, y: number, r: number): void {
    const inner = r * 0.26;
    ctx!.beginPath();
    ctx!.moveTo(x, y - r);
    ctx!.lineTo(x + inner, y - inner);
    ctx!.lineTo(x + r, y);
    ctx!.lineTo(x + inner, y + inner);
    ctx!.lineTo(x, y + r);
    ctx!.lineTo(x - inner, y + inner);
    ctx!.lineTo(x - r, y);
    ctx!.lineTo(x - inner, y - inner);
    ctx!.closePath();
    ctx!.fill();
  }

  function tick(now: number): void {
    rafId = null;
    if (!isPortfolioReady || isMenuOpen || isTabHidden || activeCount === 0) {
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    ctx!.clearRect(0, 0, width, height);
    ctx!.globalCompositeOperation = 'lighter';

    const damp = Math.pow(AURA_CONFIG.DAMPING, dt * 60);
    const swirlAngle = AURA_CONFIG.SWIRL_STRENGTH * dt;
    const cosS = Math.cos(swirlAngle);
    const sinS = Math.sin(swirlAngle);

    for (let i = 0; i < AURA_CONFIG.MAX_PARTICLES; i++) {
      const p = pool[i];
      if (!p.active) continue;

      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        activeCount--;
        continue;
      }

      // Light swirl + damping
      const nvx = p.vx * cosS - p.vy * sinS;
      const nvy = p.vx * sinS + p.vy * cosS;
      p.vx = nvx * damp;
      p.vy = nvy * damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const t = p.age / p.life;
      const fade = 1 - t;
      const twinkle = 0.72 + 0.28 * Math.sin(p.age * 14 + p.phase);
      const alpha = fade * fade * twinkle;
      const radius = p.size * (0.35 + 0.65 * fade);

      if (alpha <= 0.01 || radius <= 0.1) continue;

      ctx!.globalAlpha = alpha;
      ctx!.fillStyle = p.color;

      if (p.isSparkle) {
        drawFourPointSparkle(p.x, p.y, radius * 1.45);
      } else {
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx!.fill();
      }
    }

    ctx!.globalAlpha = 1;
    ctx!.globalCompositeOperation = 'source-over';

    if (activeCount > 0) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function ensureRunning(): void {
    if (rafId === null && activeCount > 0 && isPortfolioReady && !isMenuOpen && !isTabHidden) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  function onPointerMove(e: PointerEvent): void {
    if (!isPortfolioReady || isMenuOpen || isTabHidden) return;

    if (
      document.documentElement.classList.contains('service-video-hover') ||
      document.documentElement.classList.contains('service-modal-open')
    ) {
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      hasLastPointer = true;
      if (activeCount > 0) clearParticles();
      return;
    }

    if (!hasLastPointer) {
      hasLastPointer = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      return;
    }

    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;

    const speed = Math.hypot(dx, dy);
    if (speed < AURA_CONFIG.SPEED_THRESHOLD) return;

    const speedNorm = Math.min(1, speed / AURA_CONFIG.SPEED_FOR_MAX_SPAWN);
    const count = Math.round(
      AURA_CONFIG.SPAWN_PER_FRAME_MIN +
      speedNorm * (AURA_CONFIG.SPAWN_PER_FRAME_MAX - AURA_CONFIG.SPAWN_PER_FRAME_MIN)
    );

    const dirX = dx / speed;
    const dirY = dy / speed;

    for (let i = 0; i < count; i++) {
      spawnParticle(e.clientX, e.clientY, dirX, dirY);
    }

    ensureRunning();
  }

  function onVisibilityChange(): void {
    isTabHidden = document.hidden;
    if (isTabHidden) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else {
      ensureRunning();
    }
  }

  let stateObserver: MutationObserver | null = null;
  if (!isPortfolioReady) {
    stateObserver = new MutationObserver(() => {
      if (document.documentElement.dataset.state === 'PORTFOLIO') {
        isPortfolioReady = true;
        stateObserver?.disconnect();
        stateObserver = null;
      }
    });
    stateObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-state']
    });
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    setMenuOpen: (open: boolean) => {
      isMenuOpen = open;
      if (open) {
        clearParticles();
      } else {
        hasLastPointer = false;
      }
    },
    destroy: () => {
      clearParticles();
      stateObserver?.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.remove();
    }
  };
}

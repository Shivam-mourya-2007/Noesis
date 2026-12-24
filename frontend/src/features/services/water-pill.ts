import gsap from 'gsap';

const WAVE_CONFIG = {
  AMPLITUDE_PX: 9,
  BACK_OFFSET_Y_PX: -4,
  FRONT_PERIOD_SEC: 0.9,
  BACK_PERIOD_SEC: 1.15,
  FILL_DURATION_SEC: 1.2,
  DRAIN_DURATION_SEC: 0.8,
  SAMPLES: 44
} as const;

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function invEaseInOutQuad(p: number): number {
  const clamped = Math.max(0, Math.min(1, p));
  if (clamped < 0.5) {
    return Math.sqrt(clamped / 2);
  }
  return 1 - Math.sqrt((1 - clamped) / 2);
}

function buildWavePolygon(
  width: number,
  height: number,
  level: number,
  amplitude: number,
  phase: number
): string {
  const n = WAVE_CONFIG.SAMPLES;
  const pts: string[] = [];
  const twoPi = Math.PI * 2;

  for (let i = 0; i <= n; i++) {
    const frac = i / n;
    const x = frac * width;
    const y = level + amplitude * Math.sin(twoPi * frac - phase);
    pts.push(`${x.toFixed(1)}px ${y.toFixed(1)}px`);
  }

  pts.push(`${width.toFixed(1)}px ${height.toFixed(1)}px`);
  pts.push(`0px ${height.toFixed(1)}px`);
  return `polygon(${pts.join(',')})`;
}

export function buildWaterPillHtml(label: string): string {
  return `
    <li class="service-tag service-water-pill">
      <span class="service-pill-water-back" aria-hidden="true"></span>
      <span class="service-pill-label">${label}</span>
      <span class="service-pill-water" aria-hidden="true">
        <span class="service-pill-label service-pill-label--dark">${label}</span>
      </span>
    </li>
  `.trim();
}

interface PillState {
  el: HTMLElement;
  front: HTMLElement;
  back: HTMLElement;
  width: number;
  height: number;
  progress: number;
  u: number;
  direction: -1 | 0 | 1;
  frontPhase: number;
  backPhase: number;
}

export interface WaterPillOptions {
  selector?: string;
  frontSelector?: string;
  backSelector?: string;
  triggerOnFocus?: boolean;
}

export function initWaterPills(root: HTMLElement, options: WaterPillOptions = {}): () => void {
  const hoverCapable = window.matchMedia('(hover: hover)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!hoverCapable || reducedMotion) {
    return () => {};
  }

  const selector = options.selector ?? '.service-water-pill';
  const frontSelector = options.frontSelector ?? '.service-pill-water';
  const backSelector = options.backSelector ?? '.service-pill-water-back';
  const triggerOnFocus = options.triggerOnFocus ?? false;

  const pillEls = Array.from(root.querySelectorAll<HTMLElement>(selector));
  if (pillEls.length === 0) return () => {};

  const pills: PillState[] = [];
  const activePills = new Set<PillState>();
  let tickerAttached = false;
  let lastTickMs = performance.now();

  const measurePill = (state: PillState) => {
    const rect = state.el.getBoundingClientRect();
    state.width = Math.max(1, rect.width || state.el.offsetWidth);
    state.height = Math.max(1, rect.height || state.el.offsetHeight);
  };

  const applyClip = (state: PillState) => {
    const { width, height, progress, frontPhase, backPhase } = state;
    if (progress <= 0) {
      state.front.style.clipPath = 'polygon(0px 100%, 100% 100%, 100% 100%, 0px 100%)';
      state.back.style.clipPath = 'polygon(0px 100%, 100% 100%, 100% 100%, 0px 100%)';
      return;
    }

    if (progress >= 1) {
      state.front.style.clipPath = 'polygon(0px 0px, 100% 0px, 100% 100%, 0px 100%)';
      state.back.style.clipPath = 'polygon(0px 0px, 100% 0px, 100% 100%, 0px 100%)';
      return;
    }

    const ampScale = progress >= 0.9 ? 1 - (progress - 0.9) / 0.1 : 1;
    const amp = WAVE_CONFIG.AMPLITUDE_PX * ampScale;

    const startY = height + WAVE_CONFIG.AMPLITUDE_PX + 2;
    const endY = -2;
    const level = startY + (endY - startY) * progress;

    state.front.style.clipPath = buildWavePolygon(width, height, level, amp, frontPhase);
    state.back.style.clipPath = buildWavePolygon(
      width,
      height,
      level + WAVE_CONFIG.BACK_OFFSET_Y_PX,
      amp,
      backPhase
    );
  };

  const tick = () => {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTickMs) / 1000));
    lastTickMs = now;

    const frontAngular = (Math.PI * 2) / WAVE_CONFIG.FRONT_PERIOD_SEC;
    const backAngular = (Math.PI * 2) / WAVE_CONFIG.BACK_PERIOD_SEC;

    for (const state of Array.from(activePills)) {
      state.frontPhase = (state.frontPhase + frontAngular * dt) % (Math.PI * 2);
      state.backPhase = (state.backPhase + backAngular * dt) % (Math.PI * 2);

      if (state.direction === 1) {
        state.u = Math.min(1, state.u + dt / WAVE_CONFIG.FILL_DURATION_SEC);
        state.progress = easeInOutQuad(state.u);
        if (state.u >= 1) {
          state.progress = 1;
          state.direction = 0;
          activePills.delete(state);
        }
      } else if (state.direction === -1) {
        state.u = Math.max(0, state.u - dt / WAVE_CONFIG.DRAIN_DURATION_SEC);
        state.progress = easeInOutQuad(state.u);
        if (state.u <= 0) {
          state.progress = 0;
          state.direction = 0;
          activePills.delete(state);
        }
      }

      applyClip(state);
    }

    if (activePills.size === 0 && tickerAttached) {
      gsap.ticker.remove(tick);
      tickerAttached = false;
    }
  };

  const ensureTicker = () => {
    if (!tickerAttached) {
      lastTickMs = performance.now();
      gsap.ticker.add(tick);
      tickerAttached = true;
    }
  };

  const cleanups: Array<() => void> = [];

  for (const el of pillEls) {
    const front = el.querySelector<HTMLElement>(frontSelector);
    const back = el.querySelector<HTMLElement>(backSelector);
    if (!front || !back) continue;

    const state: PillState = {
      el,
      front,
      back,
      width: 1,
      height: 1,
      progress: 0,
      u: 0,
      direction: 0,
      frontPhase: 0,
      backPhase: Math.PI
    };
    measurePill(state);
    applyClip(state);
    pills.push(state);

    const onEnter = () => {
      measurePill(state);
      state.u = invEaseInOutQuad(state.progress);
      state.direction = 1;
      activePills.add(state);
      ensureTicker();
    };

    const onLeave = () => {
      if (triggerOnFocus && (el.matches(':hover') || document.activeElement === el)) {
        return;
      }
      measurePill(state);
      state.u = invEaseInOutQuad(state.progress);
      state.direction = -1;
      activePills.add(state);
      ensureTicker();
    };

    el.addEventListener('pointerenter', onEnter);
    el.addEventListener('pointerleave', onLeave);
    if (triggerOnFocus) {
      el.addEventListener('focus', onEnter);
      el.addEventListener('blur', onLeave);
    }
    cleanups.push(() => {
      el.removeEventListener('pointerenter', onEnter);
      el.removeEventListener('pointerleave', onLeave);
      if (triggerOnFocus) {
        el.removeEventListener('focus', onEnter);
        el.removeEventListener('blur', onLeave);
      }
    });
  }

  let resizeTimer: number | undefined;
  const onResize = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      for (const state of pills) {
        measurePill(state);
        applyClip(state);
      }
    }, 150);
  };
  window.addEventListener('resize', onResize, { passive: true });

  return () => {
    window.clearTimeout(resizeTimer);
    window.removeEventListener('resize', onResize);
    if (tickerAttached) {
      gsap.ticker.remove(tick);
      tickerAttached = false;
    }
    activePills.clear();
    cleanups.forEach((fn) => fn());
  };
}

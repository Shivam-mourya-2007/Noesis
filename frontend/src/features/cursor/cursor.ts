import gsap from 'gsap';
import './cursor.css';

export interface CustomCursorOptions {
  waitForPortfolioState?: boolean;
}

const TEXT_INPUT_SELECTOR =
  'input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]), textarea';
const HOVER_TARGET_SELECTOR =
  'a, button, .nav-toggle, [role="button"], .client-photo-frame, [data-cursor="photo"]';

const ARROW_SVG = `
  <svg viewBox="0 0 20 22" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <g transform="translate(-8.2 -4.9)">
      <path
        d="M8.2 4.9 L8.2 20.9 L12.6 16.6 L13 16.5 L19.8 16.5 Z"
        fill="#FFFFFF"
        stroke="#0A0A0B"
        stroke-width="1.15"
        stroke-linejoin="round"
      />
      <polygon
        points="17.3,21.6 13.7,23.1 10.6,15.8 14.2,14.3"
        fill="#FFFFFF"
        stroke="#0A0A0B"
        stroke-width="1.05"
        stroke-linejoin="round"
      />
    </g>
  </svg>
`.trim();

export function initCustomCursor(options: CustomCursorOptions = {}): () => void {
  if (typeof window === 'undefined') return () => {};

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!finePointer) {
    return () => {};
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const layer = document.createElement('div');
  layer.className = 'custom-cursor-layer';
  layer.setAttribute('aria-hidden', 'true');

  const arrow = document.createElement('div');
  arrow.className = 'custom-cursor-arrow';
  arrow.innerHTML = ARROW_SVG;

  layer.appendChild(arrow);
  document.body.appendChild(layer);

  let isActive = false;
  let isVisible = false;
  let isPressed = false;
  let hoverMode: 'default' | 'hovered' | 'text' = 'default';
  let observer: MutationObserver | null = null;

  function applyScale(): void {
    if (!isVisible || hoverMode === 'text') return;
    if (reducedMotion) {
      gsap.set(arrow, { scale: 1 });
      arrow.classList.remove('is-hovered');
      return;
    }

    arrow.classList.toggle('is-hovered', hoverMode === 'hovered');

    let targetScale = hoverMode === 'hovered' ? 1.2 : 1;
    if (isPressed) {
      targetScale *= 0.9;
    }

    gsap.to(arrow, {
      scale: targetScale,
      duration: 0.18,
      ease: 'power3.out',
      overwrite: 'auto'
    });
  }

  function setVisibility(show: boolean): void {
    isVisible = show;
    gsap.to(arrow, {
      opacity: show ? 1 : 0,
      duration: reducedMotion ? 0 : 0.15,
      ease: 'power2.out',
      overwrite: 'auto'
    });
  }

  function activate(): void {
    if (isActive) return;
    isActive = true;
    document.documentElement.classList.add('has-custom-cursor');
  }

  function onPointerMove(e: PointerEvent): void {
    if (!isActive) return;

    const target = e.target as Element | null;
    if (target?.closest(TEXT_INPUT_SELECTOR)) {
      if (hoverMode !== 'text') {
        hoverMode = 'text';
        arrow.classList.remove('is-hovered');
        setVisibility(false);
      }
      return;
    }

    hoverMode = target?.closest(HOVER_TARGET_SELECTOR) ? 'hovered' : 'default';

    gsap.set(arrow, { x: e.clientX, y: e.clientY });

    if (!isVisible) {
      setVisibility(true);
    }
    applyScale();
  }

  function onPointerDown(): void {
    if (!isActive || hoverMode === 'text') return;
    isPressed = true;
    applyScale();
  }

  function onPointerUp(): void {
    if (!isActive) return;
    isPressed = false;
    applyScale();
  }

  function onMouseLeave(): void {
    setVisibility(false);
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  document.documentElement.addEventListener('mouseleave', onMouseLeave);

  if (options.waitForPortfolioState && document.documentElement.dataset.state !== 'PORTFOLIO') {
    observer = new MutationObserver(() => {
      if (document.documentElement.dataset.state === 'PORTFOLIO') {
        observer?.disconnect();
        observer = null;
        activate();
      }
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-state']
    });
  } else {
    activate();
  }

  return () => {
    observer?.disconnect();
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
    document.documentElement.removeEventListener('mouseleave', onMouseLeave);
    document.documentElement.classList.remove('has-custom-cursor');
    layer.remove();
  };
}

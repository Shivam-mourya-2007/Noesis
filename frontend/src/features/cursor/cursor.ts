import gsap from 'gsap';
import { CURSOR_CONFIG, INTRO_CURSOR_WIDTH, SITE_CURSOR_WIDTH } from './cursor.config';
import './cursor.css';

export interface CustomCursorOptions {
  waitForPortfolioState?: boolean;
}

const HOVER_TARGET_SELECTOR =
  'a, button, [role="button"], input, label, .service-water-pill, .service-tag, .nav-toggle';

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
  arrow.style.width = `${SITE_CURSOR_WIDTH}px`;

  const img = document.createElement('img');
  img.className = 'custom-cursor-img';
  img.src = '/cursor/chrome-cursor-64.png';
  img.srcset = '/cursor/chrome-cursor-64.png 1x, /cursor/chrome-cursor-96.png 2x';
  img.style.width = `${SITE_CURSOR_WIDTH}px`;
  img.alt = '';
  img.draggable = false;
  img.decoding = 'async';

  arrow.appendChild(img);
  layer.appendChild(arrow);
  document.body.appendChild(layer);

  let destroyed = false;
  let imageLoaded = false;
  let imageFailed = false;
  let isActive = false;
  let isVisible = false;
  let isHovered = false;
  let isPressed = false;
  let hasMoved = false;
  let lastX = 0;
  let lastY = 0;
  let prevTickX = 0;
  let observer: MutationObserver | null = null;
  let tickerAttached = false;

  const xTo = reducedMotion
    ? null
    : gsap.quickTo(arrow, 'x', { duration: 0.15, ease: 'power3.out' });
  const yTo = reducedMotion
    ? null
    : gsap.quickTo(arrow, 'y', { duration: 0.15, ease: 'power3.out' });
  const rotTo = reducedMotion
    ? null
    : gsap.quickTo(arrow, 'rotation', { duration: 0.22, ease: 'power3.out' });

  const getTargetScale = (): number => {
    if (reducedMotion) return 1;
    if (isPressed) return CURSOR_CONFIG.PRESS_SCALE;
    if (isHovered) return CURSOR_CONFIG.HOVER_SCALE;
    return 1;
  };

  const applyScale = (duration?: number): void => {
    if (!isVisible) return;
    if (reducedMotion) {
      gsap.set(arrow, { scale: 1 });
      return;
    }
    const targetScale = getTargetScale();
    gsap.to(arrow, {
      scale: targetScale,
      duration: duration ?? (isPressed ? 0.12 : 0.25),
      ease: 'power2.out',
      overwrite: 'auto'
    });
  };

  const setVisibility = (show: boolean, duration = 0.2): void => {
    if (isVisible === show) return;
    isVisible = show;
    gsap.to(arrow, {
      opacity: show ? 1 : 0,
      duration: reducedMotion ? 0 : duration,
      ease: 'power2.out',
      overwrite: 'auto'
    });
  };

  const syncNativeCursorClass = (): void => {
    if (imageLoaded && !imageFailed) {
      document.documentElement.classList.add('has-custom-cursor');
    }
  };

  const onTicker = (): void => {
    if (destroyed || !isActive || !isVisible || reducedMotion) return;
    const vx = lastX - prevTickX;
    prevTickX = lastX;
    const targetRot = Math.max(-8, Math.min(8, vx * 0.35));
    rotTo?.(targetRot);
  };

  const attachTicker = (): void => {
    if (!tickerAttached && !reducedMotion) {
      prevTickX = lastX;
      gsap.ticker.add(onTicker);
      tickerAttached = true;
    }
  };

  const detachTicker = (): void => {
    if (tickerAttached) {
      gsap.ticker.remove(onTicker);
      tickerAttached = false;
    }
  };

  const revealWithCrossfade = (): void => {
    if (!hasMoved || !imageLoaded || isVisible) return;
    const handoffScale = reducedMotion ? 1 : INTRO_CURSOR_WIDTH / SITE_CURSOR_WIDTH;
    gsap.set(arrow, { x: lastX, y: lastY, rotation: 0, scale: handoffScale });
    prevTickX = lastX;
    isVisible = true;
    gsap.to(arrow, {
      opacity: 1,
      scale: getTargetScale(),
      duration: reducedMotion ? 0 : 0.3,
      ease: 'power2.out',
      overwrite: 'auto'
    });
  };

  const activate = (): void => {
    if (destroyed || isActive || imageFailed) return;
    isActive = true;
    syncNativeCursorClass();
    attachTicker();
    revealWithCrossfade();
  };

  const onImageLoad = (): void => {
    if (destroyed) return;
    imageLoaded = true;
    syncNativeCursorClass();
    if (isActive) {
      revealWithCrossfade();
    }
  };

  const onImageError = (): void => {
    imageFailed = true;
    document.documentElement.classList.remove('has-custom-cursor');
    layer.style.display = 'none';
    detachTicker();
  };

  if (img.complete) {
    if (img.naturalWidth > 0) {
      onImageLoad();
    } else {
      onImageError();
    }
  } else {
    img.addEventListener('load', onImageLoad, { once: true });
    img.addEventListener('error', onImageError, { once: true });
  }

  const onPointerMove = (e: PointerEvent): void => {
    if (destroyed || imageFailed) return;
    hasMoved = true;
    lastX = e.clientX;
    lastY = e.clientY;

    if (!isActive || !imageLoaded) return;

    const target = e.target as Element | null;
    const nextHovered = Boolean(target?.closest(HOVER_TARGET_SELECTOR));
    if (nextHovered !== isHovered) {
      isHovered = nextHovered;
      applyScale();
    }

    if (!isVisible) {
      gsap.set(arrow, { x: lastX, y: lastY, rotation: 0, scale: getTargetScale() });
      prevTickX = lastX;
      setVisibility(true, 0.25);
    } else if (reducedMotion) {
      gsap.set(arrow, { x: lastX, y: lastY, rotation: 0 });
    } else {
      xTo?.(lastX);
      yTo?.(lastY);
    }
  };

  const onPointerDown = (): void => {
    if (!isActive || !imageLoaded || imageFailed) return;
    isPressed = true;
    applyScale();
  };

  const onPointerUp = (): void => {
    if (!isActive) return;
    isPressed = false;
    applyScale();
  };

  const onMouseLeave = (): void => {
    setVisibility(false, 0.2);
  };

  const onMouseEnter = (): void => {
    if (isActive && imageLoaded && !imageFailed && hasMoved) {
      setVisibility(true, 0.2);
    }
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  document.documentElement.addEventListener('mouseleave', onMouseLeave, { passive: true });
  document.documentElement.addEventListener('mouseenter', onMouseEnter, { passive: true });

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
    destroyed = true;
    observer?.disconnect();
    observer = null;
    detachTicker();
    img.removeEventListener('load', onImageLoad);
    img.removeEventListener('error', onImageError);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
    document.documentElement.removeEventListener('mouseleave', onMouseLeave);
    document.documentElement.removeEventListener('mouseenter', onMouseEnter);
    gsap.killTweensOf(arrow);
    document.documentElement.classList.remove('has-custom-cursor');
    layer.remove();
  };
}

/**
 * Skiper 39 Canvas_Landing_004. Adapted to framework-agnostic TypeScript + Canvas
 * Inspired by and adapted from https://codepen.io/zadvorsky/pen/xxwbBQV
 * Illustration by https://www.openpeeps.com/
 * Free to use and modify in personal and commercial projects.
 * Attribution to Skiper UI is required when using the free version.
 * Author: @gurvinder-singh02 (https://gxuri.me)
 */

import gsap from 'gsap';

export interface CrowdCanvasOptions {
  src: string;
  columns?: number;
  rows?: number;
  count?: number;
  observeTarget?: Element | null;
}

interface Stage {
  width: number;
  height: number;
}

interface WalkProps {
  startX: number;
  startY: number;
  endX: number;
}

interface Peep {
  image: HTMLImageElement;
  rect: [number, number, number, number];
  srcWidth: number;
  srcHeight: number;
  drawWidth: number;
  drawHeight: number;
  depthFactor: number;
  x: number;
  y: number;
  anchorY: number;
  scaleX: 1 | -1;
  walk: gsap.core.Timeline | null;
  setRect: (rect: [number, number, number, number]) => void;
  render: (ctx: CanvasRenderingContext2D, parallaxOffsetPx: number) => void;
}

const randomRange = (min: number, max: number): number =>
  min + Math.random() * (max - min);

const randomIndex = <T>(array: T[]): number =>
  Math.floor(randomRange(0, array.length));

const removeFromArray = <T>(array: T[], i: number): T => array.splice(i, 1)[0];

const removeItemFromArray = <T>(array: T[], item: T): T | undefined => {
  const idx = array.indexOf(item);
  return idx >= 0 ? removeFromArray(array, idx) : undefined;
};

const removeRandomFromArray = <T>(array: T[]): T =>
  removeFromArray(array, randomIndex(array));

export function createCrowdCanvas(
  canvas: HTMLCanvasElement,
  options: CrowdCanvasOptions
): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return () => {};
  }

  const columns = options.columns ?? 15;
  const rows = options.rows ?? 7;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const getTargetCount = (): number =>
    options.count ?? (window.innerWidth >= 768 ? 44 : 18);

  const stage: Stage = { width: 0, height: 0 };
  const allPeeps: Peep[] = [];
  const availablePeeps: Peep[] = [];
  const crowd: Peep[] = [];
  const img = document.createElement('img');

  let destroyed = false;
  let isVisible = false;
  let isTabHidden = document.hidden;
  let tickerAdded = false;
  let resizeTimer: number | null = null;

  let tx = 0;
  let mx = 0;

  const power2In = gsap.parseEase('power2.in');

  const createPeep = (rect: [number, number, number, number]): Peep => {
    const peep: Peep = {
      image: img,
      rect: [0, 0, 0, 0],
      srcWidth: 0,
      srcHeight: 0,
      drawWidth: 0,
      drawHeight: 0,
      depthFactor: 0.5,
      x: 0,
      y: 0,
      anchorY: 0,
      scaleX: 1,
      walk: null,
      setRect: (nextRect) => {
        peep.rect = nextRect;
        peep.srcWidth = nextRect[2];
        peep.srcHeight = nextRect[3];
        peep.drawWidth = nextRect[2];
        peep.drawHeight = nextRect[3];
      },
      render: (context, parallaxOffsetPx) => {
        context.save();
        context.globalAlpha = 0.45 + peep.depthFactor * 0.55;
        context.translate(peep.x + parallaxOffsetPx, peep.y);
        context.scale(peep.scaleX, 1);
        context.drawImage(
          peep.image,
          peep.rect[0],
          peep.rect[1],
          peep.rect[2],
          peep.rect[3],
          0,
          0,
          peep.drawWidth,
          peep.drawHeight
        );
        context.restore();
      }
    };
    peep.setRect(rect);
    return peep;
  };

  const resetPeep = (peep: Peep): WalkProps => {
    const direction: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
    // depthFactor in [0, 1]: 0 = farthest (smaller, higher), 1 = nearest (larger, lower & cropped)
    const depthFactor = power2In(Math.random());
    peep.depthFactor = depthFactor;

    // Drawn height: 56% to 90% of canvas height depending on depth
    const heightRatio = 0.56 + depthFactor * 0.34;
    const drawHeight = Math.max(1, stage.height * heightRatio);
    const aspect = peep.srcHeight > 0 ? peep.srcWidth / peep.srcHeight : 240 / 324;
    const drawWidth = drawHeight * aspect;

    peep.drawHeight = drawHeight;
    peep.drawWidth = drawWidth;

    // Higher on screen when far, overlapping bottom edge when near
    const startY = stage.height - drawHeight * (0.58 + depthFactor * 0.42);

    let startX: number;
    let endX: number;
    if (direction === 1) {
      startX = -drawWidth;
      endX = stage.width + drawWidth * 0.25;
      peep.scaleX = 1;
    } else {
      startX = stage.width + drawWidth;
      endX = -drawWidth * 0.25;
      peep.scaleX = -1;
    }

    peep.x = startX;
    peep.y = startY;
    peep.anchorY = startY + drawHeight;

    return { startX, startY, endX };
  };

  const normalWalk = (peep: Peep, props: WalkProps): gsap.core.Timeline => {
    const { startY, endX } = props;
    const xDuration = 10;
    const yDuration = 0.25;

    const tl = gsap.timeline();
    tl.timeScale(randomRange(0.5, 1.5));
    tl.to(peep, { duration: xDuration, x: endX, ease: 'none' }, 0);
    tl.to(
      peep,
      {
        duration: yDuration,
        repeat: Math.floor(xDuration / yDuration),
        yoyo: true,
        y: startY - Math.max(4, stage.height * 0.03)
      },
      0
    );
    return tl;
  };

  const removePeepFromCrowd = (peep: Peep): void => {
    removeItemFromArray(crowd, peep);
    availablePeeps.push(peep);
  };

  const addPeepToCrowd = (): Peep | null => {
    if (availablePeeps.length === 0) return null;
    const peep = removeRandomFromArray(availablePeeps);
    const props = resetPeep(peep);
    const walk = normalWalk(peep, props);

    if (!reducedMotion) {
      walk.eventCallback('onComplete', () => {
        if (destroyed) return;
        removePeepFromCrowd(peep);
        const next = addPeepToCrowd();
        if (next?.walk && (!isVisible || isTabHidden)) {
          next.walk.pause();
        }
      });
    }

    peep.walk = walk;
    crowd.push(peep);
    crowd.sort((a, b) => a.depthFactor - b.depthFactor);
    return peep;
  };

  const createPeeps = (): void => {
    allPeeps.length = 0;
    const { naturalWidth: width, naturalHeight: height } = img;
    if (width === 0 || height === 0) return;

    const total = columns * rows;
    const rectWidth = width / columns;
    const rectHeight = height / rows;

    for (let i = 0; i < total; i++) {
      const col = i % columns;
      const row = Math.floor(i / columns);
      allPeeps.push(
        createPeep([col * rectWidth, row * rectHeight, rectWidth, rectHeight])
      );
    }
  };

  const render = (): void => {
    if (destroyed) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(dpr, dpr);

    if (finePointer && !reducedMotion) {
      mx += (tx - mx) * 0.06;
    }

    const threeVwPx = window.innerWidth * 0.03;
    for (let i = 0; i < crowd.length; i++) {
      const peep = crowd[i];
      const parallaxOffsetPx =
        finePointer && !reducedMotion ? -mx * peep.depthFactor * threeVwPx : 0;
      peep.render(ctx, parallaxOffsetPx);
    }

    ctx.restore();
  };

  const initCrowd = (): void => {
    const targetCount = Math.min(getTargetCount(), availablePeeps.length);
    for (let i = 0; i < targetCount; i++) {
      const peep = addPeepToCrowd();
      if (peep?.walk) {
        peep.walk.progress(Math.random());
        if (reducedMotion || !isVisible || isTabHidden) {
          peep.walk.pause();
        }
      }
    }
  };

  const rebuildCrowd = (): void => {
    if (destroyed) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    stage.width = Math.max(1, canvas.clientWidth);
    stage.height = Math.max(1, canvas.clientHeight);
    canvas.width = Math.floor(stage.width * dpr);
    canvas.height = Math.floor(stage.height * dpr);

    for (let i = 0; i < crowd.length; i++) {
      crowd[i].walk?.kill();
      crowd[i].walk = null;
    }

    crowd.length = 0;
    availablePeeps.length = 0;
    availablePeeps.push(...allPeeps);

    initCrowd();

    if (reducedMotion) {
      render();
      for (let i = 0; i < crowd.length; i++) {
        crowd[i].walk?.kill();
        crowd[i].walk = null;
      }
    }
  };

  const startLoop = (): void => {
    if (destroyed || reducedMotion || !isVisible || isTabHidden) return;
    if (!tickerAdded) {
      gsap.ticker.add(render);
      tickerAdded = true;
    }
    for (let i = 0; i < crowd.length; i++) {
      crowd[i].walk?.resume();
    }
  };

  const stopLoop = (): void => {
    if (tickerAdded) {
      gsap.ticker.remove(render);
      tickerAdded = false;
    }
    for (let i = 0; i < crowd.length; i++) {
      crowd[i].walk?.pause();
    }
  };

  const onPointerMove = (e: PointerEvent): void => {
    if (!finePointer || reducedMotion) return;
    tx = e.clientX / Math.max(1, window.innerWidth) - 0.5;
  };

  const onResize = (): void => {
    if (destroyed) return;
    if (resizeTimer !== null) {
      window.clearTimeout(resizeTimer);
    }
    resizeTimer = window.setTimeout(() => {
      resizeTimer = null;
      if (!destroyed && allPeeps.length > 0) {
        rebuildCrowd();
      }
    }, 200);
  };

  const onVisibilityChange = (): void => {
    isTabHidden = document.hidden;
    if (isTabHidden) {
      stopLoop();
    } else if (isVisible) {
      startLoop();
    }
  };

  let observer: IntersectionObserver | null = null;
  const targetToObserve = options.observeTarget ?? canvas.parentElement ?? canvas;
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? false;
        if (isVisible) {
          startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.02 }
    );
    observer.observe(targetToObserve);
  } else {
    isVisible = true;
  }

  window.addEventListener('resize', onResize, { passive: true });
  if (finePointer && !reducedMotion) {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
  }
  document.addEventListener('visibilitychange', onVisibilityChange);

  img.onload = () => {
    if (destroyed) return;
    createPeeps();
    rebuildCrowd();
    if (!reducedMotion && isVisible && !isTabHidden) {
      startLoop();
    }
  };
  img.src = options.src;

  return () => {
    destroyed = true;
    img.onload = null;
    if (resizeTimer !== null) {
      window.clearTimeout(resizeTimer);
      resizeTimer = null;
    }
    stopLoop();
    for (let i = 0; i < crowd.length; i++) {
      crowd[i].walk?.kill();
      crowd[i].walk = null;
    }
    crowd.length = 0;
    availablePeeps.length = 0;
    allPeeps.length = 0;
    observer?.disconnect();
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
}

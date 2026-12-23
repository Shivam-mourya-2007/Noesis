import gsap from 'gsap';
import { INTRO_CONFIG } from '../config/intro.config';
import type { WordmarkData, ViewBoxData } from '../types';

export interface FocalPoint {
  x: number;
  y: number;
}

export function findFocalPoint(stage: SVGSVGElement, wordmark: WordmarkData): FocalPoint {
  const glyphPaths = Array.from(stage.querySelectorAll<SVGPathElement>('#glyphs path'));
  const x0 = wordmark.totalWidth / 2;
  const y0 = wordmark.capHeight / 2;
  const probe = INTRO_CONFIG.FOCAL_PROBE_OFFSET;
  const yStep = INTRO_CONFIG.FOCAL_Y_STEP;
  const xStep = INTRO_CONFIG.FOCAL_X_STEP;
  const maxXOffset = INTRO_CONFIG.FOCAL_MAX_X_OFFSET;

  const pt = stage.createSVGPoint ? stage.createSVGPoint() : (new DOMPoint(0, 0) as DOMPoint);

  function isPointInside(x: number, y: number): boolean {
    pt.x = x;
    pt.y = y;
    return glyphPaths.some((path) => {
      if (typeof path.isPointInFill === 'function') {
        try {
          return path.isPointInFill(pt);
        } catch {
          return false;
        }
      }
      return false;
    });
  }

  function isSolid(cx: number, cy: number): boolean {
    return (
      isPointInside(cx, cy) &&
      isPointInside(cx - probe, cy) &&
      isPointInside(cx + probe, cy) &&
      isPointInside(cx, cy - probe) &&
      isPointInside(cx, cy + probe)
    );
  }

  function scanYAtX(x: number): number | null {
    if (isSolid(x, y0)) return y0;

    const maxDelta = Math.max(y0, wordmark.capHeight - y0);
    const numSteps = Math.ceil(maxDelta / yStep);

    for (let i = 1; i <= numSteps; i++) {
      const delta = i * yStep;
      const yUp = y0 - delta;
      if (yUp >= 0 && isSolid(x, yUp)) {
        return yUp;
      }
      const yDown = y0 + delta;
      if (yDown <= wordmark.capHeight && isSolid(x, yDown)) {
        return yDown;
      }
    }
    return null;
  }

  // First scan at x0
  let foundY = scanYAtX(x0);
  if (foundY !== null) {
    const focal = { x: x0, y: foundY };
    if (import.meta.env.DEV) {
      console.log('Chosen focal point:', focal);
    }
    return focal;
  }

  // Scan outward in x in 40-unit steps up to ±1500
  const maxXSteps = Math.ceil(maxXOffset / xStep);
  for (let s = 1; s <= maxXSteps; s++) {
    const deltaX = s * xStep;
    const xRight = x0 + deltaX;
    foundY = scanYAtX(xRight);
    if (foundY !== null) {
      const focal = { x: xRight, y: foundY };
      if (import.meta.env.DEV) {
        console.log('Chosen focal point:', focal);
      }
      return focal;
    }

    const xLeft = x0 - deltaX;
    foundY = scanYAtX(xLeft);
    if (foundY !== null) {
      const focal = { x: xLeft, y: foundY };
      if (import.meta.env.DEV) {
        console.log('Chosen focal point:', focal);
      }
      return focal;
    }
  }

  // Fallback to center
  const fallback = { x: x0, y: y0 };
  if (import.meta.env.DEV) {
    console.log('Chosen focal point (fallback):', fallback);
  }
  return fallback;
}

export function zoomThroughWord(
  svg: SVGSVGElement,
  focal: FocalPoint,
  originalViewBox: ViewBoxData
): gsap.core.Tween {
  const proxy = { p: 0 };

  return gsap.to(proxy, {
    p: 1,
    duration: INTRO_CONFIG.ZOOM_DURATION,
    ease: INTRO_CONFIG.ZOOM_EASE,
    onUpdate: () => {
      const z = Math.pow(INTRO_CONFIG.ZOOM_END_SCALE, proxy.p);
      const w = originalViewBox.width / z;
      const h = originalViewBox.height / z;
      const x = focal.x - (focal.x - originalViewBox.minX) / z;
      const y = focal.y - (focal.y - originalViewBox.minY) / z;
      svg.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
    }
  });
}

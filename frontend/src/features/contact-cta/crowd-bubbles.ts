import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  CROWD_BUBBLES,
  CROWD_BUBBLE_TIMING,
  type BubbleLinkItem,
  type CrowdBubbleItem
} from '../../data/crowd-bubbles.data';
import type { FrontWalkerPosition } from './crowd-canvas';

export interface CrowdBubblesOptions {
  section: HTMLElement;
  crowdStage: HTMLElement;
  ctaRow: HTMLElement;
  onStartProject: () => void;
}

export interface CrowdBubblesController {
  updateFrontPositions: (positions: readonly FrontWalkerPosition[]) => void;
  destroy: () => void;
}

const TAIL_HEIGHT = 12;
const SVG_PAD = 3;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * Math.max(0, max - min);
}

/**
 * Generates an organic, slightly hand-drawn SVG speech bubble path with a downward tail.
 */
function buildDoodleBubblePath(
  w: number,
  h: number,
  tailX: number,
  tailH: number
): string {
  const x0 = SVG_PAD;
  const y0 = SVG_PAD;
  const x1 = w + SVG_PAD;
  const y1 = h + SVG_PAD;
  const r = Math.min(18, w * 0.14, h * 0.28);
  const tx = clamp(tailX + SVG_PAD, x0 + r + 14, x1 - r - 14);
  const tailBaseHalf = 7;

  // Subtle deterministic hand-drawn wobble along each edge
  const topMidX = (x0 + x1) * 0.5;
  const leftMidY = (y0 + y1) * 0.5;

  return [
    `M ${x0 + r} ${y0 + 0.6}`,
    `Q ${topMidX} ${y0 - 1.3} ${x1 - r} ${y0 + 0.7}`,
    `Q ${x1 + 1.1} ${y0 - 0.3} ${x1 - 0.4} ${y0 + r}`,
    `Q ${x1 + 1.2} ${leftMidY} ${x1 - 0.5} ${y1 - r}`,
    `Q ${x1 + 0.8} ${y1 + 1.1} ${x1 - r} ${y1 - 0.4}`,
    `Q ${(tx + tailBaseHalf + x1 - r) * 0.5} ${y1 + 1.1} ${tx + tailBaseHalf} ${y1}`,
    `Q ${tx + 3} ${y1 + tailH * 0.55} ${tx - 1} ${y1 + tailH}`,
    `Q ${tx - 4.5} ${y1 + tailH * 0.5} ${tx - tailBaseHalf} ${y1}`,
    `Q ${(x0 + r + tx - tailBaseHalf) * 0.5} ${y1 + 1.2} ${x0 + r} ${y1 - 0.5}`,
    `Q ${x0 - 1.1} ${y1 + 0.9} ${x0 + 0.5} ${y1 - r}`,
    `Q ${x0 - 1.3} ${leftMidY} ${x0 + 0.4} ${y0 + r}`,
    `Q ${x0 - 0.9} ${y0 - 0.6} ${x0 + r} ${y0 + 0.6}`,
    'Z'
  ].join(' ');
}

function renderLinkHtml(link: BubbleLinkItem): string {
  const externalAttrs = link.external
    ? ' target="_blank" rel="noopener noreferrer"'
    : '';
  return `<li class="crowd-bubble-link-row">
    <span class="crowd-bubble-link-label">${link.label}:</span>
    <a class="crowd-bubble-link" href="${link.href}"${externalAttrs}>${link.text}</a>
  </li>`;
}

export function initCrowdBubbles(
  options: CrowdBubblesOptions
): CrowdBubblesController {
  const { section, crowdStage, ctaRow, onStartProject } = options;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Overlay container inside #contact — zero layout impact on buttons or crowd
  const layer = document.createElement('div');
  layer.className = 'crowd-bubbles-layer';

  const bubbleEl = document.createElement('div');
  bubbleEl.className = 'crowd-bubble';
  bubbleEl.hidden = true;

  const svgNS = 'http://www.w3.org/2000/svg';
  const svgEl = document.createElementNS(svgNS, 'svg');
  svgEl.setAttribute('class', 'crowd-bubble-svg');
  svgEl.setAttribute('aria-hidden', 'true');

  const pathEl = document.createElementNS(svgNS, 'path');
  pathEl.setAttribute('class', 'crowd-bubble-path');
  svgEl.appendChild(pathEl);

  const contentEl = document.createElement('div');
  contentEl.className = 'crowd-bubble-content';

  bubbleEl.appendChild(svgEl);
  bubbleEl.appendChild(contentEl);
  layer.appendChild(bubbleEl);
  section.appendChild(layer);

  let latestPositions: readonly FrontWalkerPosition[] = [];
  let trackedWalkerIdx: number | null = null;
  let anchorX = 0;
  let anchorY = 0;
  let lastBubbleId: CrowdBubbleItem['id'] | null = null;
  let currentItem: CrowdBubbleItem | null = null;

  let isSectionActive = false;
  let isTabHidden = document.hidden;
  let isHovered = false;
  let isAnswerOpen = false;
  let isVisible = false;
  let destroyed = false;

  let hideTimer: number | null = null;
  let nextTimer: number | null = null;
  let activeTween: gsap.core.Tween | null = null;

  const clearTimers = (): void => {
    if (hideTimer !== null) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
    if (nextTimer !== null) {
      window.clearTimeout(nextTimer);
      nextTimer = null;
    }
  };

  const killTween = (): void => {
    if (activeTween) {
      activeTween.kill();
      activeTween = null;
    }
    gsap.killTweensOf(bubbleEl);
  };

  const pickNextQuestion = (): CrowdBubbleItem => {
    const candidates = CROWD_BUBBLES.filter((item) => item.id !== lastBubbleId);
    const pool = candidates.length > 0 ? candidates : CROWD_BUBBLES;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    lastBubbleId = chosen.id;
    return chosen;
  };

  const pickTargetWalker = (): void => {
    const stageRect = crowdStage.getBoundingClientRect();
    const sectionRect = section.getBoundingClientRect();
    const stageTopInSection = stageRect.top - sectionRect.top;
    const width = stageRect.width || sectionRect.width;

    if (latestPositions.length > 0) {
      const margin = width * 0.16;
      const inBounds = latestPositions.filter(
        (p) => p.centerX >= margin && p.centerX <= width - margin
      );
      const pool = inBounds.length > 0 ? inBounds : latestPositions;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      trackedWalkerIdx = chosen.index;
      anchorX = chosen.centerX;
      anchorY = stageTopInSection + chosen.topY;
      return;
    }

    trackedWalkerIdx = null;
    anchorX = width * 0.5;
    anchorY = stageTopInSection + stageRect.height * 0.38;
  };

  const positionAndDrawShape = (): void => {
    if (!isVisible && bubbleEl.hidden) return;

    const sectionRect = section.getBoundingClientRect();
    const ctaRect = ctaRow.getBoundingClientRect();
    const sectionWidth = sectionRect.width;

    const edgePad = window.innerWidth < 768 ? 12 : 20;
    const bubbleBottom = anchorY - TAIL_HEIGHT - 2;
    const minViewportTop = Math.max(16, -sectionRect.top + 16);

    const answerPanel = contentEl.querySelector('.crowd-bubble-answer') as HTMLElement | null;
    if (answerPanel) {
      const maxAnswerHeight = Math.max(160, bubbleBottom - minViewportTop);
      answerPanel.style.maxHeight = `${maxAnswerHeight}px`;
    }

    const bubbleWidth = bubbleEl.offsetWidth || 220;
    const bubbleHeight = bubbleEl.offsetHeight || 48;

    const maxLeft = Math.max(edgePad, sectionWidth - edgePad - bubbleWidth);
    const left = clamp(anchorX - bubbleWidth * 0.5, edgePad, maxLeft);
    const tailOffsetX = clamp(anchorX - left, 24, Math.max(24, bubbleWidth - 24));

    // Anchor by bottom edge (tail tip) so the bubble grows upward away from crowd and footer.
    // In question mode, also keep clear of the CTA buttons row.
    const desiredTop = bubbleBottom - bubbleHeight;
    const minTop = isAnswerOpen
      ? minViewportTop
      : Math.max(minViewportTop, ctaRect.bottom - sectionRect.top + 12);
    const top = Math.max(minTop, desiredTop);

    bubbleEl.style.left = `${left}px`;
    bubbleEl.style.top = `${top}px`;
    bubbleEl.style.transformOrigin = `${tailOffsetX}px ${bubbleHeight + TAIL_HEIGHT}px`;

    const svgW = bubbleWidth + SVG_PAD * 2;
    const svgH = bubbleHeight + TAIL_HEIGHT + SVG_PAD * 2;
    svgEl.setAttribute('viewBox', `0 0 ${svgW} ${svgH}`);
    svgEl.style.width = `${svgW}px`;
    svgEl.style.height = `${svgH}px`;
    pathEl.setAttribute(
      'd',
      buildDoodleBubblePath(bubbleWidth, bubbleHeight, tailOffsetX, TAIL_HEIGHT)
    );
  };

  const renderQuestion = (item: CrowdBubbleItem): void => {
    isAnswerOpen = false;
    bubbleEl.classList.remove('is-answer');

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'crowd-bubble-question';
    btn.setAttribute('aria-label', item.ariaLabel);
    btn.textContent = item.question;
    btn.addEventListener('click', () => {
      openAnswer(item);
    });

    contentEl.replaceChildren(btn);
    positionAndDrawShape();
  };

  const renderAnswer = (item: CrowdBubbleItem): void => {
    isAnswerOpen = true;
    bubbleEl.classList.add('is-answer');

    const panel = document.createElement('div');
    panel.className = 'crowd-bubble-answer';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', item.question);

    const header = document.createElement('div');
    header.className = 'crowd-bubble-answer-header';

    const title = document.createElement('p');
    title.className = 'crowd-bubble-answer-title';
    title.textContent = item.question;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'crowd-bubble-close';
    closeBtn.setAttribute('aria-label', 'Close answer');
    closeBtn.innerHTML =
      '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8"/></svg>';
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeAnswer();
    });

    header.appendChild(title);
    header.appendChild(closeBtn);
    panel.appendChild(header);

    if (item.answer.kind === 'location') {
      const body = document.createElement('p');
      body.className = 'crowd-bubble-body';
      body.textContent = item.answer.body;

      panel.appendChild(body);
    } else {
      const list = document.createElement('ul');
      list.className = 'crowd-bubble-links';
      list.innerHTML = item.answer.links.map(renderLinkHtml).join('');
      panel.appendChild(list);

      const direct = document.createElement('div');
      direct.className = 'crowd-bubble-direct';

      const directHeading = document.createElement('p');
      directHeading.className = 'crowd-bubble-direct-heading';
      directHeading.textContent = item.answer.directContact.heading;

      const directList = document.createElement('ul');
      directList.className = 'crowd-bubble-links';
      directList.innerHTML = item.answer.directContact.links
        .map(renderLinkHtml)
        .join('');

      direct.appendChild(directHeading);
      direct.appendChild(directList);
      panel.appendChild(direct);

      const startBtn = document.createElement('button');
      startBtn.type = 'button';
      startBtn.className = 'crowd-bubble-start-btn';
      startBtn.textContent = item.answer.startProjectLabel;
      startBtn.addEventListener('click', () => {
        closeAnswer();
        onStartProject();
      });
      panel.appendChild(startBtn);
    }

    contentEl.replaceChildren(panel);
    positionAndDrawShape();

    if (!reducedMotion) {
      killTween();
      activeTween = gsap.fromTo(
        bubbleEl,
        { scale: 0.94 },
        { scale: 1, duration: 0.32, ease: 'power2.out' }
      );
    }

    closeBtn.focus({ preventScroll: true });
  };

  const openAnswer = (item: CrowdBubbleItem): void => {
    if (destroyed) return;
    clearTimers();
    renderAnswer(item);
  };

  const hideBubble = (onComplete?: () => void): void => {
    clearTimers();
    killTween();
    if (bubbleEl.hidden) {
      isVisible = false;
      onComplete?.();
      return;
    }

    const finishHide = (): void => {
      bubbleEl.hidden = true;
      isVisible = false;
      isAnswerOpen = false;
      bubbleEl.classList.remove('is-answer');
      trackedWalkerIdx = null;
      onComplete?.();
    };

    if (reducedMotion) {
      activeTween = gsap.to(bubbleEl, {
        opacity: 0,
        duration: 0.2,
        ease: 'power1.in',
        onComplete: finishHide
      });
    } else {
      activeTween = gsap.to(bubbleEl, {
        scale: 0,
        opacity: 0,
        duration: 0.28,
        ease: 'back.in(1.4)',
        onComplete: finishHide
      });
    }
  };

  const scheduleHide = (): void => {
    clearTimers();
    if (
      destroyed ||
      !isSectionActive ||
      isTabHidden ||
      isHovered ||
      isAnswerOpen ||
      !isVisible
    ) {
      return;
    }
    hideTimer = window.setTimeout(() => {
      hideTimer = null;
      hideBubble(() => {
        scheduleNext(
          randomBetween(
            CROWD_BUBBLE_TIMING.pauseMinMs,
            CROWD_BUBBLE_TIMING.pauseMaxMs
          )
        );
      });
    }, CROWD_BUBBLE_TIMING.visibleDurationMs);
  };

  const scheduleNext = (delayMs: number): void => {
    clearTimers();
    if (destroyed || !isSectionActive || isTabHidden || isAnswerOpen) return;
    nextTimer = window.setTimeout(() => {
      nextTimer = null;
      showNextBubble();
    }, delayMs);
  };

  const showNextBubble = (): void => {
    if (destroyed || !isSectionActive || isTabHidden || isAnswerOpen) return;

    const item = pickNextQuestion();
    currentItem = item;
    pickTargetWalker();

    bubbleEl.hidden = false;
    isVisible = true;
    renderQuestion(item);
    killTween();

    if (reducedMotion) {
      activeTween = gsap.fromTo(
        bubbleEl,
        { opacity: 0, scale: 1 },
        {
          opacity: 1,
          duration: 0.25,
          ease: 'power1.out',
          onComplete: scheduleHide
        }
      );
    } else {
      activeTween = gsap.fromTo(
        bubbleEl,
        { opacity: 0, scale: 0 },
        {
          opacity: 1,
          scale: 1,
          duration: 0.48,
          ease: 'back.out(1.7)',
          onComplete: scheduleHide
        }
      );
    }
  };

  const closeAnswer = (): void => {
    if (!isAnswerOpen) return;
    hideBubble(() => {
      scheduleNext(CROWD_BUBBLE_TIMING.resumeAfterCloseMs);
    });
  };

  const onPointerEnter = (): void => {
    isHovered = true;
    if (!isAnswerOpen) {
      clearTimers();
    }
  };

  const onPointerLeave = (): void => {
    isHovered = false;
    if (!isAnswerOpen && isVisible && isSectionActive && !isTabHidden) {
      scheduleHide();
    }
  };

  const onDocumentPointerDown = (e: PointerEvent): void => {
    if (!isAnswerOpen) return;
    if (!bubbleEl.contains(e.target as Node)) {
      closeAnswer();
    }
  };

  const onDocumentKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && isAnswerOpen) {
      closeAnswer();
    }
  };

  const onVisibilityChange = (): void => {
    isTabHidden = document.hidden;
    if (isTabHidden) {
      clearTimers();
    } else if (isSectionActive && !isAnswerOpen) {
      if (isVisible) {
        scheduleHide();
      } else {
        scheduleNext(600);
      }
    }
  };

  const onResize = (): void => {
    if (isVisible) {
      positionAndDrawShape();
    }
  };

  const resizeObserver =
    'ResizeObserver' in window
      ? new ResizeObserver(() => {
          if (isVisible) {
            positionAndDrawShape();
          }
        })
      : null;
  resizeObserver?.observe(bubbleEl);

  bubbleEl.addEventListener('pointerenter', onPointerEnter);
  bubbleEl.addEventListener('pointerleave', onPointerLeave);
  document.addEventListener('pointerdown', onDocumentPointerDown);
  document.addEventListener('keydown', onDocumentKeyDown);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('resize', onResize, { passive: true });

  const startCycle = (): void => {
    if (destroyed || isSectionActive) return;
    isSectionActive = true;
    if (!isTabHidden && !isVisible && !isAnswerOpen) {
      scheduleNext(650);
    }
  };

  const stopCycle = (): void => {
    isSectionActive = false;
    clearTimers();
    hideBubble();
  };

  const scrollTrigger = ScrollTrigger.create({
    trigger: section,
    start: 'top 80%',
    end: 'bottom 10%',
    onEnter: startCycle,
    onEnterBack: startCycle,
    onLeave: stopCycle,
    onLeaveBack: stopCycle
  });

  // If already in view on initial load
  const rect = section.getBoundingClientRect();
  if (rect.top < window.innerHeight * 0.8 && rect.bottom > window.innerHeight * 0.1) {
    startCycle();
  }

  return {
    updateFrontPositions: (positions) => {
      latestPositions = positions;
      if (
        !isVisible ||
        isHovered ||
        isAnswerOpen ||
        trackedWalkerIdx === null ||
        currentItem === null
      ) {
        return;
      }
      const walker = positions.find((p) => p.index === trackedWalkerIdx);
      if (!walker) return;

      const stageRect = crowdStage.getBoundingClientRect();
      const sectionRect = section.getBoundingClientRect();
      const width = stageRect.width || sectionRect.width;

      if (walker.centerX >= 16 && walker.centerX <= width - 16) {
        anchorX = walker.centerX;
        anchorY = stageRect.top - sectionRect.top + walker.topY;
        positionAndDrawShape();
      }
    },
    destroy: () => {
      destroyed = true;
      clearTimers();
      killTween();
      scrollTrigger.kill();
      resizeObserver?.disconnect();
      bubbleEl.removeEventListener('pointerenter', onPointerEnter);
      bubbleEl.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('pointerdown', onDocumentPointerDown);
      document.removeEventListener('keydown', onDocumentKeyDown);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
      layer.remove();
    }
  };
}

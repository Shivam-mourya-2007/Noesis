import gsap from 'gsap';
import {
  FAQ_CATEGORIES,
  FAQ_HEADER,
  type FaqCategory
} from '../../data/faq.data';
import './faq-section.css';

export interface FaqSectionController {
  destroy: () => void;
}

function renderCardsHtml(category: FaqCategory): string {
  return category.items
    .map(
      (item, idx) => `
        <div class="faq-card">
          <button
            class="faq-card-trigger"
            id="faq-btn-${category.id}-${idx}"
            type="button"
            aria-expanded="false"
            aria-controls="faq-panel-${category.id}-${idx}"
          >
            <span class="faq-card-question">${item.question}</span>
            <span class="faq-card-plus" aria-hidden="true"></span>
          </button>
          <div
            class="faq-card-panel"
            id="faq-panel-${category.id}-${idx}"
            role="region"
            aria-labelledby="faq-btn-${category.id}-${idx}"
          >
            <div class="faq-card-panel-inner">
              <p class="faq-card-answer">${item.answer}</p>
            </div>
          </div>
        </div>
      `.trim()
    )
    .join('');
}

export function initFaqSection(
  root: HTMLElement,
  onHeightChange?: () => void
): FaqSectionController {
  if (FAQ_CATEGORIES.length === 0) {
    return { destroy: () => {} };
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activeCategoryId = FAQ_CATEGORIES[0].id;
  let tabTransitionTl: gsap.core.Timeline | null = null;
  let refreshTimer: number | null = null;

  const faqHeadingRaw = FAQ_HEADER.heading.trim();
  const faqLastSpace = faqHeadingRaw.lastIndexOf(' ');
  const faqHeadingHtml =
    faqLastSpace > 0
      ? `${faqHeadingRaw.slice(0, faqLastSpace + 1)}<span class="heading-serif">${faqHeadingRaw.slice(faqLastSpace + 1)}</span>`
      : faqHeadingRaw;

  root.innerHTML = `
    <div class="faq-container">
      <div class="faq-heading-wrap">
        <div class="faq-heading-glow" aria-hidden="true"></div>
        <p class="faq-subtitle">${FAQ_HEADER.subtitle}</p>
        <h2 class="faq-heading" id="faqHeading">${faqHeadingHtml}</h2>
      </div>
      <div class="faq-tabs" role="tablist" aria-label="FAQ categories">
        ${FAQ_CATEGORIES.map(
          (cat, i) => `
            <button
              class="faq-tab${i === 0 ? ' is-active' : ''}"
              type="button"
              role="tab"
              id="faq-tab-${cat.id}"
              data-category-id="${cat.id}"
              aria-selected="${i === 0 ? 'true' : 'false'}"
              aria-controls="faq-tabpanel"
            >
              <span class="faq-tab-fill" aria-hidden="true"></span>
              <span class="faq-tab-label">${cat.label}</span>
            </button>
          `.trim()
        ).join('')}
      </div>
      <div
        class="faq-cards-list"
        id="faq-tabpanel"
        role="tabpanel"
        aria-labelledby="faq-tab-${FAQ_CATEGORIES[0].id}"
      >
        ${renderCardsHtml(FAQ_CATEGORIES[0])}
      </div>
    </div>
  `.trim();

  const tabButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('.faq-tab'));
  const panelEl = root.querySelector<HTMLElement>('#faq-tabpanel');

  // Initialize active tab fill position
  tabButtons.forEach((btn, i) => {
    const fill = btn.querySelector<HTMLElement>('.faq-tab-fill');
    if (fill) {
      gsap.set(fill, { yPercent: i === 0 ? 0 : 102 });
    }
  });

  const scheduleRefresh = (delayMs = 320): void => {
    if (!onHeightChange) return;
    if (refreshTimer !== null) {
      window.clearTimeout(refreshTimer);
    }
    refreshTimer = window.setTimeout(() => {
      refreshTimer = null;
      onHeightChange();
    }, delayMs);
  };

  const handlePanelClick = (e: Event): void => {
    const trigger = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>(
      '.faq-card-trigger'
    );
    if (!trigger || !panelEl) return;

    const currentCard = trigger.closest<HTMLElement>('.faq-card');
    const isExpanded = trigger.getAttribute('aria-expanded') === 'true';

    // Close all other open cards (only one open at a time)
    const allCards = panelEl.querySelectorAll<HTMLElement>('.faq-card');
    allCards.forEach((card) => {
      const btn = card.querySelector<HTMLButtonElement>('.faq-card-trigger');
      const regionId = btn?.getAttribute('aria-controls');
      const region = regionId ? document.getElementById(regionId) : null;
      btn?.setAttribute('aria-expanded', 'false');
      card.classList.remove('is-open');
      region?.classList.remove('is-open');
    });

    if (!isExpanded && currentCard) {
      trigger.setAttribute('aria-expanded', 'true');
      currentCard.classList.add('is-open');
      const regionId = trigger.getAttribute('aria-controls');
      const region = regionId ? document.getElementById(regionId) : null;
      region?.classList.add('is-open');
    }

    scheduleRefresh(330);
  };

  const switchCategory = (nextId: string): void => {
    if (nextId === activeCategoryId || !panelEl) return;
    const nextCategory = FAQ_CATEGORIES.find((c) => c.id === nextId);
    if (!nextCategory) return;

    const prevId = activeCategoryId;
    activeCategoryId = nextId;

    // Update tab aria-selected & slide fills
    tabButtons.forEach((btn) => {
      const id = btn.dataset.categoryId;
      const fill = btn.querySelector<HTMLElement>('.faq-tab-fill');
      const isNext = id === nextId;
      const isPrev = id === prevId;

      btn.setAttribute('aria-selected', isNext ? 'true' : 'false');
      btn.classList.toggle('is-active', isNext);

      if (!fill) return;
      gsap.killTweensOf(fill);

      if (reducedMotion) {
        gsap.set(fill, { yPercent: isNext ? 0 : 102 });
      } else if (isNext) {
        gsap.fromTo(
          fill,
          { yPercent: 102 },
          { yPercent: 0, duration: 0.5, ease: 'back.in(1.1)' }
        );
      } else if (isPrev) {
        gsap.to(fill, { yPercent: 102, duration: 0.36, ease: 'power2.inOut' });
      } else {
        gsap.set(fill, { yPercent: 102 });
      }
    });

    panelEl.setAttribute('aria-labelledby', `faq-tab-${nextCategory.id}`);

    // Cancel any in-flight list swap so fast repeated clicks never overlap
    if (tabTransitionTl) {
      tabTransitionTl.kill();
      tabTransitionTl = null;
    }
    gsap.killTweensOf(panelEl);

    if (reducedMotion) {
      panelEl.innerHTML = renderCardsHtml(nextCategory);
      gsap.set(panelEl, { opacity: 1, y: 0 });
      onHeightChange?.();
      return;
    }

    tabTransitionTl = gsap.timeline({
      onComplete: () => {
        tabTransitionTl = null;
        onHeightChange?.();
      }
    });

    tabTransitionTl
      .to(panelEl, {
        opacity: 0,
        y: 12,
        duration: 0.2,
        ease: 'power2.in'
      })
      .add(() => {
        panelEl.innerHTML = renderCardsHtml(nextCategory);
        onHeightChange?.();
      })
      .fromTo(
        panelEl,
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.32, ease: 'power3.out' }
      );
  };

  const handleTabClick = (e: Event): void => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.faq-tab');
    const nextId = btn?.dataset.categoryId;
    if (nextId) {
      switchCategory(nextId);
    }
  };

  const tabsEl = root.querySelector<HTMLElement>('.faq-tabs');
  tabsEl?.addEventListener('click', handleTabClick);
  panelEl?.addEventListener('click', handlePanelClick);

  return {
    destroy: () => {
      if (refreshTimer !== null) {
        window.clearTimeout(refreshTimer);
        refreshTimer = null;
      }
      tabTransitionTl?.kill();
      tabButtons.forEach((btn) => {
        const fill = btn.querySelector<HTMLElement>('.faq-tab-fill');
        if (fill) gsap.killTweensOf(fill);
      });
      if (panelEl) gsap.killTweensOf(panelEl);
      tabsEl?.removeEventListener('click', handleTabClick);
      panelEl?.removeEventListener('click', handlePanelClick);
    }
  };
}

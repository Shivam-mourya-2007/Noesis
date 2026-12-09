import gsap from 'gsap';
import './nav-menu.css';
import homeContent from '../../../content/home.json';

export interface NavLink {
  label: string;
  href: string;
}

export const NAV_LINKS: NavLink[] = homeContent.navLinks;

export const NAV_ANIM = {
  circleDuration: 1.1,
  circleEase: "power3.inOut",
  linkDuration: 0.9,
  linkEase: "power3.out",
  linkStagger: 0.15,
  linkOffsetY: 30,
  closeTimeScale: 1.2
};

export interface NavMenuOptions {
  onOpen?: () => void;
  onClose?: () => void;
  activePath?: string;
  links?: NavLink[];
}

export interface NavMenuController {
  open: () => void;
  close: () => void;
  toggle: () => void;
  isOpen: () => boolean;
  setHooks: (hooks: { onOpen?: () => void; onClose?: () => void }) => void;
  destroy: () => void;
}

let activeAbortController: AbortController | null = null;

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    activeAbortController?.abort();
    activeAbortController = null;
  });
}

export function initNavMenu(
  headerContainer: HTMLElement,
  options: NavMenuOptions = {}
): NavMenuController {
  activeAbortController?.abort();
  const abortController = new AbortController();
  activeAbortController = abortController;
  const { signal } = abortController;
  let onOpenHook = options.onOpen;
  let onCloseHook = options.onClose;
  const links = options.links ?? NAV_LINKS;
  const currentPath =
    options.activePath ?? (typeof window !== 'undefined' ? window.location.pathname : '/');

  // Locate or create the full-screen panel
  let panel = headerContainer.querySelector<HTMLElement>('#nav-menu-panel');
  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'nav-menu-panel';
    panel.className = 'nav-panel';
    panel.setAttribute('aria-hidden', 'true');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Main navigation menu');
    panel.tabIndex = -1;

    const nav = document.createElement('nav');
    nav.className = 'nav-menu';
    nav.setAttribute('aria-label', 'Site links');

    const ul = document.createElement('ul');
    ul.className = 'nav-list';

    links.forEach((link) => {
      const isCurrent =
        link.href === '#home' || link.href === '/'
          ? currentPath === '/' || currentPath === '#home'
          : currentPath === link.href || currentPath.startsWith(link.href);

      const li = document.createElement('li');
      li.className = 'nav-menu-item';

      const a = document.createElement('a');
      a.className = 'nav-link';
      a.href = link.href;
      if (isCurrent) {
        a.setAttribute('aria-current', 'page');
      }

      const label = document.createElement('span');
      label.className = 'nav-label';
      label.textContent = link.label;
      a.appendChild(label);

      const svgNS = 'http://www.w3.org/2000/svg';
      const arrow = document.createElementNS(svgNS, 'svg');
      arrow.setAttribute('class', 'nav-arrow');
      arrow.setAttribute('viewBox', '0 0 24 24');
      arrow.setAttribute('fill', 'none');
      arrow.setAttribute('stroke', 'currentColor');
      arrow.setAttribute('stroke-width', '2');
      arrow.setAttribute('stroke-linecap', 'round');
      arrow.setAttribute('stroke-linejoin', 'round');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.innerHTML = '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>';
      a.appendChild(arrow);

      li.appendChild(a);
      ul.appendChild(li);
    });

    nav.appendChild(ul);
    panel.appendChild(nav);
    headerContainer.appendChild(panel);
  }

  const siteLogo = headerContainer.querySelector<HTMLElement>('.site-logo');
  const toggleBtn = headerContainer.querySelector<HTMLButtonElement>('.nav-toggle');
  if (!toggleBtn) {
    throw new Error('Nav toggle button (.nav-toggle) not found in header container');
  }
  const btn: HTMLButtonElement = toggleBtn;
  const p: HTMLElement = panel;

  const lineTop = btn.querySelector<HTMLElement>('.line-top');
  const lineBottom = btn.querySelector<HTMLElement>('.line-bottom');
  const navList = p.querySelector<HTMLElement>('.nav-list');
  const linkItems = Array.from(p.querySelectorAll<HTMLElement>('.nav-menu-item'));
  const linkElements = Array.from(p.querySelectorAll<HTMLAnchorElement>('.nav-link'));

  // Initial panel state: fully positioned at inset: 0, clipped to 0px at top-right corner
  p.style.clipPath = 'circle(0px at 100% 0%)';
  (p.style as unknown as { webkitClipPath?: string }).webkitClipPath = 'circle(0px at 100% 0%)';
  gsap.set(p, { visibility: 'hidden' });

  // Initial link state: starting at y = +30px, autoAlpha = 0
  gsap.set(linkItems, { y: NAV_ANIM.linkOffsetY, autoAlpha: 0, force3D: true });

  if (lineTop && lineBottom) {
    gsap.set(lineTop, { y: -4, rotate: 0 });
    gsap.set(lineBottom, { y: 4, rotate: 0 });
  }

  let isOpen = false;
  let pendingNavigation: string | null = null;
  let tl: gsap.core.Timeline | null = null;

  function computeRadius(): number {
    if (typeof window === 'undefined') return 2000;
    return Math.hypot(window.innerWidth, window.innerHeight) + 2;
  }

  function getElementDistance(el: HTMLElement): number {
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = window.innerWidth - cx;
    const dy = cy;
    return Math.hypot(dx, dy);
  }

  let logoDist = 0;
  let btnDist = 0;

  function updateDistances(): void {
    if (siteLogo) logoDist = getElementDistance(siteLogo);
    if (btn) btnDist = getElementDistance(btn);
  }

  function updateHeaderColors(currentRadius: number): void {
    if (siteLogo) {
      const isCovered = currentRadius >= logoDist;
      siteLogo.classList.toggle('is-inverted', isCovered);
      siteLogo.setAttribute('data-nav-covered', isCovered ? 'true' : 'false');
    }
    if (btn) {
      const isCovered = currentRadius >= btnDist;
      btn.classList.toggle('is-inverted', isCovered);
      btn.setAttribute('data-nav-covered', isCovered ? 'true' : 'false');
    }
  }

  function buildTimeline(): gsap.core.Timeline {
    updateDistances();
    const maxR = computeRadius();
    const circleState = { radius: 0 };

    const timeline = gsap.timeline({
      paused: true,
      onStart: () => {
        navList?.classList.remove('is-ready');
        p.style.willChange = 'clip-path';
        p.style.visibility = 'visible';
        p.style.pointerEvents = 'auto';
        p.setAttribute('aria-hidden', 'false');
        btn.setAttribute('aria-expanded', 'true');
        btn.setAttribute('aria-label', 'Close navigation menu');
        document.body.style.overflow = 'hidden';
        onOpenHook?.();
      },
      onComplete: () => {
        p.style.willChange = 'auto';
        navList?.classList.add('is-ready');
        // Set initial focus to first link for accessibility if keyboard focused
        const firstLink = linkElements[0];
        if (firstLink && document.activeElement === btn) {
          firstLink.focus();
        }
      },
      onReverseComplete: () => {
        navList?.classList.remove('is-ready');
        p.style.willChange = 'auto';
        p.style.visibility = 'hidden';
        p.style.pointerEvents = 'none';
        p.setAttribute('aria-hidden', 'true');
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-label', 'Open navigation menu');
        document.body.style.overflow = '';
        p.style.clipPath = 'circle(0px at 100% 0%)';
        (p.style as unknown as { webkitClipPath?: string }).webkitClipPath = 'circle(0px at 100% 0%)';
        updateHeaderColors(0);
        onCloseHook?.();

        if (pendingNavigation) {
          const dest = pendingNavigation;
          pendingNavigation = null;
          if (dest.startsWith('#')) {
            if (document.querySelector(dest)) {
              window.dispatchEvent(new CustomEvent('noesis:navigate-anchor', { detail: { href: dest } }));
            } else {
              window.location.href = `/${dest}`;
            }
          } else {
            window.location.href = dest;
          }
        }
      }
    });

    // Hamburger icon transforms to close "X"
    if (lineTop && lineBottom) {
      timeline.to(lineTop, { y: 0, rotate: 45, duration: 0.45, ease: 'power3.inOut' }, 0);
      timeline.to(lineBottom, { y: 0, rotate: -45, duration: 0.45, ease: 'power3.inOut' }, 0);
    }

    // Stage 1: Circular clip-path reveal from top-right corner (0 to R px)
    timeline.to(
      circleState,
      {
        radius: maxR,
        duration: NAV_ANIM.circleDuration,
        ease: NAV_ANIM.circleEase,
        onUpdate: () => {
          const path = `circle(${circleState.radius}px at 100% 0%)`;
          p.style.clipPath = path;
          (p.style as unknown as { webkitClipPath?: string }).webkitClipPath = path;
          updateHeaderColors(circleState.radius);
        }
      },
      0
    );

    // Stage 2: Links stagger in top to bottom from y = +30px to y = 0
    // Starts ONLY after Stage 1 has completely finished (zero overlap)
    timeline.to(
      linkItems,
      {
        y: 0,
        autoAlpha: 1,
        duration: NAV_ANIM.linkDuration,
        stagger: NAV_ANIM.linkStagger,
        ease: NAV_ANIM.linkEase,
        force3D: true
      },
      ">"
    );

    return timeline;
  }

  function getTimeline(): gsap.core.Timeline {
    if (!tl) {
      tl = buildTimeline();
    }
    return tl;
  }

  // Smoothness requirement: wait for document.fonts.ready so font metrics are stable before building
  if (typeof document !== 'undefined' && 'fonts' in document) {
    document.fonts.ready.then(() => {
      if (!tl) {
        tl = buildTimeline();
      }
    });
  } else {
    tl = buildTimeline();
  }

  // Handle window resize: recompute radius R and header element distances
  const handleResize = () => {
    updateDistances();
    if (!isOpen && !tl?.isActive()) {
      if (tl) {
        tl.kill();
        tl = buildTimeline();
      }
    } else if (isOpen) {
      const currentR = computeRadius();
      const path = `circle(${currentR}px at 100% 0%)`;
      p.style.clipPath = path;
      (p.style as unknown as { webkitClipPath?: string }).webkitClipPath = path;
      updateHeaderColors(currentR);
    }
  };
  window.addEventListener('resize', handleResize, { signal });

  function openMenu() {
    if (isOpen) return;
    const timeline = getTimeline();
    if (timeline.isActive()) return;

    isOpen = true;
    pendingNavigation = null;
    navList?.classList.remove('is-ready');
    p.style.willChange = 'clip-path';
    p.style.visibility = 'visible';
    p.style.pointerEvents = 'auto';
    p.setAttribute('aria-hidden', 'false');
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-label', 'Close navigation menu');
    document.body.style.overflow = 'hidden';
    onOpenHook?.();

    timeline.timeScale(1);
    timeline.play();
  }

  function closeMenu() {
    if (!isOpen) return;
    const timeline = getTimeline();

    isOpen = false;
    navList?.classList.remove('is-ready');
    p.style.willChange = 'clip-path';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Open navigation menu');

    timeline.timeScale(NAV_ANIM.closeTimeScale);
    timeline.reverse();
  }

  function toggle() {
    if (getTimeline().isActive()) return;
    if (isOpen) {
      closeMenu();
    } else {
      openMenu();
    }
  }

  const handleToggleClick = (e: MouseEvent) => {
    e.preventDefault();
    if (getTimeline().isActive()) return;
    if (isOpen) {
      closeMenu();
    } else {
      openMenu();
    }
  };
  btn.addEventListener('click', handleToggleClick, { signal });

  // Close on Esc and handle focus trap inside full-screen menu
  const handleKeyDown = (e: KeyboardEvent) => {
    if (!isOpen) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      closeMenu();
      btn.focus();
      return;
    }

    // Accessible focus trapping
    if (e.key === 'Tab') {
      const focusable = [btn, ...linkElements];
      const firstEl = focusable[0];
      const lastEl = focusable[focusable.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        }
      } else {
        if (document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    }
  };
  window.addEventListener('keydown', handleKeyDown, { signal });

  // Close on link click, then navigate once reverse finishes
  linkElements.forEach((link) => {
    const handleLinkClick = (e: MouseEvent) => {
      const href = link.getAttribute('href');
      if (!href) return;
      e.preventDefault();

      if (href.startsWith('#')) {
        if (document.querySelector(href)) {
          pendingNavigation = href;
          closeMenu();
        } else {
          pendingNavigation = `/${href}`;
          closeMenu();
        }
        return;
      }

      const normalizedHref = href.endsWith('/') ? href : `${href}/`;
      const normalizedPath = window.location.pathname.endsWith('/')
        ? window.location.pathname
        : `${window.location.pathname}/`;

      const isCurrentPage =
        href === '/'
          ? normalizedPath === '/' ||
          (window.location.pathname.endsWith('/index.html') &&
            !window.location.pathname.includes('/work/') &&
            !window.location.pathname.includes('/about/') &&
            !window.location.pathname.includes('/contact/'))
          : normalizedPath === normalizedHref;

      if (isCurrentPage) {
        closeMenu();
      } else {
        pendingNavigation = href;
        closeMenu();
      }
    };

    link.addEventListener('click', handleLinkClick, { signal });
  });

  return {
    open: openMenu,
    close: closeMenu,
    toggle,
    isOpen: () => isOpen,
    setHooks: (hooks) => {
      if (hooks.onOpen !== undefined) onOpenHook = hooks.onOpen;
      if (hooks.onClose !== undefined) onCloseHook = hooks.onClose;
    },
    destroy: () => {
      abortController.abort();
      if (activeAbortController === abortController) {
        activeAbortController = null;
      }
      if (tl) {
        tl.kill();
        tl = null;
      }
      if (p && p.parentElement) {
        p.parentElement.removeChild(p);
      }
      document.body.style.overflow = '';
    }
  };
}

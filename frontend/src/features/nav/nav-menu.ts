import gsap from 'gsap';
import './nav-menu.css';

export interface NavLink {
  label: string;
  href: string;
}

export const NAV_LINKS: NavLink[] = [
  { label: 'Home', href: '/' },
  { label: 'Work', href: '/work/' },
  { label: 'About', href: '/about/' },
  { label: 'Contact', href: '/contact/' }
];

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

export function initNavMenu(
  headerContainer: HTMLElement,
  options: NavMenuOptions = {}
): NavMenuController {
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
    ul.className = 'nav-menu-list';

    links.forEach((link) => {
      const isCurrent =
        link.href === '/'
          ? currentPath === '/' ||
            (currentPath.endsWith('/index.html') &&
              !currentPath.includes('/work/') &&
              !currentPath.includes('/about/') &&
              !currentPath.includes('/contact/'))
          : currentPath === link.href || currentPath.startsWith(link.href);

      const li = document.createElement('li');
      li.className = 'nav-menu-item';

      const a = document.createElement('a');
      a.className = 'nav-menu-link';
      a.href = link.href;
      if (isCurrent) {
        a.setAttribute('aria-current', 'page');
      }

      // Overflow-hidden mask container
      const mask = document.createElement('span');
      mask.className = 'nav-link-mask';

      // Inner animated text
      const text = document.createElement('span');
      text.className = 'nav-link-text';
      text.textContent = link.label;

      mask.appendChild(text);
      a.appendChild(mask);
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
  const linkElements = Array.from(p.querySelectorAll<HTMLAnchorElement>('.nav-menu-link'));
  const linkTexts = Array.from(p.querySelectorAll<HTMLElement>('.nav-link-text'));

  // Initial panel state: fully positioned at inset: 0, clipped to 0px at top-right corner
  p.style.clipPath = 'circle(0px at 100% 0%)';
  (p.style as unknown as { webkitClipPath?: string }).webkitClipPath = 'circle(0px at 100% 0%)';
  gsap.set(p, { visibility: 'hidden' });

  // Initial link state: starting at y = +30px, autoAlpha = 0
  gsap.set(linkTexts, { y: NAV_ANIM.linkOffsetY, autoAlpha: 0, force3D: true });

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
        // Set initial focus to first link for accessibility if keyboard focused
        const firstLink = linkElements[0];
        if (firstLink && document.activeElement === btn) {
          firstLink.focus();
        }
      },
      onReverseComplete: () => {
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
        timeline.timeScale(1);
        onCloseHook?.();

        if (pendingNavigation) {
          const dest = pendingNavigation;
          pendingNavigation = null;
          window.location.href = dest;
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
      linkTexts,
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
    if (!isOpen) {
      if (tl) {
        tl.kill();
        tl = buildTimeline();
      }
    } else {
      const currentR = computeRadius();
      const path = `circle(${currentR}px at 100% 0%)`;
      p.style.clipPath = path;
      (p.style as unknown as { webkitClipPath?: string }).webkitClipPath = path;
      updateHeaderColors(currentR);
    }
  };
  window.addEventListener('resize', handleResize);

  function open() {
    const timeline = getTimeline();
    isOpen = true;
    pendingNavigation = null;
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

  function close() {
    const timeline = getTimeline();
    isOpen = false;
    p.style.willChange = 'clip-path';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Open navigation menu');

    timeline.timeScale(NAV_ANIM.closeTimeScale);
    timeline.reverse();
  }

  function toggle() {
    const timeline = getTimeline();
    // Prevent double-click glitches: let reverse/play interrupt cleanly
    if (timeline.isActive()) {
      if (timeline.reversed()) {
        open();
      } else {
        close();
      }
      return;
    }

    if (isOpen) {
      close();
    } else {
      open();
    }
  }

  const handleToggleClick = (e: MouseEvent) => {
    e.preventDefault();
    toggle();
  };
  btn.addEventListener('click', handleToggleClick);

  // Close on Esc and handle focus trap inside full-screen menu
  const handleKeyDown = (e: KeyboardEvent) => {
    if (!isOpen) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      close();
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
  window.addEventListener('keydown', handleKeyDown);

  // Close on link click, then navigate once reverse finishes
  const linkCleanupList: (() => void)[] = [];
  linkElements.forEach((link) => {
    const handleLinkClick = (e: MouseEvent) => {
      const href = link.getAttribute('href');
      if (!href) return;
      e.preventDefault();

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
        close();
      } else {
        pendingNavigation = href;
        close();
      }
    };

    link.addEventListener('click', handleLinkClick);
    linkCleanupList.push(() => link.removeEventListener('click', handleLinkClick));
  });

  return {
    open,
    close,
    toggle,
    isOpen: () => isOpen,
    setHooks: (hooks) => {
      if (hooks.onOpen !== undefined) onOpenHook = hooks.onOpen;
      if (hooks.onClose !== undefined) onCloseHook = hooks.onClose;
    },
    destroy: () => {
      btn.removeEventListener('click', handleToggleClick);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
      linkCleanupList.forEach((fn) => fn());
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

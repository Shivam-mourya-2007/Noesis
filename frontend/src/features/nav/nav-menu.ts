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
    ul.className = 'nav-list';

    const SVG_NS = 'http://www.w3.org/2000/svg';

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
      a.className = 'nav-link';
      a.href = link.href;
      if (isCurrent) {
        a.setAttribute('aria-current', 'page');
      }

      const label = document.createElement('span');
      label.className = 'nav-label';
      label.textContent = link.label;

      // Inline SVG arrow pointing RIGHT (rotates -45deg to point up-right on hover)
      const arrow = document.createElementNS(SVG_NS, 'svg');
      arrow.setAttribute('class', 'nav-arrow');
      arrow.setAttribute('viewBox', '0 0 24 24');
      arrow.setAttribute('fill', 'none');
      arrow.setAttribute('stroke', 'currentColor');
      arrow.setAttribute('stroke-width', '2');
      arrow.setAttribute('stroke-linecap', 'round');
      arrow.setAttribute('stroke-linejoin', 'round');
      arrow.setAttribute('aria-hidden', 'true');

      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', '4');
      line.setAttribute('y1', '12');
      line.setAttribute('x2', '20');
      line.setAttribute('y2', '12');

      const head = document.createElementNS(SVG_NS, 'polyline');
      head.setAttribute('points', '13 5 20 12 13 19');

      arrow.appendChild(line);
      arrow.appendChild(head);

      a.appendChild(label);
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
  const navList = p.querySelector<HTMLUListElement>('.nav-list');
  const linkItems = Array.from(p.querySelectorAll<HTMLLIElement>('.nav-menu-item'));
  const linkElements = Array.from(p.querySelectorAll<HTMLAnchorElement>('.nav-link'));

  // Initial panel state: fully positioned at inset: 0, clipped to 0px at top-right corner
  p.style.clipPath = 'circle(0px at 100% 0%)';
  (p.style as unknown as { webkitClipPath?: string }).webkitClipPath = 'circle(0px at 100% 0%)';
  gsap.set(p, { visibility: 'hidden' });

  // Initial link state: starting at y = +30px, autoAlpha = 0 on <li> entrance targets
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
        // Only set willChange here — all other open-state side-effects
        // are handled in open(). onStart fires on BOTH play() and reverse(),
        // so putting open-only logic here caused the menu to re-trigger open state on close.
        p.style.willChange = 'clip-path';
      },
      onComplete: () => {
        p.style.willChange = 'auto';
        navList?.classList.add('is-interactive');
        // Set initial focus to first link for accessibility if keyboard focused
        const firstLink = linkElements[0];
        if (firstLink && document.activeElement === btn) {
          firstLink.focus();
        }
      },
      onReverseComplete: () => {
        p.style.willChange = 'auto';
        navList?.classList.remove('is-interactive');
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
    if (isOpen) return;
    const timeline = getTimeline();
    updateDistances();
    isOpen = true;
    pendingNavigation = null;
    navList?.classList.remove('is-interactive');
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
    if (!isOpen) return;
    const timeline = getTimeline();
    isOpen = false;
    navList?.classList.remove('is-interactive');
    p.style.willChange = 'clip-path';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Open navigation menu');

    timeline.timeScale(NAV_ANIM.closeTimeScale);
    timeline.reverse();
  }

  function toggle() {
    const timeline = getTimeline();
    // Drop clicks while the timeline is mid-animation — never redirect to the opposite action
    if (timeline.isActive()) return;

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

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
      a.textContent = link.label;
      if (isCurrent) {
        a.setAttribute('aria-current', 'page');
      }

      li.appendChild(a);
      ul.appendChild(li);
    });

    nav.appendChild(ul);
    panel.appendChild(nav);
    headerContainer.appendChild(panel);
  }

  const toggleBtn = headerContainer.querySelector<HTMLButtonElement>('.nav-toggle');
  if (!toggleBtn) {
    throw new Error('Nav toggle button (.nav-toggle) not found in header container');
  }
  const btn: HTMLButtonElement = toggleBtn;
  const p: HTMLElement = panel;

  const lineTop = btn.querySelector<HTMLElement>('.line-top');
  const lineBottom = btn.querySelector<HTMLElement>('.line-bottom');
  const linkElements = Array.from(p.querySelectorAll<HTMLAnchorElement>('.nav-menu-link'));

  // Ensure initial static properties before timeline construction
  gsap.set(p, { xPercent: 100, visibility: 'hidden' });
  gsap.set(linkElements, { y: 40, opacity: 0 });
  if (lineTop && lineBottom) {
    gsap.set(lineTop, { y: -4, rotate: 0 });
    gsap.set(lineBottom, { y: 4, rotate: 0 });
  }

  let isOpen = false;
  let pendingNavigation: string | null = null;

  // Build ONE paused gsap.timeline() once at init
  const tl = gsap.timeline({
    paused: true,
    onStart: () => {
      p.style.willChange = 'transform';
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
      onCloseHook?.();

      if (pendingNavigation) {
        const dest = pendingNavigation;
        pendingNavigation = null;
        window.location.href = dest;
      }
    }
  });

  // 1. Hamburger icon transforms to close "X"
  if (lineTop && lineBottom) {
    tl.to(lineTop, { y: 0, rotate: 45, duration: 0.45, ease: 'power3.inOut' }, 0);
    tl.to(lineBottom, { y: 0, rotate: -45, duration: 0.45, ease: 'power3.inOut' }, 0);
  }

  // 2. Full-screen panel slides in from the right: xPercent 100 -> 0, duration 0.9s, ease "power4.inOut"
  tl.to(
    p,
    {
      xPercent: 0,
      duration: 0.9,
      ease: 'power4.inOut'
    },
    0
  );

  // 3. Links stagger in: y 40 -> 0, opacity 0 -> 1, stagger 0.08, ease "power3.out", starting about 0.35s in
  tl.to(
    linkElements,
    {
      y: 0,
      opacity: 1,
      duration: 0.55,
      stagger: 0.08,
      ease: 'power3.out'
    },
    0.35
  );

  function open() {
    isOpen = true;
    pendingNavigation = null;
    p.style.willChange = 'transform';
    p.style.visibility = 'visible';
    p.style.pointerEvents = 'auto';
    p.setAttribute('aria-hidden', 'false');
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-label', 'Close navigation menu');
    document.body.style.overflow = 'hidden';
    onOpenHook?.();
    tl.play();
  }

  function close() {
    isOpen = false;
    p.style.willChange = 'transform';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Open navigation menu');
    tl.reverse();
  }

  function toggle() {
    // Prevent double-click glitches: let reverse/play interrupt cleanly
    if (tl.isActive()) {
      if (tl.reversed()) {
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
      linkCleanupList.forEach((fn) => fn());
      tl.kill();
      if (p && p.parentElement) {
        p.parentElement.removeChild(p);
      }
      document.body.style.overflow = '';
    }
  };
}

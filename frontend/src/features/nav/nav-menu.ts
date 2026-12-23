import './nav-menu.css';
import homeContent from '../../../content/home.json';

export interface NavLink {
  label: string;
  href: string;
}

export const NAV_LINKS: NavLink[] = homeContent.navLinks;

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
  const linkElements = Array.from(p.querySelectorAll<HTMLAnchorElement>('.nav-link'));

  p.style.visibility = 'hidden';
  p.style.pointerEvents = 'none';

  let isOpen = false;
  let pendingNavigation: string | null = null;

  function setToggleIcon(open: boolean): void {
    if (lineTop) {
      lineTop.style.transform = open ? 'translateY(0) rotate(45deg)' : 'translateY(-4px)';
    }
    if (lineBottom) {
      lineBottom.style.transform = open ? 'translateY(0) rotate(-45deg)' : 'translateY(4px)';
    }
  }

  function updateHeaderColors(covered: boolean): void {
    if (siteLogo) {
      siteLogo.classList.toggle('is-inverted', covered);
      siteLogo.setAttribute('data-nav-covered', covered ? 'true' : 'false');
    }
    if (btn) {
      btn.classList.toggle('is-inverted', covered);
      btn.setAttribute('data-nav-covered', covered ? 'true' : 'false');
    }
  }

  setToggleIcon(false);

  const handleResize = () => {
    if (isOpen && window.innerWidth >= 1140) {
      closeMenu();
    }
  };
  window.addEventListener('resize', handleResize, { signal });

  function openMenu() {
    if (isOpen) return;

    isOpen = true;
    pendingNavigation = null;
    p.style.visibility = 'visible';
    p.style.pointerEvents = 'auto';
    p.setAttribute('aria-hidden', 'false');
    navList?.classList.add('is-ready');
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-label', 'Close navigation menu');
    document.body.style.overflow = 'hidden';
    setToggleIcon(true);
    updateHeaderColors(true);
    onOpenHook?.();

    const firstLink = linkElements[0];
    if (firstLink && document.activeElement === btn) {
      firstLink.focus();
    }
  }

  function closeMenu() {
    if (!isOpen) return;

    isOpen = false;
    navList?.classList.remove('is-ready');
    p.style.visibility = 'hidden';
    p.style.pointerEvents = 'none';
    p.setAttribute('aria-hidden', 'true');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Open navigation menu');
    document.body.style.overflow = '';
    setToggleIcon(false);
    updateHeaderColors(false);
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

  function toggle() {
    if (isOpen) {
      closeMenu();
    } else {
      openMenu();
    }
  }

  const handleToggleClick = (e: MouseEvent) => {
    e.preventDefault();
    toggle();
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
      if (p && p.parentElement) {
        p.parentElement.removeChild(p);
      }
      document.body.style.overflow = '';
    }
  };
}

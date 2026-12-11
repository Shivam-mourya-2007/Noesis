import './header.css';
import homeContent from '../../../content/home.json';
import {
  initNavMenu,
  NAV_LINKS,
  type NavLink,
  type NavMenuOptions,
  type NavMenuController
} from '../../features/nav/nav-menu';

export { NAV_LINKS, type NavLink, type NavMenuOptions, type NavMenuController };

const DIAGONAL_ARROW_SVG = `<svg class="btn-arrow-diag" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 11.5 11.5 4.5"/><path d="M5.5 4.5h6v6"/></svg>`;

let activeNavMenu: NavMenuController | null = null;

export function getNavMenu(): NavMenuController | null {
  return activeNavMenu;
}

export function setActiveNavSection(sectionHash: string): void {
  const links = document.querySelectorAll<HTMLAnchorElement>('.header-pill-link');
  links.forEach((link) => {
    const href = link.getAttribute('href');
    if (href === sectionHash) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

function isLinkActive(href: string, currentPath: string): boolean {
  if (href === '#home' || href === '/') {
    return currentPath === '/' || currentPath === '#home';
  }
  return currentPath === href || currentPath.startsWith(href);
}

export interface RenderHeaderOptions extends NavMenuOptions {
  showHeader?: boolean;
  showScrollProgress?: boolean;
}

export function renderHeader(
  containerId = 'site-header',
  activePath?: string,
  options?: RenderHeaderOptions
): NavMenuController | null {
  const container = document.getElementById(containerId);
  if (!container) return null;

  if (activeNavMenu) {
    activeNavMenu.destroy();
    activeNavMenu = null;
  }

  const showHeader = options?.showHeader ?? true;
  const showScrollProgress = options?.showScrollProgress ?? true;

  if (!showHeader && !showScrollProgress) {
    container.innerHTML = '';
    return null;
  }

  const resolvedPath =
    activePath ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  const isHomePage = resolvedPath === '/' || resolvedPath === '#home';
  const links = options?.links ?? NAV_LINKS;
  const cta = homeContent.headerCta;

  const pillLinksHtml = links
    .map((l) => {
      const targetHref = !isHomePage && l.href.startsWith('#') ? `/${l.href}` : l.href;
      const current = isHomePage
        ? isLinkActive(l.href, resolvedPath)
        : isLinkActive(l.href.replace('#', '/'), resolvedPath);
      return `<li><a class="header-pill-link" href="${targetHref}"${
        current ? ' aria-current="page"' : ''
      }>${l.label}</a></li>`;
    })
    .join('');

  const ctaHref = !isHomePage && cta.href.startsWith('#') ? `/${cta.href}` : cta.href;

  const progressHtml = showScrollProgress
    ? `<div class="scroll-progress-bar" aria-hidden="true">
      <span class="scroll-progress-fill" id="scrollProgressFill"></span>
    </div>`
    : '';

  const headerHtml = showHeader
    ? `<header class="site-header" id="siteHeader">
      <a class="site-logo" href="${isHomePage ? '#home' : '/'}">NOESIS</a>
      <nav class="header-pill-nav" aria-label="Primary navigation">
        <ul class="header-pill-list">
          ${pillLinksHtml}
        </ul>
      </nav>
      <div class="header-actions">
        <a class="header-cta pill-btn pill-btn--solid" href="${ctaHref}">
          <span>${cta.label}</span>
          ${DIAGONAL_ARROW_SVG}
        </a>
        <button class="nav-toggle" id="nav-toggle" aria-label="Open navigation menu" aria-expanded="false" aria-controls="nav-menu-panel">
          <span class="nav-toggle-icon" aria-hidden="true">
            <span class="nav-toggle-line line-top"></span>
            <span class="nav-toggle-line line-bottom"></span>
          </span>
        </button>
      </div>
    </header>`
    : '';

  container.innerHTML = `${progressHtml}\n${headerHtml}`.trim();

  if (!showHeader) {
    return null;
  }

  activeNavMenu = initNavMenu(container, {
    activePath: resolvedPath,
    ...options
  });

  return activeNavMenu;
}

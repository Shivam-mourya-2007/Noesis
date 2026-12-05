import './header.css';
import {
  initNavMenu,
  NAV_LINKS,
  type NavLink,
  type NavMenuOptions,
  type NavMenuController
} from '../../features/nav/nav-menu';

export { NAV_LINKS, type NavLink, type NavMenuOptions, type NavMenuController };

export interface HeaderCta {
  label: string;
  href: string;
}

export interface HeaderOptions extends NavMenuOptions {
  desktopNav?: boolean;
  cta?: HeaderCta;
}

const DOUBLE_CHEVRON_SVG = `<svg class="btn-chevron" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 15 5-5-5-5"/><path d="m11 15 5-5-5-5"/></svg>`;

let activeNavMenu: NavMenuController | null = null;

export function getNavMenu(): NavMenuController | null {
  return activeNavMenu;
}

export function renderHeader(
  containerId = 'site-header',
  activePath?: string,
  options?: HeaderOptions
): NavMenuController | null {
  const container = document.getElementById(containerId);
  if (!container) return null;

  if (activeNavMenu) {
    activeNavMenu.destroy();
    activeNavMenu = null;
  }

  const links = options?.links ?? NAV_LINKS;
  const desktopLinksHtml = options?.desktopNav
    ? `<nav class="header-nav" aria-label="Primary navigation">
        <ul class="header-nav-list">
          ${links
            .filter((l) => l.href !== '/')
            .map((l) => `<li><a class="header-nav-link" href="${l.href}">${l.label}</a></li>`)
            .join('')}
        </ul>
      </nav>`
    : '';

  const cta = options?.cta;
  const ctaHtml =
    options?.desktopNav && cta
      ? `<a class="header-cta pill-btn pill-btn--outlined" href="${cta.href}">
          <span>${cta.label}</span>
          ${DOUBLE_CHEVRON_SVG}
        </a>`
      : '';

  container.innerHTML = `
    <header class="site-header${options?.desktopNav ? ' site-header--desktop-nav' : ''}">
      <a class="site-logo" href="/">NOESIS</a>
      ${desktopLinksHtml}
      <div class="header-actions">
        ${ctaHtml}
        <button class="nav-toggle" id="nav-toggle" aria-label="Open navigation menu" aria-expanded="false" aria-controls="nav-menu-panel">
          <span class="nav-toggle-icon" aria-hidden="true">
            <span class="nav-toggle-line line-top"></span>
            <span class="nav-toggle-line line-bottom"></span>
          </span>
        </button>
      </div>
    </header>
  `.trim();

  activeNavMenu = initNavMenu(container, {
    activePath,
    ...options
  });

  return activeNavMenu;
}

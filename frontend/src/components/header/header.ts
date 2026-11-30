import './header.css';
import {
  initNavMenu,
  NAV_LINKS,
  type NavLink,
  type NavMenuOptions,
  type NavMenuController
} from '../../features/nav/nav-menu';

export { NAV_LINKS, type NavLink, type NavMenuOptions, type NavMenuController };

let activeNavMenu: NavMenuController | null = null;

export function getNavMenu(): NavMenuController | null {
  return activeNavMenu;
}

export function renderHeader(
  containerId = 'site-header',
  activePath?: string,
  options?: NavMenuOptions
): NavMenuController | null {
  const container = document.getElementById(containerId);
  if (!container) return null;

  if (activeNavMenu) {
    activeNavMenu.destroy();
    activeNavMenu = null;
  }

  container.innerHTML = `
    <header class="site-header">
      <a class="site-logo" href="/">NOESIS</a>
      <button class="nav-toggle" id="nav-toggle" aria-label="Open navigation menu" aria-expanded="false" aria-controls="nav-menu-panel">
        <span class="nav-toggle-icon" aria-hidden="true">
          <span class="nav-toggle-line line-top"></span>
          <span class="nav-toggle-line line-bottom"></span>
        </span>
      </button>
    </header>
  `.trim();

  activeNavMenu = initNavMenu(container, {
    activePath,
    ...options
  });

  return activeNavMenu;
}

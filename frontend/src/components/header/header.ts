import './header.css';
import homeContent from '../../../content/home.json';
import noesisLogoUrl from '../../assets/noesis-logo.png';
import { WHATSAPP_URL } from '../../data/crowd-bubbles.data';
import { initWaterPills } from '../../features/services/water-pill';

export interface NavLink {
  label: string;
  href: string;
}

export const NAV_LINKS: NavLink[] = homeContent.navLinks;

const DIAGONAL_ARROW_SVG = `<svg class="btn-arrow-diag" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 11.5 11.5 4.5"/><path d="M5.5 4.5h6v6"/></svg>`;

let cleanupHeaderWater: (() => void) | null = null;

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

export interface RenderHeaderOptions {
  showHeader?: boolean;
  showScrollProgress?: boolean;
  links?: NavLink[];
}

export function renderHeader(
  containerId = 'site-header',
  activePath?: string,
  options?: RenderHeaderOptions
): void {
  const container = document.getElementById(containerId);
  if (!container) return;

  const showHeader = options?.showHeader ?? true;
  const showScrollProgress = options?.showScrollProgress ?? true;

  if (cleanupHeaderWater) {
    cleanupHeaderWater();
    cleanupHeaderWater = null;
  }

  if (!showHeader && !showScrollProgress) {
    container.innerHTML = '';
    return;
  }

  const resolvedPath =
    activePath ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  const isHomePage = resolvedPath === '/' || resolvedPath === '#home';
  const links = options?.links ?? NAV_LINKS;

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

  const progressHtml = showScrollProgress
    ? `<div class="scroll-progress-bar" aria-hidden="true">
      <span class="scroll-progress-fill" id="scrollProgressFill"></span>
    </div>`
    : '';

  const headerHtml = showHeader
    ? `<header class="site-header" id="siteHeader">
      <a class="site-logo" href="${isHomePage ? '#home' : '/'}" aria-label="NOESIS home">
        <img class="site-logo-img" src="${noesisLogoUrl}" alt="NOESIS" width="1600" height="342" decoding="async" />
      </a>
      <nav class="header-pill-nav" aria-label="Primary navigation">
        <ul class="header-pill-list">
          ${pillLinksHtml}
        </ul>
      </nav>
      <div class="header-actions">
        <a class="header-cta" href="${WHATSAPP_URL}" target="_blank" rel="noopener noreferrer">
          <span class="header-cta-water-back" aria-hidden="true"></span>
          <span class="header-cta-label">
            <span>CONTACT US</span>
            ${DIAGONAL_ARROW_SVG}
          </span>
          <span class="header-cta-water" aria-hidden="true">
            <span class="header-cta-label header-cta-label--dark">
              <span>CONTACT US</span>
              ${DIAGONAL_ARROW_SVG}
            </span>
          </span>
        </a>
      </div>
    </header>`
    : '';

  container.innerHTML = `${progressHtml}\n${headerHtml}`.trim();

  if (showHeader) {
    cleanupHeaderWater = initWaterPills(container, {
      selector: '.header-cta',
      frontSelector: '.header-cta-water',
      backSelector: '.header-cta-water-back',
      triggerOnFocus: true
    });
  }
}

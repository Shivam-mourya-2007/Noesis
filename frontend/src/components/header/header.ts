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

export function renderHeader(containerId = 'site-header', activePath?: string): void {
  const container = document.getElementById(containerId);
  if (!container) return;

  const current = activePath ?? (typeof window !== 'undefined' ? window.location.pathname : '/');

  const navHtml = NAV_LINKS.map((link) => {
    const isCurrent =
      link.href === '/'
        ? current === '/' || (current.endsWith('/index.html') && !current.includes('/work/') && !current.includes('/about/') && !current.includes('/contact/'))
        : current === link.href || current.startsWith(link.href);
    const ariaAttr = isCurrent ? ' aria-current="page"' : '';
    return `<a class="nav-link" href="${link.href}"${ariaAttr}>${link.label}</a>`;
  }).join('\n        ');

  container.innerHTML = `
    <header class="site-header">
      <a class="site-logo" href="/">NOESIS</a>
      <nav class="site-nav" aria-label="Main navigation">
        ${navHtml}
      </nav>
    </header>
  `.trim();
}


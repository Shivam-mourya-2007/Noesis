import '../../styles/tokens.css';
import '../../styles/fonts.css';
import '../../styles/base.css';
import '../../components/header/header.css';
import './about.css';
import { renderHeader } from '../../components/header/header';
import { initCustomCursor } from '../../features/cursor/cursor';

function initAboutPage(): void {
  renderHeader('site-header', '/about/');
  initCustomCursor();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAboutPage);
} else {
  initAboutPage();
}


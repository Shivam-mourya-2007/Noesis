import '../styles/tokens.css';
import '../styles/fonts.css';
import '../styles/base.css';
import '../components/header/header.css';
import './subpage.css';
import { renderHeader } from '../components/header/header';
import { initCustomCursor } from '../features/cursor/cursor';

function initSubpage(): void {
  const activePath = document.body.dataset.page || window.location.pathname;
  renderHeader('site-header', activePath);
  initCustomCursor();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initSubpage);
} else {
  initSubpage();
}

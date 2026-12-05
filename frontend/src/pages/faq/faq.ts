import '../../styles/tokens.css';
import '../../styles/fonts.css';
import '../../styles/base.css';
import '../../components/header/header.css';
import './faq.css';
import { renderHeader } from '../../components/header/header';
import { initCustomCursor } from '../../features/cursor/cursor';

function initFaqPage(): void {
  renderHeader('site-header', '/faq/');
  initCustomCursor();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initFaqPage);
} else {
  initFaqPage();
}

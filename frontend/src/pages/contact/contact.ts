import '../../styles/tokens.css';
import '../../styles/fonts.css';
import '../../styles/base.css';
import '../../components/header/header.css';
import './contact.css';
import { renderHeader } from '../../components/header/header';
import { initCustomCursor } from '../../features/cursor/cursor';

function initContactPage(): void {
  renderHeader('site-header', '/contact/');
  initCustomCursor();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initContactPage);
} else {
  initContactPage();
}


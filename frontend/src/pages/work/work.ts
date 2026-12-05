import '../../styles/tokens.css';
import '../../styles/fonts.css';
import '../../styles/base.css';
import '../../components/header/header.css';
import './work.css';
import { renderHeader } from '../../components/header/header';
import { initCustomCursor } from '../../features/cursor/cursor';

function initWorkPage(): void {
  renderHeader('site-header', '/work/');
  initCustomCursor();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initWorkPage);
} else {
  initWorkPage();
}


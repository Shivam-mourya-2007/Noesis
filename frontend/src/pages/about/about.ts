import '../../styles/tokens.css';
import '../../styles/fonts.css';
import '../../styles/base.css';
import '../../components/header/header.css';
import './about.css';
import { renderHeader } from '../../components/header/header';

function initAboutPage(): void {
  renderHeader('site-header', '/about/');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAboutPage);
} else {
  initAboutPage();
}


import '../../styles/tokens.css';
import '../../styles/fonts.css';
import '../../styles/base.css';
import '../../components/header/header.css';
import './contact.css';
import { renderHeader } from '../../components/header/header';

function initContactPage(): void {
  renderHeader('site-header', '/contact/');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initContactPage);
} else {
  initContactPage();
}


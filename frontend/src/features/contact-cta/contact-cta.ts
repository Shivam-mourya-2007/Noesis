import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import crowdSheetUrl from '../../assets/crowd/crowd-sheet.png';
import { createCrowdCanvas } from './crowd-canvas';
import { initCrowdBubbles, type CrowdBubblesController } from './crowd-bubbles';
import { NOESIS_CONTACT } from '../../data/crowd-bubbles.data';
import './contact-cta.css';

export interface ContactCtaLink {
  label: string;
  href: string;
}

export interface ContactCtaConfig {
  eyebrow: string;
  headlinePrefix: string;
  headlineUnderline: string;
  subtitle: string;
  primaryCta: ContactCtaLink;
  secondaryCta: ContactCtaLink;
}

export interface FooterConfig {
  wordmark: string;
  tagline: string;
  socialLabel: string;
  socialHref: string;
  email: string;
  navLabel: string;
  legalLabel: string;
  legalLinks: ContactCtaLink[];
}

export interface ContactSectionController {
  destroy: () => void;
}

export function initContactCta(
  contactConfig: ContactCtaConfig,
  footerConfig: FooterConfig,
  navLinks: ContactCtaLink[]
): ContactSectionController {
  const section = document.getElementById('contact');
  if (!section) {
    return { destroy: () => {} };
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Populate Contact copy
  const headlinePrefix = document.getElementById('contactHeadlinePrefix');
  const headlineUnderline = document.getElementById('contactHeadlineUnderline');
  const subtitle = document.getElementById('contactSubtitle');
  const primaryBtn = document.getElementById('contactPrimaryBtn') as HTMLAnchorElement | null;
  const primaryLabel = document.getElementById('contactPrimaryLabel');
  const secondaryBtn = document.getElementById('contactSecondaryBtn') as HTMLAnchorElement | null;
  const secondaryLabel = document.getElementById('contactSecondaryLabel');

  if (headlinePrefix) headlinePrefix.textContent = contactConfig.headlinePrefix;
  if (headlineUnderline) {
    const raw = contactConfig.headlineUnderline.trim();
    const lastSpace = raw.lastIndexOf(' ');
    if (lastSpace > 0) {
      headlineUnderline.textContent = '';
      headlineUnderline.appendChild(document.createTextNode(raw.slice(0, lastSpace + 1)));
      const serif = document.createElement('span');
      serif.className = 'heading-serif';
      serif.textContent = raw.slice(lastSpace + 1);
      headlineUnderline.appendChild(serif);
    } else {
      headlineUnderline.textContent = raw;
    }
  }
  if (subtitle) subtitle.textContent = contactConfig.subtitle;

  if (primaryBtn) primaryBtn.href = NOESIS_CONTACT.emailEnquiryHref;
  if (primaryLabel) primaryLabel.textContent = contactConfig.primaryCta.label;
  if (secondaryBtn) secondaryBtn.href = contactConfig.secondaryCta.href;
  if (secondaryLabel) secondaryLabel.textContent = contactConfig.secondaryCta.label;

  // Populate Footer
  const year = new Date().getFullYear();
  const footerLogo = document.getElementById('footerLogo');
  const footerTagline = document.getElementById('footerTagline');
  const footerSocial = document.getElementById('footerSocialLink') as HTMLAnchorElement | null;
  const footerEmail = document.getElementById('footerEmailLink') as HTMLAnchorElement | null;
  const footerNavLabel = document.getElementById('footerNavLabel');
  const footerNavList = document.getElementById('footerNavList');
  const footerLegalLabel = document.getElementById('footerLegalLabel');
  const footerLegalList = document.getElementById('footerLegalList');

  if (footerLogo) footerLogo.textContent = footerConfig.wordmark;
  if (footerTagline) footerTagline.textContent = `${footerConfig.tagline} — ${year}`;
  if (footerSocial) {
    footerSocial.textContent = footerConfig.socialLabel;
    footerSocial.href = NOESIS_CONTACT.instagramUrl;
  }
  if (footerEmail) {
    footerEmail.textContent = NOESIS_CONTACT.email;
    footerEmail.href = NOESIS_CONTACT.emailHref;
  }
  if (footerNavLabel) footerNavLabel.textContent = footerConfig.navLabel;
  if (footerNavList) {
    footerNavList.innerHTML = navLinks
      .map((l) => `<li><a class="footer-link" href="${l.href}">${l.label}</a></li>`)
      .join('');
  }
  if (footerLegalLabel) footerLegalLabel.textContent = footerConfig.legalLabel;
  if (footerLegalList) {
    footerLegalList.innerHTML = footerConfig.legalLinks
      .map((l) => `<li><a class="footer-link" href="${l.href}">${l.label}</a></li>`)
      .join('');
  }

  // Entrance + Underline Draw
  const underlinePath = document.getElementById('contactUnderlinePath') as SVGPathElement | null;
  let entranceTrigger: ScrollTrigger | null = null;
  let underlineTrigger: ScrollTrigger | null = null;

  if (reducedMotion) {
    if (underlinePath) underlinePath.style.strokeDashoffset = '0';
  } else {
    const items = gsap.utils.toArray<HTMLElement>(
      '#contactHeadline, #contactSubtitle, #contactCtaRow'
    );
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: 'top 76%',
        once: true
      }
    });
    tl.from(items, {
      y: 24,
      opacity: 0,
      duration: 0.55,
      stagger: 0.08,
      ease: 'power3.out'
    });
    entranceTrigger = tl.scrollTrigger ?? null;

    if (underlinePath) {
      const uTween = gsap.to(underlinePath, {
        strokeDashoffset: 0,
        duration: 0.85,
        ease: 'power2.out',
        delay: 0.25,
        scrollTrigger: {
          trigger: section,
          start: 'top 72%',
          once: true
        }
      });
      underlineTrigger = uTween.scrollTrigger ?? null;
    }
  }

  let isVisible = false;
  let isTabHidden = document.hidden;

  // Crowd canvas + interactive doodle speech bubbles
  const crowdCanvas = document.getElementById('contactCrowdCanvas') as HTMLCanvasElement | null;
  const crowdStage = section.querySelector('.contact-crowd-stage') as HTMLElement | null;
  const ctaRow = document.getElementById('contactCtaRow');

  const bubblesController: CrowdBubblesController | null =
    crowdStage && ctaRow
      ? initCrowdBubbles({
          section,
          crowdStage,
          ctaRow,
          onStartProject: () => {
            primaryBtn?.click();
          }
        })
      : null;

  const destroyCrowd = crowdCanvas
    ? createCrowdCanvas(crowdCanvas, {
        src: crowdSheetUrl,
        columns: 15,
        rows: 7,
        observeTarget: section,
        onFrontUpdate: (positions) => {
          bubblesController?.updateFrontPositions(positions);
        }
      })
    : () => {};

  function startEffects(): void {
    section?.classList.remove('is-offscreen');
  }

  function stopEffects(): void {
    section?.classList.add('is-offscreen');
  }

  function onVisibilityChange(): void {
    isTabHidden = document.hidden;
    if (isTabHidden) stopEffects();
    else if (isVisible) startEffects();
  }

  let io: IntersectionObserver | null = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? false;
        if (isVisible) startEffects();
        else stopEffects();
      },
      { threshold: 0.02 }
    );
    io.observe(section);
  } else {
    isVisible = true;
    startEffects();
  }

  document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    destroy: () => {
      stopEffects();
      bubblesController?.destroy();
      destroyCrowd();
      io?.disconnect();
      entranceTrigger?.kill();
      underlineTrigger?.kill();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  };
}

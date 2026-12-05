import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import crowdSheetUrl from '../../assets/crowd/crowd-sheet.png';
import { createCrowdCanvas } from './crowd-canvas';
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
  composer: {
    prefix: string;
    phrases: string[];
    ctaLabel: string;
    href: string;
  };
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
  const eyebrowText = document.getElementById('contactEyebrowText');
  const headlinePrefix = document.getElementById('contactHeadlinePrefix');
  const headlineUnderline = document.getElementById('contactHeadlineUnderline');
  const subtitle = document.getElementById('contactSubtitle');
  const primaryBtn = document.getElementById('contactPrimaryBtn') as HTMLAnchorElement | null;
  const primaryLabel = document.getElementById('contactPrimaryLabel');
  const secondaryBtn = document.getElementById('contactSecondaryBtn') as HTMLAnchorElement | null;
  const secondaryLabel = document.getElementById('contactSecondaryLabel');
  const composerPrefix = document.getElementById('composerPrefix');
  const typedEl = document.getElementById('composerTyped');
  const composerStart = document.getElementById('composerStartBtn') as HTMLAnchorElement | null;
  const composerStartLabel = document.getElementById('composerStartLabel');

  if (eyebrowText) eyebrowText.textContent = contactConfig.eyebrow;
  if (headlinePrefix) headlinePrefix.textContent = contactConfig.headlinePrefix;
  if (headlineUnderline) headlineUnderline.textContent = contactConfig.headlineUnderline;
  if (subtitle) subtitle.textContent = contactConfig.subtitle;

  if (primaryBtn) primaryBtn.href = contactConfig.primaryCta.href;
  if (primaryLabel) primaryLabel.textContent = contactConfig.primaryCta.label;
  if (secondaryBtn) secondaryBtn.href = contactConfig.secondaryCta.href;
  if (secondaryLabel) secondaryLabel.textContent = contactConfig.secondaryCta.label;

  if (composerPrefix) composerPrefix.textContent = contactConfig.composer.prefix;
  if (composerStart) composerStart.href = contactConfig.composer.href;
  if (composerStartLabel) composerStartLabel.textContent = contactConfig.composer.ctaLabel;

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
    footerSocial.href = footerConfig.socialHref;
  }
  if (footerEmail) {
    footerEmail.textContent = footerConfig.email;
    footerEmail.href = `mailto:${footerConfig.email}`;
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
      '#contactEyebrow, #contactHeadline, #contactSubtitle, #contactCtaRow, #contactComposer'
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

  // Typewriter loop
  const phrases = contactConfig.composer.phrases;
  let phraseIdx = 0;
  let charIdx = 0;
  let isDeleting = false;
  let typeTimer: number | null = null;
  let isVisible = false;
  let isTabHidden = document.hidden;

  if (typedEl) {
    typedEl.textContent = phrases[0] ?? '';
  }

  function scheduleTypewriter(delay: number): void {
    if (typeTimer !== null) {
      window.clearTimeout(typeTimer);
      typeTimer = null;
    }
    if (reducedMotion || !isVisible || isTabHidden || phrases.length === 0) return;
    typeTimer = window.setTimeout(stepTypewriter, delay);
  }

  function stepTypewriter(): void {
    if (!typedEl || reducedMotion || !isVisible || isTabHidden) return;
    const current = phrases[phraseIdx] ?? '';

    if (!isDeleting) {
      charIdx = Math.min(current.length, charIdx + 1);
      typedEl.textContent = current.slice(0, charIdx);
      if (charIdx >= current.length) {
        isDeleting = true;
        scheduleTypewriter(1400);
        return;
      }
      scheduleTypewriter(70);
    } else {
      charIdx = Math.max(0, charIdx - 1);
      typedEl.textContent = current.slice(0, charIdx);
      if (charIdx <= 0) {
        isDeleting = false;
        phraseIdx = (phraseIdx + 1) % phrases.length;
        scheduleTypewriter(300);
        return;
      }
      scheduleTypewriter(42);
    }
  }

  // Crowd canvas setup (Skiper39 / Open Peeps sprite sheet)
  const crowdCanvas = document.getElementById('contactCrowdCanvas') as HTMLCanvasElement | null;
  const destroyCrowd = crowdCanvas
    ? createCrowdCanvas(crowdCanvas, {
        src: crowdSheetUrl,
        columns: 15,
        rows: 7,
        observeTarget: section
      })
    : () => {};

  function startEffects(): void {
    section?.classList.remove('is-offscreen');
    if (reducedMotion) return;
    if (typeTimer === null && isVisible && !isTabHidden) {
      if (typedEl && !isDeleting && charIdx === 0) {
        typedEl.textContent = '';
      }
      scheduleTypewriter(400);
    }
  }

  function stopEffects(): void {
    section?.classList.add('is-offscreen');
    if (typeTimer !== null) {
      window.clearTimeout(typeTimer);
      typeTimer = null;
    }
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
      destroyCrowd();
      io?.disconnect();
      entranceTrigger?.kill();
      underlineTrigger?.kill();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  };
}

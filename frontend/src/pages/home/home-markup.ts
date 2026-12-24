  import type { HomeLayerKey } from './layers.config';

export function mountHomeLayers(
  homePageEl: HTMLElement,
  layers: Record<HomeLayerKey, boolean>
): void {
  const parts: string[] = [];

  if (layers.background) {
    parts.push(`
      <div class="home-bg-layer home-bg-image" id="homeBgImage" aria-hidden="true"></div>
      <div class="home-bg-layer home-bg-spotlight" id="homeBgSpotlight" aria-hidden="true"></div>
      <div class="home-bg-layer home-bg-readability" aria-hidden="true"></div>
    `);
  }

  if (layers.hero) {
    parts.push(`
      <div class="hero-backdrop" id="heroBackdrop" aria-hidden="true">
        <div class="hero-backdrop-grid"></div>
        <div class="hero-backdrop-rays"></div>
        <div class="hero-backdrop-glow"></div>
        <div class="hero-sparks">
          <span class="hero-spark hero-spark--cool" style="--sx:14%;--sy:22%;--sd:7s;--sdel:-1s;"></span>
          <span class="hero-spark hero-spark--cool" style="--sx:28%;--sy:38%;--sd:9s;--sdel:-4s;"></span>
          <span class="hero-spark hero-spark--warm" style="--sx:42%;--sy:18%;--sd:8s;--sdel:-2.5s;"></span>
          <span class="hero-spark hero-spark--cool" style="--sx:64%;--sy:28%;--sd:10s;--sdel:-6s;"></span>
          <span class="hero-spark hero-spark--cool" style="--sx:78%;--sy:44%;--sd:7.5s;--sdel:-3s;"></span>
          <span class="hero-spark hero-spark--warm" style="--sx:86%;--sy:24%;--sd:9.5s;--sdel:-5s;"></span>
          <span class="hero-spark hero-spark--cool hero-spark--desktop" style="--sx:19%;--sy:62%;--sd:8.5s;--sdel:-2s;"></span>
          <span class="hero-spark hero-spark--cool hero-spark--desktop" style="--sx:35%;--sy:56%;--sd:11s;--sdel:-7s;"></span>
          <span class="hero-spark hero-spark--warm hero-spark--desktop" style="--sx:52%;--sy:34%;--sd:8s;--sdel:-1.5s;"></span>
          <span class="hero-spark hero-spark--cool hero-spark--desktop" style="--sx:71%;--sy:64%;--sd:9s;--sdel:-4.5s;"></span>
          <span class="hero-spark hero-spark--cool hero-spark--desktop" style="--sx:46%;--sy:72%;--sd:10.5s;--sdel:-3.5s;"></span>
          <span class="hero-spark hero-spark--cool hero-spark--desktop" style="--sx:89%;--sy:58%;--sd:8.2s;--sdel:-6.2s;"></span>
        </div>
        <div class="hero-backdrop-fade"></div>
      </div>
    `);
  }

  if (layers.ribbon) {
    parts.push(`<div class="home-ribbon-container" id="homeRibbonContainer" aria-hidden="true"></div>`);
  }

  if (layers.header || layers.scrollProgress) {
    parts.push(`<div id="site-header"></div>`);
  }

  const mainSections: string[] = [];

  if (layers.hero) {
    mainSections.push(`
      <!-- 1. HOME HERO -->
      <section class="home-hero" id="home" aria-label="Home">
        <div class="hero-center-emblem" id="heroCenterEmblem" aria-hidden="true">
          <div class="hero-emblem-glow"></div>
          <img class="hero-emblem-logo" id="heroEmblemLogo" alt="" decoding="async" />
        </div>
        <div class="hero-main">
          <div class="hero-bottom-left">
            <p class="hero-eyebrow" id="heroBadge">
              <span class="hero-eyebrow-line" aria-hidden="true"></span>
              <span class="hero-eyebrow-text" id="heroBadgeText">POST-PRODUCTION STUDIO &mdash; EST. 2026</span>
            </p>
            <h1 class="hero-headline">
              <span class="hero-line-1" id="heroLine1">Every frame</span>
              <span class="hero-line-2" id="heroLine2">earns its place.</span>
            </h1>
          </div>
          <div class="hero-bottom-right">
            <p class="hero-subtitle" id="heroSubtitle">We edit ads, podcasts, reels and documentaries for brands and creators who care how their work feels. Fast turnarounds, no shortcuts. Send us the footage. We'll find the story.</p>
            <div class="hero-cta-group" id="heroCtaGroup">
              <a class="pill-btn pill-btn--solid" id="heroPrimaryCta" href="#contact" target="_blank" rel="noopener noreferrer">
                <span id="heroPrimaryCtaLabel">Contact us</span>
              </a>
              <a class="pill-btn pill-btn--outlined hero-cta-projects" id="heroSecondaryCta" href="#portfolio">
                <span id="heroSecondaryCtaLabel">View our projects</span>
              </a>
            </div>
          </div>
        </div>
        <div class="hero-bottom">
          <div class="hero-scroll-cue" id="heroScrollCue" aria-hidden="true">
            <span class="hero-scroll-label" id="heroScrollLabel">SCROLL</span>
            <span class="hero-scroll-line"></span>
          </div>
          <div class="hero-stats" id="heroStats" aria-label="Agency statistics"></div>
        </div>
      </section>
    `);
  }

  if (layers.services) {
    mainSections.push(`
      <!-- 1. SERVICES -->
      <section class="site-section services-section" id="services" aria-labelledby="servicesHeading">
        <div class="section-inner">
          <div class="services-glance" id="servicesGlance"></div>
          <div class="services-rows" id="servicesRows"></div>
        </div>
      </section>
    `);
  }

  if (layers.portfolio) {
    mainSections.push(`
      <!-- 2. PORTFOLIO -->
      <section class="site-section portfolio-section" id="portfolio" aria-labelledby="portfolioHeading">
        <div class="portfolio-pin" id="portfolioPin">
          <div class="section-inner portfolio-header-row">
            <div class="section-header reveal-group">
              <p class="section-eyebrow" id="portfolioEyebrow">02 / PORTFOLIO</p>
              <h2 class="section-heading mask-reveal" id="portfolioHeading">SELECTED WORK</h2>
            </div>
            <div class="portfolio-meta">
              <span class="portfolio-counter" id="portfolioCounter" aria-live="polite">01 / 06</span>
              <div class="portfolio-progress-bar" aria-hidden="true">
                <span class="portfolio-progress-fill" id="portfolioProgressFill"></span>
              </div>
            </div>
          </div>
          <div class="portfolio-viewport" id="portfolioViewport">
            <div class="portfolio-track" id="portfolioTrack"></div>
          </div>
        </div>
      </section>
    `);
  }

  if (layers.about) {
    mainSections.push(`
      <!-- 3. ABOUT -->
      <section class="site-section about-section" id="about" aria-labelledby="aboutHeading">
        <div class="about-manifesto-pin" id="aboutManifestoPin">
          <div class="section-inner">
            <div class="section-header reveal-group">
              <p class="section-eyebrow" id="aboutEyebrow">03 / ABOUT</p>
              <h2 class="section-heading mask-reveal" id="aboutHeading">THE CRAFT</h2>
            </div>
            <div class="manifesto-wrap">
              <p class="sr-only" id="manifestoSrText"></p>
              <p class="manifesto-text" id="manifestoVisual" aria-hidden="true"></p>
            </div>
          </div>
        </div>
        <div class="about-process" id="aboutProcess">
          <div class="section-inner about-process-grid">
            <div class="about-process-steps">
              <div class="process-timeline" id="processTimeline">
                <div class="process-line" aria-hidden="true">
                  <span class="process-line-fill" id="processLineFill"></span>
                </div>
                <ol class="process-list" id="processList"></ol>
              </div>
            </div>
          </div>
        </div>
      </section>
    `);
  }

  if (layers.testimonials) {
    mainSections.push(`
      <!-- 4. TESTIMONIALS -->
      <section class="site-section testimonials-section" id="testimonials" aria-labelledby="testimonialsHeading">
        <div class="section-inner">
          <div class="section-header reveal-group">
            <p class="section-eyebrow" id="testimonialsEyebrow">04 / TESTIMONIALS</p>
            <h2 class="section-heading mask-reveal" id="testimonialsHeading">CLIENT VOICES</h2>
          </div>
          <div class="testimonials-grid" id="testimonialsGrid"></div>
        </div>
      </section>
    `);
  }

  if (layers.faq) {
    mainSections.push(`
      <!-- 5. FAQ -->
      <section class="site-section faq-section" id="faq" aria-labelledby="faqHeading">
        <div class="section-inner" id="faqRoot"></div>
      </section>
    `);
  }

  if (layers.startProject) {
    mainSections.push(`
      <!-- 6. CONTACT -->
      <section class="site-section contact-section" id="contact" aria-labelledby="contactHeadline">
        <div class="contact-orb" aria-hidden="true"></div>
        <div class="contact-content">
          <h2 class="contact-headline" id="contactHeadline">
            <span id="contactHeadlinePrefix">READY TO TURN YOUR CONTENT INTO VIDEOS</span>
            <span class="contact-underline-wrap">
              <span id="contactHeadlineUnderline">THAT STAND OUT?</span>
              <svg class="contact-underline-svg" viewBox="0 0 520 22" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <linearGradient id="contactUnderlineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="var(--text-primary)" />
                    <stop offset="50%" stop-color="var(--text-secondary)" />
                    <stop offset="100%" stop-color="var(--text-primary)" />
                  </linearGradient>
                </defs>
                <path id="contactUnderlinePath" class="contact-underline-path" d="M 4 15 Q 260 2 516 14" stroke="url(#contactUnderlineGrad)" stroke-width="4" stroke-linecap="round" fill="none" pathLength="1" />
              </svg>
            </span>
          </h2>
          <p class="contact-subtitle" id="contactSubtitle">Drop your raw footage and references. Our editors shape the pacing, motion, sound, and color so every upload lands harder.</p>
          <div class="contact-cta-row" id="contactCtaRow">
            <a class="pill-btn contact-btn-primary" id="contactPrimaryBtn" href="mailto:hello@noesis-placeholder.example">
              <span id="contactPrimaryLabel">CONTACT US</span>
              <svg class="btn-arrow-right" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 8h10" />
                <path d="m9 4 4 4-4 4" />
              </svg>
              <span class="contact-btn-sheen" aria-hidden="true"></span>
            </a>
            <a class="pill-btn contact-btn-secondary" id="contactSecondaryBtn" href="#portfolio">
              <svg class="btn-play-icon" width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
                <polygon points="2,1 11,6 2,11" />
              </svg>
              <span id="contactSecondaryLabel">VIEW SELECTED CUTS</span>
            </a>
          </div>
          <div class="contact-cta-spacer" aria-hidden="true"></div>
        </div>
        <div class="contact-crowd-stage" aria-hidden="true">
          <canvas class="contact-crowd-canvas" id="contactCrowdCanvas" aria-hidden="true"></canvas>
        </div>
      </section>
    `);
  }

  if (mainSections.length > 0) {
    parts.push(`<main id="main">${mainSections.join('\n')}</main>`);
  }

  if (layers.footer) {
    parts.push(`
      <!-- FOOTER -->
      <footer class="site-footer" aria-label="Footer">
        <div class="section-inner footer-grid">
          <div class="footer-brand-col">
            <a class="site-logo footer-logo" id="footerLogo" href="#home">NOESIS</a>
            <p class="footer-tagline" id="footerTagline">NOESIS &bull; Editing Agency &mdash; 2026</p>
            <div class="footer-contact-links">
              <a class="footer-link" id="footerSocialLink" href="https://instagram.com/noesis-placeholder" target="_blank" rel="noopener noreferrer">Instagram</a>
              <a class="footer-link" id="footerEmailLink" href="mailto:hello@noesis-placeholder.example">hello@noesis-placeholder.example</a>
            </div>
          </div>
          <nav class="footer-nav-col" aria-label="Footer navigation">
            <p class="footer-col-label" id="footerNavLabel">NAVIGATION</p>
            <ul class="footer-nav-grid" id="footerNavList"></ul>
          </nav>
          <div class="footer-legal-col">
            <p class="footer-col-label" id="footerLegalLabel">LEGAL</p>
            <ul class="footer-legal-list" id="footerLegalList"></ul>
          </div>
        </div>
      </footer>
    `);
  }

  homePageEl.innerHTML = parts.join('\n').trim();
}

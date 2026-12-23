# NOESIS — Video Editing Agency Multi-Page Site

Modular, typed, and resilient multi-page site for NOESIS with an SVG viewBox zoom-through intro animation and Vite MPA architecture.

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run strict TypeScript type check
npm run typecheck

# Build for production
npm run build

# Preview production build
npm run preview

# Regenerate wordmark data from font
npm run wordmark
```

## Multi-Page Architecture (MPA)

NOESIS is built as a multi-page Vite application with individual HTML entry points:

- `/`: Home landing page with the full writing intro animation, forward zoom transition, and light home reveal.
- `/work/`: Selected video editing portfolio and project cuts.
- `/about/`: Agency philosophy, craft, and capabilities.
- `/contact/`: Inquiries and direct agency communication.

All non-home pages bypass the intro animation and immediately render the light layout with the shared responsive header component.

## Project Structure

```
noesis/
└── frontend/
    ├── index.html                   # Home entry point (preloader + intro + home)
    ├── work/index.html              # Multi-page via Vite MPA
    ├── about/index.html
    ├── services/index.html
    ├── faq/index.html
    ├── contact/index.html
    ├── dev/macbook/index.html       # Dev-only MacBook 3D viewer
    ├── public/                      # Static assets: favicon.png, apple-touch-icon.png, cursor/
    ├── content/
    │   └── home.json                # Home copy, navigation links, CTA labels, and stats
    ├── scripts/
    │   ├── build-wordmark.ts        # CLI tool extracting font outlines & generating brush masks
    │   ├── optimize-model.ts        # Optimizes MacBook GLB into src/assets/models/macbook.glb
    │   └── capture-posters.mjs      # Captures static MacBook poster WebPs
    ├── src/
    │   ├── pages/
    │   │   ├── home/                # home.ts, home-markup.ts, home.css, layers.config.ts
    │   │   ├── subpage.ts           # Shared entry for /work/, /about/, /services/, /faq/, /contact/
    │   │   └── subpage.css          # Shared sub-page layout styles
    │   ├── features/
    │   │   ├── intro/               # config/, data/, engine/, types.ts, intro.css
    │   │   ├── preloader/           # Preloader UI and asset loader
    │   │   ├── ribbon/              # Interactive WebGL particle ribbon
    │   │   ├── services/            # Services showcase and water-fill pills
    │   │   ├── about-process/       # Scroll-driven 3D MacBook process section
    │   │   ├── faq/                 # Category-tabbed FAQ accordion
    │   │   ├── contact-cta/         # Start a Project crowd canvas and speech bubbles
    │   │   ├── cursor/              # Custom chrome cursor and aura trail
    │   │   └── nav/                 # Responsive navigation menu
    │   ├── components/
    │   │   └── header/              # header.ts, header.css (shared site navigation)
    │   ├── data/
    │   │   ├── services.data.ts     # Services copy, YouTube IDs, and stats
    │   │   ├── testimonials.data.ts # Testimonials data
    │   │   ├── faq.data.ts          # FAQ categories and items
    │   │   └── crowd-bubbles.data.ts# Crowd speech bubble Q&A data
    │   ├── styles/
    │   │   ├── tokens.css           # Design tokens
    │   │   ├── fonts.css            # @font-face definitions
    │   │   └── base.css             # Reset, preloader states, shared buttons, and .sr-only
    │   ├── assets/                  # Fonts, logos, ribbon, crowd sheet, models, and posters
    │   └── vite-env.d.ts            # Client environment type definitions
    ├── vite.config.ts               # Vite configuration with MPA rollup inputs
    ├── tsconfig.json                # Strict TypeScript configuration
    └── package.json                 # Scripts and dependencies
```

## Content & Editable Data

- `frontend/content/home.json`: Home navigation links, hero headline/subtitle, CTA labels/links, and stats.
- `frontend/src/data/services.data.ts`: Services rows, YouTube IDs, tags, and at-a-glance stats.
- `frontend/src/data/testimonials.data.ts`: Client testimonials.
- `frontend/src/data/faq.data.ts`: FAQ categories and question/answer items.
- `frontend/src/data/crowd-bubbles.data.ts`: Interactive crowd speech bubble questions and answers.
- `frontend/public/`: Unbundled static assets served directly at root path (`/favicon.png`, `/apple-touch-icon.png`, `/cursor/`).

## Wordmark Generation Tooling

The offline wordmark builder extracts font contours and aligns brush polylines:

```bash
npm run wordmark
# or with a custom word:
npm run wordmark -- --word NEWWORD
```

- Input: `src/features/intro/config/brushes.json` and `src/assets/fonts/BlackOpsOne-Regular.ttf`.
- Output: `src/features/intro/data/noesis.wordmark.json`.

## Configuration & Tunables (`src/features/intro/config/intro.config.ts`)

- `DRAW_SPEED`: Reveal speed in font units per second (`8000`).
- `PEN_MOVE_SPEED`: Travel speed between strokes (`20000`).
- `PEN_MOVE_MIN` / `PEN_MOVE_MAX`: Clamped duration range for pen travel (`0.15s` - `0.35s`).
- `CURSOR_FADE_IN` / `CURSOR_HOLD`: Initial cursor entry timings (`0.3s`, `0.25s`).
- `HOLD_AFTER_WRITING`: Pause after completing the word before transition begins (`0.7s`).
- `PEN_DOWN_SCALE`: Cursor scale during active drawing (`0.92`).
- `SPEED_JITTER`: Hand-drawn speed variation per stroke (`±8%`).
- `ARROW_PX_DESKTOP` / `ARROW_PX_MOBILE`: Rendered cursor height in screen pixels (`40px` / `30px`).
- `MOBILE_BREAKPOINT`: Viewport width breakpoint (`600px`).
- `MAX_INTRO_SECONDS`: Watchdog safety limit (`15s`).
- `SESSION_KEY`: SessionStorage flag (`noesis:introSeen`).
- `ZOOM_END_SCALE`: Target exponential zoom factor (`80`).
- `ZOOM_DURATION`: Duration of the viewBox zoom (`1.3s`).
- `ZOOM_EASE`: GSAP ease for zoom (`power2.in`).
- `WHITEOUT_START` / `WHITEOUT_END`: Normalized progress window for whiteout reveal (`0.7` to `0.95`).
- `HOME_REVEAL_DURATION`: Fade-in duration for the site logo (`0.5s`).
- `LOGO_REVEAL_Y`: Initial Y offset for the site logo entrance (`-8px`).

## Dev & Testing Modes (Home Intro Only)

- `?transition`: Skips writing animation and immediately tests the hold + zoom-through + whiteout reveal.
- Press **T**: Instantly replays the transition only.
- `?debug`: Renders brush centerlines in red with dots at starting points.
- `?only=0`: Animates only the strokes of glyph index 0 ("N") and skips the transition.
- `?only=0,1`: Animates only glyphs 0 and 1 ("N" and "O").
- `?replay`: Ignores `sessionStorage` and replays intro on load.
- Press **R**: Replays the entire intro animation at any time.
- Press **Escape**, **Space**, or click/tap: Instantly skips to the white home page.
- Honors `prefers-reduced-motion: reduce` by jumping directly to the home page.

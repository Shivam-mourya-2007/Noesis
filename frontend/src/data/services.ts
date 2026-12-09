/**
 * Editable configuration for the "01 / SERVICES" section.
 *
 * - block: 'main' renders in the 4-row zig-zag showcase (01..04)
 * - block: 'shortsReels' renders in the horizontal Shorts & Reels sub-block below
 *
 * Update service titles, descriptions, YouTube URLs, aspect ratios,
 * tags, turnaround, creator credits, quotes, or metrics here without
 * touching component code.
 */

export type ServiceAspect = '16:9' | '9:16';
export type ServiceBlock = 'main' | 'shortsReels';

export interface ServiceMetrics {
  views?: string;
  likes?: string;
  subscribers?: string;
}

export interface ServiceItem {
  id: string;
  number: string;
  block: ServiceBlock;
  title: string;
  description: string;
  youtubeUrl: string;
  aspect: ServiceAspect;
  creatorName?: string;
  creatorUrl?: string;
  tags: string[];
  turnaround: string;
  quote?: string;
  metrics?: ServiceMetrics;
}

export const SERVICES_META = {
  eyebrow: '01 / SERVICES',
  heading: 'WHAT WE EDIT'
} as const;

export const SHORTS_REELS_META = {
  label: 'Shorts & Reels',
  description: 'Scroll-stopping short cuts built for feeds, hooks, and replay value.'
} as const;

/**
 * Extracts a YouTube video ID from watch, youtu.be, shorts, or embed URLs.
 */
export function extractYouTubeId(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';

  try {
    const parsed = new URL(trimmed);
    const vParam = parsed.searchParams.get('v');
    if (vParam) return vParam;

    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parsed.hostname.includes('youtu.be') && parts[0]) {
      return parts[0];
    }
    const markerIdx = parts.findIndex((p) => p === 'shorts' || p === 'embed');
    if (markerIdx !== -1 && parts[markerIdx + 1]) {
      return parts[markerIdx + 1];
    }
  } catch {
    const match = trimmed.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{6,})/);
    if (match?.[1]) return match[1];
  }

  return '';
}

export function getYouTubeThumbUrl(
  videoId: string,
  quality: 'maxresdefault' | 'hqdefault' = 'maxresdefault'
): string {
  return `https://img.youtube.com/vi/${videoId}/${quality}.jpg`;
}

export const SERVICES: readonly ServiceItem[] = [
  {
    id: 'long-form',
    number: '01',
    block: 'main',
    title: 'LONG-FORM',
    description:
      'Structured narrative cuts designed to sustain viewer attention across full-length episodes.',
    // PLACEHOLDER: mapped in order from provided YouTube URL list
    youtubeUrl: 'https://www.youtube.com/watch?v=1flCTwGxd20',
    aspect: '16:9',
    creatorName: '',
    creatorUrl: '',
    // PLACEHOLDER tags & turnaround
    tags: ['Narrative Pacing', 'Motion Graphics', 'Sound Design'],
    turnaround: '4–6 days',
    quote: '',
    metrics: {}
  },
  {
    id: 'podcasts',
    number: '02',
    block: 'main',
    title: 'PODCASTS',
    description: 'Multi-camera conversation edits with balanced audio and clean visual framing.',
    // PLACEHOLDER: mapped in order from provided YouTube URL list
    youtubeUrl: 'https://www.youtube.com/watch?v=1grNjZGguGY',
    aspect: '16:9',
    creatorName: '',
    creatorUrl: '',
    // PLACEHOLDER tags & turnaround
    tags: ['Multi-Cam Sync', 'Audio Mastering', 'Clip Extraction'],
    turnaround: '2–3 days',
    quote: '',
    metrics: {}
  },
  {
    id: 'business',
    number: '03',
    block: 'main',
    title: 'BUSINESS',
    description: 'Focused video assets that communicate brand positioning and product clarity.',
    // PLACEHOLDER: mapped in order from provided YouTube URL list
    youtubeUrl: 'https://www.youtube.com/watch?v=QeGBy0F0amQ',
    aspect: '16:9',
    creatorName: '',
    creatorUrl: '',
    // PLACEHOLDER tags & turnaround
    tags: ['Brand Story', 'UI Callouts', 'Color Grade'],
    turnaround: '3–5 days',
    quote: '',
    metrics: {}
  },
  {
    id: 'launch-films',
    number: '04',
    block: 'main',
    title: 'LAUNCH FILMS',
    description: 'Cohesive announcement edits crafted to introduce new releases and milestones.',
    // PLACEHOLDER: mapped in order from provided YouTube URL list
    youtubeUrl: 'https://www.youtube.com/watch?v=y81-bOLquXo',
    aspect: '16:9',
    creatorName: '',
    creatorUrl: '',
    // PLACEHOLDER tags & turnaround
    tags: ['Trailer Pacing', 'SFX Risers', 'Title Design'],
    turnaround: '5–7 days',
    quote: '',
    metrics: {}
  },
  {
    id: 'shorts',
    number: '05',
    block: 'shortsReels',
    title: 'SHORTS',
    description: 'Tight vertical edits built around clear visual hooks and brisk pacing.',
    // PLACEHOLDER: demo link is horizontal
    youtubeUrl: 'https://www.youtube.com/watch?v=5ncJkEgBT1g',
    // TODO: switch to '9:16' when replaced with a real vertical clip
    aspect: '16:9',
    creatorName: '',
    creatorUrl: '',
    // PLACEHOLDER tags & turnaround
    tags: ['Hook Framing', 'Captions', 'Rhythm Cuts'],
    turnaround: '24–48 hours',
    quote: '',
    metrics: {}
  },
  {
    id: 'reels',
    number: '06',
    block: 'shortsReels',
    title: 'REELS',
    description: 'Rhythm-driven short cuts tailored for social feeds and creator storytelling.',
    // PLACEHOLDER: demo link is horizontal
    youtubeUrl: 'https://www.youtube.com/watch?v=O3SN1oLY9jw',
    // TODO: switch to '9:16' when replaced with a real vertical clip
    aspect: '16:9',
    creatorName: '',
    creatorUrl: '',
    // PLACEHOLDER tags & turnaround
    tags: ['Cuts', 'Captions', 'Sound Design'],
    turnaround: '24–48 hours',
    quote: '',
    metrics: {}
  }
];

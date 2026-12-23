export interface TestimonialItem {
  name: string;
  role: string;
  quote: string;
  avatar?: string;
  videoUrl?: string;
}

export const TESTIMONIALS_META = {
  eyebrow: '04 / TESTIMONIALS',
  heading: 'CLIENT VOICES'
} as const;

/**
 * Placeholder testimonials — replace with real client quotes, roles/channels,
 * and optional avatar/videoUrl links before launch.
 */
export const TESTIMONIALS: TestimonialItem[] = [
  {
    name: 'Placeholder Client 01',
    role: 'Creator / YouTube Channel',
    quote:
      'Placeholder quote: NOESIS transformed our raw recordings into tightly paced episodes that keep viewers watching through the end.'
  },
  {
    name: 'Placeholder Client 02',
    role: 'Founder / Brand Ecosystem',
    quote:
      'Placeholder quote: Their editorial instinct for hooks, sound design, and visual rhythm elevated our entire launch campaign.'
  },
  {
    name: 'Placeholder Client 03',
    role: 'Host / Podcast Series',
    quote:
      'Placeholder quote: Every multi-cam episode and short-form cut lands on brand with zero friction in the review cycle.'
  }
];

/**
 * FAQ data configuration for the NOESIS website.
 *
 * HOW TO ADD A QUESTION OR CATEGORY:
 * 1. To add a question to an existing category, append `{ question: '...', answer: '...' }`
 *    to that category's `items` array below.
 * 2. To add a new category tab, append `{ id: 'unique-id', label: 'Tab Name', items: [...] }`
 *    to `FAQ_CATEGORIES`. Tabs and accordion cards are generated automatically.
 */

export interface FaqItem {
  question: string;
  answer: string;
}

export interface FaqCategory {
  id: string;
  label: string;
  items: FaqItem[];
}

export const FAQ_HEADER = {
  subtitle: "Let's answer some questions",
  heading: 'Frequently Asked Questions'
} as const;

export const FAQ_CATEGORIES: readonly FaqCategory[] = [
  {
    id: 'getting-started',
    label: 'Getting Started',
    items: [
      {
        question: 'How do we start a project with NOESIS?',
        answer:
          'Placeholder answer: Reach out via the contact section with your channel links, footage format, and goals so we can align on scope.'
      },
      {
        question: 'Do you support both recurring series and one-off projects?',
        answer:
          'Placeholder answer: We collaborate on ongoing content calendars as well as standalone launch films and campaign edits.'
      },
      {
        question: 'What do you need from us before editing begins?',
        answer: 'Demo answer: to be confirmed by the NOESIS team.'
      }
    ]
  },
  {
    id: 'footage-style',
    label: 'Footage & Style',
    items: [
      {
        question: 'What types of footage and formats do you accept?',
        answer:
          'Placeholder answer: We work with standard camera, screen-capture, and multi-track audio files shared through your preferred cloud drive.'
      },
      {
        question: 'Can you match an existing visual style or brand kit?',
        answer:
          'Placeholder answer: Yes, we follow your existing typography, color palette, and motion guidelines or help establish a consistent look.'
      },
      {
        question: 'Do you edit podcasts, Reels and long-form videos?',
        answer: 'Demo answer: to be confirmed by the NOESIS team.'
      }
    ]
  },
  {
    id: 'review-delivery',
    label: 'Review & Delivery',
    items: [
      {
        question: 'How does the review and feedback process work?',
        answer:
          'Placeholder answer: Each cut is shared for timestamped review so feedback stays clear and revisions remain focused.'
      },
      {
        question: 'How are final deliverables provided?',
        answer:
          'Placeholder answer: Mastered exports are delivered in the aspect ratios and specifications required for your publishing platforms.'
      },
      {
        question: 'How many revisions are included?',
        answer: 'Demo answer: to be confirmed by the NOESIS team.'
      }
    ]
  },
  {
    id: 'pricing-timelines',
    label: 'Pricing & Timelines',
    items: [
      {
        question: 'How is pricing decided?',
        answer: 'Demo answer: to be confirmed by the NOESIS team.'
      },
      {
        question: 'How long does an edit take?',
        answer: 'Demo answer: to be confirmed by the NOESIS team.'
      },
      {
        question: 'Do you take urgent projects?',
        answer: 'Demo answer: to be confirmed by the NOESIS team.'
      }
    ]
  }
];

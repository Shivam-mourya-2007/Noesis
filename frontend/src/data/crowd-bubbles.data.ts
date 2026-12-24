/**
 * Editable configuration for the interactive speech bubbles above the walking crowd
 * in the "Start a Project" (#contact) section.
 *
 * Update questions, answers, contact details, links, or cycle timing here
 * without touching component code.
 */

export interface BubbleTimingConfig {
  /** How long a question bubble stays visible before scaling out (ms). */
  visibleDurationMs: number;
  /** Minimum wait after a bubble scales out before the next one appears (ms). */
  pauseMinMs: number;
  /** Maximum wait after a bubble scales out before the next one appears (ms). */
  pauseMaxMs: number;
  /** Delay before resuming the bubble cycle after the user closes an answer (ms). */
  resumeAfterCloseMs: number;
}

export interface BubbleLinkItem {
  label: string;
  text: string;
  href: string;
  external?: boolean;
}

export interface BubbleContactPerson {
  heading: string;
  links: BubbleLinkItem[];
}

export interface LocationBubbleAnswer {
  kind: 'location';
  body: string;
}

export interface ConnectBubbleAnswer {
  kind: 'connect';
  links: BubbleLinkItem[];
  directContact: BubbleContactPerson;
  startProjectLabel: string;
}

export interface CrowdBubbleItem {
  id: 'where' | 'connect';
  question: string;
  ariaLabel: string;
  answer: LocationBubbleAnswer | ConnectBubbleAnswer;
}

export const NOESIS_CONTACT = {
  email: 'noesisedits@gmail.com',
  emailHref: 'mailto:noesisedits@gmail.com',
  emailEnquiryHref: 'mailto:noesisedits@gmail.com?subject=Video%20project%20enquiry',
  instagramHandle: '@noesisedits',
  instagramUrl: 'https://www.instagram.com/noesisedits/'
} as const;

/**
 * WhatsApp configuration (country code + number without "+" or spaces).
 * Change either value to update the wa.me link automatically.
 */
export const CROWD_BUBBLE_WHATSAPP = {
  countryCode: '91',
  number: '9307596221',
  display: '+91 93075 96221',
  defaultMessage:
    'Hi Hariom, I came across NOESIS and liked your editing work. I have a video project in mind and would love to discuss it. When would be a good time to chat?'
} as const;

export const WHATSAPP_URL = `https://wa.me/${CROWD_BUBBLE_WHATSAPP.countryCode}${CROWD_BUBBLE_WHATSAPP.number}?text=${encodeURIComponent(
  CROWD_BUBBLE_WHATSAPP.defaultMessage
)}`;

export const CROWD_BUBBLE_TIMING: BubbleTimingConfig = {
  visibleDurationMs: 4000,
  pauseMinMs: 1500,
  pauseMaxMs: 2000,
  resumeAfterCloseMs: 2000
};

export const CROWD_BUBBLES: readonly CrowdBubbleItem[] = [
  {
    id: 'where',
    question: 'Where is Noesis?',
    ariaLabel: 'Where is Noesis? Click to see location details',
    answer: {
      kind: 'location',
      body: 'Virar, Mumbai, Maharashtra, India. We work with creators and brands everywhere, fully remote.'
    }
  },
  {
    id: 'connect',
    question: 'How should I connect with Noesis?',
    ariaLabel: 'How should I connect with Noesis? Click to see contact options',
    answer: {
      kind: 'connect',
      links: [
        {
          label: 'Email',
          text: NOESIS_CONTACT.email,
          href: NOESIS_CONTACT.emailHref,
          external: false
        },
        {
          label: 'WhatsApp',
          text: CROWD_BUBBLE_WHATSAPP.display,
          href: WHATSAPP_URL,
          external: true
        },
        {
          label: 'Instagram',
          text: NOESIS_CONTACT.instagramHandle,
          href: NOESIS_CONTACT.instagramUrl,
          external: true
        }
      ],
      directContact: {
        heading: 'Talk to Hariom (client deals & outreach)',
        links: [
          {
            label: 'LinkedIn',
            text: 'Hariom Tiwari',
            href: 'https://www.linkedin.com/in/hariom-tiwari-6047b13a9/',
            external: true
          },
          {
            label: 'Email',
            text: 'hariom.pm.tiwari@gmail.com',
            href: 'mailto:hariom.pm.tiwari@gmail.com',
            external: false
          }
        ]
      },
      startProjectLabel: 'Start a Project'
    }
  }
];

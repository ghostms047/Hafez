/**
 * Application metadata. Creator information is configuration, not a user
 * profile field, and is never collected or sent anywhere.
 *
 * The Telegram handle below is the exact public username supplied by the
 * project owner (@Mah_S_5); change it only on the owner's instruction. If a
 * placeholder value containing YOUR_TELEGRAM_ID is ever set, Settings → About
 * shows a "Not configured" badge and disables the link instead of guessing.
 */
export const APP_INFO = {
  name: 'Hafez',
  productName: 'Hafez — Study Companion for Students',
  version: '1.0.0',
  creator: 'Ghost',
  telegramHandle: '@Mah_S_5',
  tagline: 'Study Companion for Students',
  copyright: `© ${new Date().getFullYear()} Ghost`,
  credits:
    'Built for students who want a quiet, dependable place to study. Designed and developed by Ghost. No telemetry, no accounts, no cloud.',
} as const;

export const TELEGRAM_CONFIGURED = !APP_INFO.telegramHandle.includes('YOUR_TELEGRAM_ID');

export const telegramUrl = (): string | null =>
  TELEGRAM_CONFIGURED
    ? `https://t.me/${APP_INFO.telegramHandle.replace(/^@/, '')}`
    : null;

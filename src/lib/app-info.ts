/**
 * Application metadata. Creator information is configuration, not a user
 * profile field, and is never collected or sent anywhere.
 *
 * The Telegram handle is a placeholder until the project owner supplies the
 * exact public username. Replace the value below (and nothing else) to enable
 * the link in Settings → About.
 */
export const APP_INFO = {
  name: 'Hafez',
  productName: 'Hafez — Study Companion for Students',
  version: '1.0.0',
  creator: 'Ghost',
  telegramHandle: '@YOUR_TELEGRAM_ID',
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

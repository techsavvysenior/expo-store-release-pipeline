import type { Check, Finding } from '../types';

/** App Store Connect field limits. Keywords share one 100 character field. */
export const APPLE_LIMITS = {
  title: 30,
  subtitle: 30,
  promoText: 170,
  description: 4000,
  releaseNotes: 4000,
  keywords: 100,
};
/** Google Play listing limits, and 500 characters of release notes per language. */
export const PLAY_LIMITS = { title: 30, shortDescription: 80, fullDescription: 4000, changelog: 500 };

function tooLong(
  store: 'App Store' | 'Google Play',
  locale: string,
  field: string,
  value: string | undefined,
  max: number,
): Finding | null {
  if (value === undefined || value.length <= max) return null;
  return {
    id: 'listing.too-long',
    severity: 'error',
    platform: store === 'App Store' ? 'ios' : 'android',
    message: `${store} ${locale} ${field} is ${value.length} characters, the limit is ${max}.`,
  };
}

export const storeListing: Check = ({ store }) => {
  const out: Finding[] = [];
  const push = (f: Finding | null) => f && out.push(f);

  if (!store.apple) {
    out.push({
      id: 'listing.apple-missing',
      severity: 'info',
      platform: 'ios',
      message: 'No store.config.json, so the App Store listing is edited by hand.',
      fix: 'Pull it once with eas metadata:pull and keep it in git.',
    });
  }
  for (const [locale, info] of Object.entries(store.apple ?? {})) {
    push(tooLong('App Store', locale, 'name', info.title, APPLE_LIMITS.title));
    push(tooLong('App Store', locale, 'subtitle', info.subtitle, APPLE_LIMITS.subtitle));
    push(tooLong('App Store', locale, 'promotional text', info.promoText, APPLE_LIMITS.promoText));
    push(tooLong('App Store', locale, 'description', info.description, APPLE_LIMITS.description));
    push(tooLong('App Store', locale, 'release notes', info.releaseNotes, APPLE_LIMITS.releaseNotes));
    push(tooLong('App Store', locale, 'keywords', info.keywords?.join(','), APPLE_LIMITS.keywords));
    if (!info.privacyPolicyUrl) {
      out.push({
        id: 'listing.privacy-url',
        severity: 'error',
        platform: 'ios',
        message: `App Store ${locale} has no privacy policy URL. Every app needs one.`,
      });
    }
  }

  const review = store.appleReview;
  if (store.apple && (!review?.email || !review.phone)) {
    out.push({
      id: 'listing.review-contact',
      severity: 'warning',
      platform: 'ios',
      message: 'App Review contact details are incomplete.',
      fix: 'Add apple.review email and phone so a reviewer can reach you instead of rejecting.',
    });
  }
  if (review?.demoRequired && !review.demoUsername) {
    out.push({
      id: 'listing.demo-account',
      severity: 'error',
      platform: 'ios',
      message:
        'A demo account is marked as required but none is provided. App Review rejects these under guideline 2.1.',
      fix: 'Add demoUsername and demoPassword through EAS secrets, never in git.',
    });
  }

  for (const [locale, listing] of Object.entries(store.play ?? {})) {
    push(tooLong('Google Play', locale, 'title', listing.title, PLAY_LIMITS.title));
    push(tooLong('Google Play', locale, 'short description', listing.shortDescription, PLAY_LIMITS.shortDescription));
    push(tooLong('Google Play', locale, 'full description', listing.fullDescription, PLAY_LIMITS.fullDescription));
    push(tooLong('Google Play', locale, 'release notes', listing.changelog, PLAY_LIMITS.changelog));
  }
  return out;
};

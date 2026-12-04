// Single source of truth for addresses. Moving to a custom domain later
// means changing the values here, nothing else.
export const SITE = {
  name: 'ספריית ההשקעות',
  tagline: 'סיכומים מוקלטים בעברית של ספרי ההשקעות, הכלכלה והעסקים החשובים',
  // Public origin of the site (no trailing slash)
  url: 'https://ae276.github.io',
  // Path the site is served under ('' at a domain root)
  base: '/investment-library',
  // Where audio and cover files are served from (Cloudflare R2)
  mediaBase: 'https://pub-a84d5c2b24fc4854975018d2fa1f6bcd.r2.dev',
  // Cloudflare Web Analytics token
  analyticsToken: '26e53e003a2c415584d83b22e2fc517b',
  // Estimated narration pace, used until real durations are stored per book
  wordsPerMinuteListening: 140,
  wordsPerMinuteReading: 220,
};

export const audioUrl = (file) => `${SITE.mediaBase}/audio/${file}`;
export const coverUrl = (file) => `${SITE.mediaBase}/covers/${file}`;

/**
 * WCAG contrast, shared by the store's save gate and the page's live badges.
 *
 * The page cannot import this module — its half is a browser bundle loaded
 * through the module loader — so `client.js` carries the same ~15 lines of
 * maths. That duplication is deliberate; the selftest asserts both halves
 * return the same ratio for fixed pairs, so the two cannot drift in silence.
 *
 * Only the normal-text threshold is defined: the studio designs pages and
 * slides, where body copy is the text that matters. Large-text AA (3:1) is a
 * looser rule and deliberately not offered.
 */

/** The AA contrast ratio for normal text. */
export const AA_NORMAL = 4.5;

/** One sRGB channel as a linear value, as WCAG relative luminance defines it. */
function linear(value) {
  const channel = value / 255;
  return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

/**
 * The three sRGB channels of a `#rrggbb` string.
 * @param {string} hex - a six-digit hex colour.
 * @returns {number[]|null} `[r, g, b]`, or null when the text is not a colour.
 */
export function hexChannels(hex) {
  if (typeof hex !== 'string') return null;
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const value = match[1];
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}

/**
 * WCAG relative luminance of a colour.
 * @param {string} hex - a six-digit hex colour.
 * @returns {number|null} 0..1, or null for text that is not a colour.
 */
export function luminance(hex) {
  const channels = hexChannels(hex);
  if (!channels) return null;
  const [r, g, b] = channels.map(linear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * The contrast ratio of two colours, lighter over darker.
 * @param {string} first - a six-digit hex colour.
 * @param {string} second - a six-digit hex colour.
 * @returns {number|null} 1..21, or null when either side is not a colour.
 */
export function contrastRatio(first, second) {
  const a = luminance(first);
  const b = luminance(second);
  if (a === null || b === null) return null;
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

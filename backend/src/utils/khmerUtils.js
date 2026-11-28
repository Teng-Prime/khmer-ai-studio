/**
 * Utilities for Khmer Unicode text processing, validation, and subtitle formatting.
 * Khmer Unicode block: U+1780 - U+17FF (plus Khmer Symbols U+19E0 - U+19FF)
 */

const KHMER_REGEX = /[\u1780-\u17FF]/;
const KHMER_GLOBAL_REGEX = /[\u1780-\u17FF]/g;

/**
 * Check if text contains Khmer Unicode characters (U+1780–U+17FF).
 * @param {string} text
 * @returns {boolean}
 */
function isKhmerText(text) {
  if (!text || typeof text !== 'string') return false;
  return KHMER_REGEX.test(text);
}

/**
 * Remove extra whitespace and normalize Khmer text (NFC normalization).
 * Preserves Khmer zero-width space (U+200B) where appropriate while collapsing spaces.
 * @param {string} text
 * @returns {string}
 */
function cleanKhmerText(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .normalize('NFC')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/**
 * Split Khmer text into sentences on Khmer full stop (។ / ៕) and standard punctuation.
 * @param {string} text
 * @returns {string[]}
 */
function splitKhmerSentences(text) {
  if (!text || typeof text !== 'string') return [];
  const parts = text
    .split(/(?<=[។៕!?])\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [text.trim()].filter(Boolean);
}

/**
 * Estimate TTS duration in seconds from Khmer character count and speaking speed.
 * Spoken Khmer averages ~11-13 characters (including vowel signs/subscripts) per second.
 * @param {string} text
 * @param {number} [speed=1.0]
 * @returns {number}
 */
function estimateKhmerDuration(text, speed = 1.0) {
  if (!text || typeof text !== 'string') return 0;
  const cleaned = cleanKhmerText(text);
  if (!cleaned) return 0;
  const charsPerSecond = 12 * (Number(speed) || 1.0);
  const baseDuration = cleaned.length / charsPerSecond;
  return Math.max(0.5, Number(baseDuration.toFixed(2)));
}

/**
 * Validate Khmer subtitle text (checks <= 2 lines and reasonable line length <= 45 chars).
 * @param {string} text
 * @returns {{ valid: boolean, lineCount: number, hasKhmer: boolean, warnings: string[] }}
 */
function validateKhmerSubtitle(text) {
  const warnings = [];
  if (!text || typeof text !== 'string' || !text.trim()) {
    return { valid: false, lineCount: 0, hasKhmer: false, warnings: ['Subtitle text is empty'] };
  }

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const hasKhmer = isKhmerText(text);

  if (!hasKhmer) {
    warnings.push('Text does not contain Khmer Unicode characters');
  }
  if (lines.length > 2) {
    warnings.push(`Subtitle has ${lines.length} lines (recommended <= 2 lines)`);
  }
  const longLines = lines.filter((l) => l.length > 48);
  if (longLines.length > 0) {
    warnings.push('One or more subtitle lines exceed 48 characters');
  }

  return {
    valid: hasKhmer && lines.length <= 2,
    lineCount: lines.length,
    hasKhmer,
    warnings,
  };
}

/**
 * Count Khmer characters in text.
 * @param {string} text
 * @returns {number}
 */
function countKhmerChars(text) {
  if (!text || typeof text !== 'string') return 0;
  const matches = text.match(KHMER_GLOBAL_REGEX);
  return matches ? matches.length : 0;
}

module.exports = {
  isKhmerText,
  cleanKhmerText,
  splitKhmerSentences,
  estimateKhmerDuration,
  validateKhmerSubtitle,
  countKhmerChars,
};

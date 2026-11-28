const { isKhmerText, cleanKhmerText } = require('../utils/khmerUtils');

class SubtitleService {
  /**
   * Convert seconds to SRT timestamp: "HH:MM:SS,mmm"
   * @param {number} seconds
   * @returns {string}
   */
  secondsToSRTTime(seconds) {
    const safeSec = Math.max(0, Number(seconds) || 0);
    const hrs = Math.floor(safeSec / 3600);
    const mins = Math.floor((safeSec % 3600) / 60);
    const secs = Math.floor(safeSec % 60);
    const ms = Math.round((safeSec - Math.floor(safeSec)) * 1000);

    const pad = (n, len = 2) => String(n).padStart(len, '0');
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(ms, 3)}`;
  }

  /**
   * Convert seconds to WebVTT timestamp: "HH:MM:SS.mmm"
   * @param {number} seconds
   * @returns {string}
   */
  secondsToVTTTime(seconds) {
    return this.secondsToSRTTime(seconds).replace(',', '.');
  }

  /**
   * Generate SRT subtitle content from dialogues.
   * @param {Array<{id?: number, start_time: number, end_time: number, khmer_text?: string, original_text?: string}>} dialogues
   * @returns {string}
   */
  generateSRT(dialogues = []) {
    const sorted = [...dialogues].sort((a, b) => Number(a.start_time) - Number(b.start_time));
    const blocks = [];

    sorted.forEach((d, idx) => {
      const text = (d.khmer_text || d.original_text || '').trim();
      if (!text) return;

      const start = this.secondsToSRTTime(d.start_time);
      const end = this.secondsToSRTTime(Math.max(Number(d.end_time), Number(d.start_time) + 0.2));
      blocks.push(`${blocks.length + 1}\n${start} --> ${end}\n${text}`);
    });

    return blocks.join('\n\n') + (blocks.length ? '\n' : '');
  }

  /**
   * Generate WebVTT subtitle content from dialogues.
   * @param {Array<{id?: number, start_time: number, end_time: number, khmer_text?: string, original_text?: string}>} dialogues
   * @returns {string}
   */
  generateVTT(dialogues = []) {
    const sorted = [...dialogues].sort((a, b) => Number(a.start_time) - Number(b.start_time));
    const blocks = ['WEBVTT\n'];

    sorted.forEach((d) => {
      const text = (d.khmer_text || d.original_text || '').trim();
      if (!text) return;

      const start = this.secondsToVTTTime(d.start_time);
      const end = this.secondsToVTTTime(Math.max(Number(d.end_time), Number(d.start_time) + 0.2));
      blocks.push(`${start} --> ${end}\n${text}`);
    });

    return blocks.join('\n\n') + '\n';
  }

  /**
   * Shift all dialogue timings by offset seconds (clamped >= 0).
   * @param {Array} dialogues
   * @param {number} offset
   * @returns {Array}
   */
  adjustTimings(dialogues = [], offset = 0) {
    const shift = Number(offset) || 0;
    return dialogues.map((d) => {
      const start = Math.max(0, Number(d.start_time) + shift);
      const end = Math.max(start + 0.1, Number(d.end_time) + shift);
      return {
        ...d,
        start_time: Number(start.toFixed(3)),
        end_time: Number(end.toFixed(3)),
      };
    });
  }

  /**
   * Check if text contains valid Khmer Unicode characters (U+1780–U+17FF).
   * @param {string} text
   * @returns {{ valid: boolean, cleaned: string }}
   */
  validateKhmerText(text) {
    const cleaned = cleanKhmerText(text);
    return {
      valid: isKhmerText(cleaned),
      cleaned,
    };
  }
}

module.exports = new SubtitleService();

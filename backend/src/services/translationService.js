const { query } = require('../config/database');
const { decrypt } = require('../utils/encryption');
const { cleanKhmerText } = require('../utils/khmerUtils');

const STYLE_DESCRIPTIONS = {
  natural: 'Natural everyday spoken Khmer dialogue (ភាសានិយាយធម្មជាតិ), fluid and authentic as heard in modern Khmer cinema.',
  professional: 'Polite, clear, well-structured Khmer suitable for documentaries, narration, and formal broadcasts.',
  casual: 'Relaxed, friendly colloquial Khmer with natural contractions and informal pronouns (ឯង, គ្នា, បង, អូន).',
  formal: 'Respectful, elevated Khmer using proper honorifics (លោក, អ្នកស្រី, សូម, ព្រះអង្គ/គាត់) for period or official scenes.',
  dramatic: 'Emotionally expressive, cinematic Khmer dialogue with strong rhythm and dramatic emphasis.',
};

class KhmerTranslationService {
  constructor() {
    this.TARGET_LANGUAGE = 'Khmer'; // HARDCODED - never change this
    this.model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    this.batchSize = 20;
  }

  /**
   * Resolve Gemini API key from environment or encrypted provider_settings table.
   * @returns {Promise<string>}
   */
  async getApiKey() {
    if (process.env.GEMINI_API_KEY) {
      return process.env.GEMINI_API_KEY;
    }
    try {
      const rows = await query(
        "SELECT api_key_encrypted FROM provider_settings WHERE provider_name = 'gemini' LIMIT 1"
      );
      if (rows[0]?.api_key_encrypted) {
        const decrypted = decrypt(rows[0].api_key_encrypted);
        if (decrypted) return decrypted;
      }
    } catch (_) {
      // fall through
    }
    throw new Error('Gemini API key not configured. Set GEMINI_API_KEY or configure it in Settings.');
  }

  /**
   * Build carefully crafted system prompt for natural Khmer movie translation.
   * @param {string} style
   * @param {object} context
   * @returns {string}
   */
  getSystemPrompt(style = 'natural', context = {}) {
    const styleGuide = STYLE_DESCRIPTIONS[style] || STYLE_DESCRIPTIONS.natural;
    const title = context.title || context.name || 'Untitled Movie';
    const genre = context.genre || 'General';
    const characters = Array.isArray(context.characters) && context.characters.length > 0
      ? context.characters.map((c) => `${c.name} (${c.gender || 'unknown'})`).join(', ')
      : 'Not specified';

    return `You are an expert Khmer (ភាសាខ្មែរ) movie dubbing & subtitle translator.
CRITICAL RULES:
1. Translate ONLY into ${this.TARGET_LANGUAGE} (Khmer Unicode script). NEVER output any other language.
2. Preserve character names (transliterate into natural Khmer script only when appropriate, or keep recognizable).
3. Maintain conversation context, emotional tone, and timing brevity so the Khmer line fits dubbing/subtitles.
4. Use natural spoken Khmer matching this style: ${styleGuide}
5. Adapt idioms and cultural expressions naturally into Khmer rather than translating word-for-word.

Examples of Natural vs Unnatural Khmer movie dialogue:
- "What are you doing here?"
  Unnatural: "តើអ្នកកំពុងធ្វើអ្វីនៅទីនេះ?"
  Natural: "ឯងមកធ្វើអីនៅទីនេះ?" (casual) / "អ្នកមកធ្វើអ្វីនៅទីនេះ?" (natural)
- "Don't worry, I've got your back."
  Unnatural: "កុំបារម្ភ ខ្ញុំមានខ្នងរបស់អ្នក។"
  Natural: "កុំភ័យអី មានខ្ញុំនៅទីនេះហើយ។"
- "I can't believe you did that!"
  Unnatural: "ខ្ញុំមិនអាចជឿថាអ្នកបានធ្វើដូច្នោះទេ!"
  Natural: "ខ្ញុំស្មានមិនដល់សោះថាឯងហ៊ានធ្វើបែបនេះ!"

Movie Context:
- Title: ${title}
- Genre: ${genre}
- Characters: ${characters}`;
  }

  /**
   * Call Gemini generateContent API.
   * @param {string} systemPrompt
   * @param {string} userPrompt
   * @returns {Promise<string>}
   */
  async callGemini(systemPrompt, userPrompt) {
    const apiKey = await this.getApiKey();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini API error (${response.status}): ${errText}`);
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error('Empty response from Gemini API');
    }
    return text;
  }

  /**
   * Translate segments in batches of 20 into Khmer.
   * @param {Array<{id: number|string, text: string, speaker?: string, start?: number, end?: number}>} segments
   * @param {string} [style='natural']
   * @param {object} [context={}]
   * @returns {Promise<Array<{id: number|string, khmer_text: string}>>}
   */
  async translateBatch(segments = [], style = 'natural', context = {}) {
    if (!Array.isArray(segments) || segments.length === 0) return [];

    const systemPrompt = this.getSystemPrompt(style, context);
    const results = [];

    for (let i = 0; i < segments.length; i += this.batchSize) {
      const batch = segments.slice(i, i + this.batchSize);
      const payload = batch.map((seg) => ({
        id: seg.id,
        speaker: seg.speaker || 'unknown',
        text: seg.text || seg.original_text || '',
      }));

      const userPrompt = `Translate the following movie dialogue lines into natural Khmer (${style} style).
Return a valid JSON array of objects with exact keys "id" and "khmer_text", preserving each item's "id".
Input:
${JSON.stringify(payload, null, 2)}`;

      const rawText = await this.callGemini(systemPrompt, userPrompt);
      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch (_) {
        const match = rawText.match(/\[[\s\S]*\]/);
        if (!match) throw new Error('Failed to parse Gemini JSON translation response');
        parsed = JSON.parse(match[0]);
      }

      if (!Array.isArray(parsed)) {
        throw new Error('Gemini translation response was not an array');
      }

      const byId = new Map(parsed.map((item) => [String(item.id), cleanKhmerText(item.khmer_text || '')]));
      for (const seg of batch) {
        results.push({
          id: seg.id,
          khmer_text: byId.get(String(seg.id)) || '',
        });
      }
    }

    return results;
  }

  /**
   * Translate a single line of text into Khmer.
   * @param {string} text
   * @param {string} [style='natural']
   * @param {string|object} [context='']
   * @returns {Promise<string>}
   */
  async translateSingle(text, style = 'natural', context = '') {
    if (!text || !text.trim()) return '';
    const ctxObj = typeof context === 'string' ? { title: context } : (context || {});
    const res = await this.translateBatch([{ id: 1, text }], style, ctxObj);
    return res[0]?.khmer_text || '';
  }
}

module.exports = new KhmerTranslationService();

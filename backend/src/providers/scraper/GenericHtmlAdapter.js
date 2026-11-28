const cheerio = require('cheerio');
const { BaseAdapter } = require('./BaseAdapter');
const { parseHlsMasterPlaylist } = require('./DirectMediaAdapter');

const VIDEO_URL_REGEX = /https?:\/\/[^\s"'<>\\]+?\.(?:mp4|webm|mov|m3u8|mpd)(?:\?[^\s"'<>\\]*)?/gi;
const DRM_KEYWORDS_REGEX = /widevine|fairplay|playready|com\.apple\.fps|eme-encrypted|requestMediaKeySystemAccess|SAMPLE-AES/i;
const CAPTCHA_REGEX = /g-recaptcha|h-captcha|cf-turnstile|captcha-delivery|verify you are human/i;

function inferFormat(urlStr) {
  const lower = (urlStr || '').toLowerCase().split('?')[0];
  if (lower.endsWith('.mp4')) return 'mp4';
  if (lower.endsWith('.webm')) return 'webm';
  if (lower.endsWith('.mov')) return 'mov';
  if (lower.endsWith('.m3u8')) return 'hls';
  if (lower.endsWith('.mpd')) return 'dash';
  return 'unknown';
}

class GenericHtmlAdapter extends BaseAdapter {
  constructor() {
    super({
      name: 'generic_html',
      displayName: 'Generic HTML & Playwright Adapter',
      domains: ['*'],
      detectionMethods: ['cheerio_dom', 'playwright_dynamic', 'json_ld', 'open_graph', 'hls_m3u8_parser'],
      downloadCapabilities: { mp4: true, webm: true, mov: true, hls: true, dash: false },
      requiresAuth: false,
    });
  }

  async fetchPageHtml(targetUrl, { headers = {}, useBrowser = false, log = () => {} }) {
    if (useBrowser) {
      try {
        const { chromium } = require('playwright');
        log('Launching headless Chromium via Playwright for dynamic DOM extraction...');
        const browser = await chromium.launch({ headless: true });
        try {
          const context = await browser.newContext({
            extraHTTPHeaders: headers,
            userAgent: headers['User-Agent'] || 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
          });
          const page = await context.newPage();
          const interceptedMedia = new Set();

          page.on('response', (resp) => {
            const u = resp.url();
            if (/\.(mp4|webm|mov|m3u8|mpd)(\?|$)/i.test(u)) {
              interceptedMedia.add(u);
            }
          });

          await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
          await page.waitForTimeout(2000);
          const html = await page.content();
          return { html, interceptedUrls: Array.from(interceptedMedia), status: 200 };
        } finally {
          await browser.close();
        }
      } catch (pwErr) {
        log(`Playwright browser unavailable (${pwErr.message.split('\n')[0]}). Falling back to HTTP fetch + Cheerio.`);
      }
    }

    const res = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; AIKhmerMovieStudio/1.0)',
        ...headers,
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    });

    const html = await res.text();
    return { html, interceptedUrls: [], status: res.status };
  }

  async extractSinglePage(pageUrl, context) {
    const { headers = {}, useBrowser = false, log = () => {} } = context;
    const { html, interceptedUrls, status } = await this.fetchPageHtml(pageUrl, { headers, useBrowser, log });

    if (status === 401 || status === 403) {
      return {
        videos: [],
        drmDetected: false,
        blockedReason: `Access denied (HTTP ${status}). Connect an authorized session/cookies if you have permission.`,
        nextPageUrl: null,
      };
    }

    if (CAPTCHA_REGEX.test(html)) {
      return {
        videos: [],
        drmDetected: false,
        blockedReason: 'CAPTCHA or anti-bot gate detected. Automated extraction stopped.',
        nextPageUrl: null,
      };
    }

    const drmDetected = DRM_KEYWORDS_REGEX.test(html);
    if (drmDetected) {
      log('Warning: DRM indicators (Widevine/FairPlay/PlayReady/EME) detected in page.');
    }

    const $ = cheerio.load(html);
    const pageTitle = $('meta[property="og:title"]').attr('content') || $('title').text().trim() || 'Untitled Page';
    const pageDesc = $('meta[property="og:description"]').attr('content') || $('meta[name="description"]').attr('content') || '';
    const pageThumb = $('meta[property="og:image"]').attr('content') || null;

    const foundMap = new Map();
    const addCandidate = (rawUrl, meta = {}) => {
      if (!rawUrl || rawUrl.startsWith('blob:') || rawUrl.startsWith('data:')) return;
      let resolved;
      try {
        resolved = new URL(rawUrl, pageUrl).toString();
      } catch (_) {
        return;
      }
      if (!foundMap.has(resolved)) {
        foundMap.set(resolved, {
          sourceUrl: resolved,
          title: meta.title || pageTitle,
          description: meta.description || pageDesc,
          thumbnailUrl: meta.thumbnailUrl || pageThumb,
          format: inferFormat(resolved),
        });
      }
    };

    // 1. HTML5 <video> and <source>
    $('video').each((_, el) => {
      const poster = $(el).attr('poster');
      const src = $(el).attr('src');
      if (src) addCandidate(src, { thumbnailUrl: poster || pageThumb });
      $(el).find('source').each((__, sEl) => {
        const sSrc = $(sEl).attr('src');
        if (sSrc) addCandidate(sSrc, { thumbnailUrl: poster || pageThumb });
      });
    });

    // 2. OpenGraph video tags
    ['og:video', 'og:video:url', 'og:video:secure_url'].forEach((prop) => {
      const val = $(`meta[property="${prop}"]`).attr('content');
      if (val) addCandidate(val);
    });

    // 3. JSON-LD VideoObject
    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        const parsed = JSON.parse($(el).html() || '{}');
        const items = Array.isArray(parsed) ? parsed : [parsed];
        for (const item of items) {
          if (item['@type'] === 'VideoObject' || item.contentUrl) {
            if (item.contentUrl) {
              addCandidate(item.contentUrl, {
                title: item.name || pageTitle,
                description: item.description || pageDesc,
                thumbnailUrl: Array.isArray(item.thumbnailUrl) ? item.thumbnailUrl[0] : (item.thumbnailUrl || pageThumb),
              });
            }
          }
        }
      } catch (_) {
        // ignore malformed JSON-LD
      }
    });

    // 4. Intercepted network URLs from Playwright
    for (const u of interceptedUrls) {
      addCandidate(u);
    }

    // 5. Raw HTML / inline script media URLs
    const matches = html.match(VIDEO_URL_REGEX) || [];
    for (const m of matches) {
      addCandidate(m);
    }

    // Parse HLS playlists for quality variants
    const videos = [];
    for (const item of foundMap.values()) {
      let qualities = [{ label: 'auto', width: 0, height: 0, url: item.sourceUrl, format: item.format }];
      let isDrm = drmDetected;
      let isDownloadable = item.format !== 'dash' && item.format !== 'unknown' && !drmDetected;
      let statusNote = drmDetected ? 'DRM protected page — download disabled' : null;

      if (item.format === 'hls') {
        try {
          const hls = await parseHlsMasterPlaylist(item.sourceUrl, headers);
          if (hls.qualities.length > 0) qualities = hls.qualities;
          if (hls.isDrm) {
            isDrm = true;
            isDownloadable = false;
            statusNote = hls.statusNote;
          }
        } catch (_) {
          // keep default HLS entry
        }
      }

      videos.push({
        title: item.title,
        description: (item.description || '').slice(0, 400),
        thumbnailUrl: item.thumbnailUrl,
        sourceUrl: item.sourceUrl,
        format: item.format,
        quality: qualities[0]?.label || 'auto',
        width: qualities[0]?.width || 0,
        height: qualities[0]?.height || 0,
        duration: 0,
        fileSize: 0,
        isDrm,
        isDownloadable,
        statusNote,
        qualities,
      });
    }

    // Pagination detection
    let nextPageUrl = null;
    const nextHref = $('a[rel="next"]').attr('href') || $('a.next').attr('href') || $('.pagination a:contains("Next")').attr('href');
    if (nextHref) {
      try {
        nextPageUrl = new URL(nextHref, pageUrl).toString();
      } catch (_) {
        nextPageUrl = null;
      }
    }

    return { videos, drmDetected, blockedReason: null, nextPageUrl };
  }

  async extract(context) {
    const { url, followPagination = false, maxPages = 3, log = () => {} } = context;
    const allVideos = [];
    let currentUrl = url;
    let pageCount = 0;
    let drmDetected = false;
    let blockedReason = null;
    const limit = followPagination ? Math.min(5, Number(maxPages) || 3) : 1;

    while (currentUrl && pageCount < limit) {
      pageCount += 1;
      log(`Scanning page ${pageCount}/${limit}: ${currentUrl}`);
      const res = await this.extractSinglePage(currentUrl, context);
      if (res.blockedReason) {
        blockedReason = res.blockedReason;
        break;
      }
      if (res.drmDetected) drmDetected = true;
      allVideos.push(...res.videos);
      currentUrl = followPagination ? res.nextPageUrl : null;
    }

    return { videos: allVideos, drmDetected, blockedReason };
  }
}

module.exports = new GenericHtmlAdapter();

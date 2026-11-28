class BaseAdapter {
  constructor(config = {}) {
    this.name = config.name || 'base';
    this.displayName = config.displayName || this.name;
    this.domains = config.domains || ['*'];
    this.detectionMethods = config.detectionMethods || [];
    this.metadataRules = config.metadataRules || {};
    this.downloadCapabilities = config.downloadCapabilities || {
      mp4: true,
      webm: true,
      mov: true,
      hls: true,
      dash: false,
    };
    this.requiresAuth = Boolean(config.requiresAuth);
  }

  /**
   * Determine if this adapter can handle the given URL.
   * @param {string} targetUrl
   * @returns {boolean}
   */
  canHandle(targetUrl) {
    if (this.domains.includes('*')) return true;
    try {
      const host = new URL(targetUrl).hostname.toLowerCase();
      return this.domains.some((d) => host === d || host.endsWith(`.${d}`));
    } catch (_) {
      return false;
    }
  }

  /**
   * Extract videos and metadata from the target URL.
   * @param {object} context - { url, headers, useBrowser, followPagination, maxPages, log }
   * @returns {Promise<{ videos: Array, drmDetected: boolean, blockedReason: string|null }>}
   */
  async extract(context) {
    throw new Error('extract() not implemented');
  }
}

module.exports = { BaseAdapter };

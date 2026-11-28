class BaseSourceConnector {
  constructor(name, options = {}) {
    this.name = name;
    this.displayName = options.displayName || name;
    this.baseUrl = options.baseUrl || '';
    this.sourceType = options.sourceType || 'custom';
    this.permitsImport = Boolean(options.permitsImport);
  }

  /**
   * Search movies/videos from this source.
   * @param {string} queryText
   * @param {object} [filters={}]
   * @returns {Promise<Array>}
   */
  async search(queryText, filters = {}) {
    throw new Error('search() not implemented');
  }

  /**
   * Fetch detailed metadata & authorized download/viewing links for an item.
   * @param {string} externalIdOrUrl
   * @returns {Promise<object>}
   */
  async getMetadata(externalIdOrUrl) {
    throw new Error('getMetadata() not implemented');
  }

  /**
   * Check whether importing/downloading from this source or item is legally/technically permitted.
   * @param {object} item
   * @returns {{permitted: boolean, status: 'authorized'|'metadata_only'|'unauthorized', reason: string, officialViewingUrl?: string}}
   */
  checkImportPermission(item = {}) {
    if (this.permitsImport && item.downloadUrl) {
      return {
        permitted: true,
        status: 'authorized',
        reason: `Authorized import (${item.licenseInfo || this.sourceType})`,
      };
    }
    return {
      permitted: false,
      status: 'metadata_only',
      reason: 'Source provides metadata/official viewing links only; direct download is not permitted.',
      officialViewingUrl: item.officialViewingUrl || item.originalMovieUrl || this.baseUrl,
    };
  }

  /**
   * Test connectivity to this source.
   * @returns {Promise<{ok: boolean, message: string, sampleCount?: number}>}
   */
  async testConnection() {
    throw new Error('testConnection() not implemented');
  }
}

module.exports = { BaseSourceConnector };

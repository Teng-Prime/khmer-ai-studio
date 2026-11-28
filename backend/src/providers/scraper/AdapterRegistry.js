const { directMediaAdapter } = require('./DirectMediaAdapter');
const internetArchiveScraperAdapter = require('./InternetArchiveScraperAdapter');
const genericHtmlAdapter = require('./GenericHtmlAdapter');

class AdapterRegistry {
  constructor() {
    this.adapters = [];
    // Register in priority order (specific adapters first, generic HTML last)
    this.register(directMediaAdapter);
    this.register(internetArchiveScraperAdapter);
    this.register(genericHtmlAdapter);
  }

  register(adapter) {
    this.adapters.push(adapter);
  }

  resolve(targetUrl) {
    for (const adapter of this.adapters) {
      if (adapter.canHandle(targetUrl)) {
        return adapter;
      }
    }
    return genericHtmlAdapter;
  }

  listAdapters() {
    return this.adapters.map((a) => ({
      name: a.name,
      displayName: a.displayName,
      domains: a.domains,
      detectionMethods: a.detectionMethods,
      downloadCapabilities: a.downloadCapabilities,
      requiresAuth: a.requiresAuth,
    }));
  }
}

module.exports = new AdapterRegistry();

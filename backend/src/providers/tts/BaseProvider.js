class BaseProvider {
  constructor(name) {
    this.name = name;
    this.supportsKhmer = false;
    this.khmerLocale = null;
  }

  async checkKhmerSupport() {
    return this.supportsKhmer;
  }

  async synthesize(text, voiceId, options = {}) {
    throw new Error('Not implemented');
  }

  async listVoices() {
    throw new Error('Not implemented');
  }

  async testConnection() {
    throw new Error('Not implemented');
  }
}

module.exports = { BaseProvider };

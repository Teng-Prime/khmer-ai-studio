/**
 * Simple Server-Sent Events (SSE) client registry keyed by movieId.
 */
class SSEManager {
  constructor() {
    this.clients = new Map();
  }

  addClient(movieId, res) {
    const key = String(movieId);
    if (!this.clients.has(key)) {
      this.clients.set(key, new Set());
    }
    this.clients.get(key).add(res);

    res.on('close', () => {
      const set = this.clients.get(key);
      if (set) {
        set.delete(res);
        if (set.size === 0) {
          this.clients.delete(key);
        }
      }
    });
  }

  emitProgress(movieId, payload) {
    const key = String(movieId);
    const set = this.clients.get(key);
    if (!set || set.size === 0) return;

    const data = `data: ${JSON.stringify(payload)}\n\n`;
    for (const res of set) {
      res.write(data);
    }
  }
}

module.exports = new SSEManager();

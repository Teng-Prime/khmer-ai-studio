const { WebSocketServer } = require('ws');

class WSManager {
  constructor() {
    this.wss = null;
  }

  /**
   * Attach WebSocketServer to an HTTP server at /ws/scraper.
   * @param {import('http').Server} httpServer
   */
  attach(httpServer) {
    if (this.wss) return this.wss;

    this.wss = new WebSocketServer({ server: httpServer, path: '/ws/scraper' });
    this.wss.on('connection', (ws) => {
      ws.send(JSON.stringify({ type: 'connected', payload: { message: 'Connected to AI Khmer Studio Scraper WS' } }));
    });
    return this.wss;
  }

  /**
   * Broadcast a JSON event to all connected scraper clients.
   * @param {'scan_log'|'scan_complete'|'download_progress'} type
   * @param {object} payload
   */
  broadcast(type, payload) {
    if (!this.wss) return;
    const msg = JSON.stringify({ type, payload, timestamp: new Date().toISOString() });
    for (const client of this.wss.clients) {
      if (client.readyState === 1) {
        client.send(msg);
      }
    }
  }
}

module.exports = new WSManager();

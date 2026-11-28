require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

const authRoutes = require('./src/routes/auth');
const projectRoutes = require('./src/routes/projects');
const movieRoutes = require('./src/routes/movies');
const dialogueRoutes = require('./src/routes/dialogues');
const characterRoutes = require('./src/routes/characters');
const ttsRoutes = require('./src/routes/tts');
const exportRoutes = require('./src/routes/export');
const settingsRoutes = require('./src/routes/settings');
const discoveryRoutes = require('./src/routes/discovery');
const sourcesRoutes = require('./src/routes/sources');
const libraryRoutes = require('./src/routes/library');
const soundEffectsRoutes = require('./src/routes/soundEffects');
const backgroundMusicRoutes = require('./src/routes/backgroundMusic');
const brandingRoutes = require('./src/routes/branding');
const timelineRoutes = require('./src/routes/timeline');
const smartToolsRoutes = require('./src/routes/smartTools');
const proExportRoutes = require('./src/routes/proExport');
const videoScraperRoutes = require('./src/routes/videoScraper');
const wsManager = require('./src/services/wsManager');
const { ensureBuiltInAudioAssets } = require('./src/utils/audioAssetBootstrap');
const errorHandler = require('./src/middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true,
  })
);
app.use(morgan('dev'));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve uploaded media files statically
const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'uploads');
app.use('/uploads', express.static(uploadDir));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    service: 'AI Khmer Movie Studio API',
    timestamp: new Date().toISOString(),
  });
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/movies', movieRoutes);
app.use('/api/dialogues', dialogueRoutes);
app.use('/api/characters', characterRoutes);
app.use('/api/tts', ttsRoutes);
app.use('/api/export', exportRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/discovery', discoveryRoutes);
app.use('/api/sources', sourcesRoutes);
app.use('/api/library', libraryRoutes);
app.use('/api/sfx', soundEffectsRoutes);
app.use('/api/music', backgroundMusicRoutes);
app.use('/api/branding', brandingRoutes);
app.use('/api/timeline', timelineRoutes);
app.use('/api/smart-tools', smartToolsRoutes);
app.use('/api/pro-export', proExportRoutes);
app.use('/api/scraper', videoScraperRoutes);

ensureBuiltInAudioAssets();

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `រកមិនឃើញផ្លូវ API: ${req.originalUrl}`,
  });
});

// Global error handler
app.use(errorHandler);

const server = http.createServer(app);
wsManager.attach(server);

server.listen(PORT, () => {
  console.log(`[AI Khmer Movie Studio] Backend + WS running on http://localhost:${PORT}`);
});

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');

const UPLOAD_SUBDIRS = {
  movies: 'movies',
  audio: 'audio',
  tts: 'tts',
  exports: 'exports',
  subtitles: 'subtitles',
  temp: 'temp',
  sfx: 'sfx',
  music: 'music',
  branding: 'branding',
  ads: 'ads',
  downloads: 'downloads',
};

/**
 * Ensure a directory exists, creating it recursively if needed.
 * @param {string} dir
 * @returns {string}
 */
function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

/**
 * Return the absolute path for a given upload type (movies|audio|tts|exports|subtitles|temp).
 * @param {string} type
 * @returns {string}
 */
function getUploadPath(type = 'movies') {
  const subdir = UPLOAD_SUBDIRS[type] || type;
  const fullPath = path.join(UPLOADS_ROOT, subdir);
  return ensureDir(fullPath);
}

/**
 * Safely delete a file if it exists.
 * @param {string} filePath
 * @returns {boolean}
 */
function deleteFile(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      return true;
    }
    return false;
  } catch (err) {
    console.error('[fileUtils.deleteFile]', err.message);
    return false;
  }
}

/**
 * Return file size in bytes, or 0 if not found.
 * @param {string} filePath
 * @returns {number}
 */
function getFileSize(filePath) {
  try {
    if (!filePath || !fs.existsSync(filePath)) return 0;
    const stats = fs.statSync(filePath);
    return stats.size;
  } catch (err) {
    return 0;
  }
}

/**
 * Generate a UUID-based unique filename preserving or overriding the extension.
 * @param {string} originalName
 * @param {string} [ext]
 * @returns {string}
 */
function generateUniqueFilename(originalName = 'file', ext = null) {
  const parsedExt = ext
    ? (ext.startsWith('.') ? ext : `.${ext}`)
    : path.extname(originalName) || '';
  const uuid = crypto.randomUUID();
  return `${uuid}${parsedExt.toLowerCase()}`;
}

module.exports = {
  UPLOADS_ROOT,
  ensureDir,
  getUploadPath,
  deleteFile,
  getFileSize,
  generateUniqueFilename,
};

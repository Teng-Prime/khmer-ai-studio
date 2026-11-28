const fs = require('fs');
const path = require('path');
const multer = require('multer');

const UPLOAD_ROOT = path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'uploads');
const MOVIES_DIR = path.join(UPLOAD_ROOT, 'movies');

if (!fs.existsSync(MOVIES_DIR)) {
  fs.mkdirSync(MOVIES_DIR, { recursive: true });
}

const ALLOWED_EXTENSIONS = new Set(['.mp4', '.mkv', '.mov', '.webm']);
const ALLOWED_MIME_TYPES = new Set([
  'video/mp4',
  'video/x-matroska',
  'video/quicktime',
  'video/webm',
  'application/octet-stream',
]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, MOVIES_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeBase = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 60);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${safeBase || 'movie'}-${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
    const err = new Error('អនុញ្ញាតតែឯកសារវីដេអូ .mp4, .mkv, .mov, .webm ប៉ុណ្ណោះ');
    err.statusCode = 400;
    return cb(err, false);
  }
  cb(null, true);
};

const maxFileSize = Number(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024 * 1024; // 5GB

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: maxFileSize },
});

const movieUpload = upload.single('movie');

module.exports = { movieUpload, MOVIES_DIR, UPLOAD_ROOT };

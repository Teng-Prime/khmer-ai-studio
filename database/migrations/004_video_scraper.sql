-- Migration 004: Advanced Video Scraper & Downloader

CREATE TABLE IF NOT EXISTS scraper_adapters (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) UNIQUE NOT NULL,
  display_name VARCHAR(255) NOT NULL,
  domains JSON,
  detection_methods JSON,
  supports_download BOOLEAN DEFAULT TRUE,
  requires_auth BOOLEAN DEFAULT FALSE,
  is_enabled BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS scraper_sessions (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  domain VARCHAR(255) NOT NULL,
  label VARCHAR(255),
  cookies_encrypted TEXT,
  headers_encrypted TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS scraper_extractions (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  target_url VARCHAR(1000) NOT NULL,
  adapter_name VARCHAR(100),
  status ENUM('scanning','completed','blocked','failed') DEFAULT 'scanning',
  detected_count INT DEFAULT 0,
  drm_detected BOOLEAN DEFAULT FALSE,
  error_message TEXT,
  logs JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS scraper_videos (
  id INT PRIMARY KEY AUTO_INCREMENT,
  extraction_id INT NOT NULL,
  user_id INT NOT NULL,
  title VARCHAR(500),
  description TEXT,
  thumbnail_url VARCHAR(1000),
  source_url VARCHAR(1000) NOT NULL,
  format ENUM('mp4','webm','mov','hls','dash','unknown') DEFAULT 'unknown',
  quality VARCHAR(32) DEFAULT 'auto',
  width INT DEFAULT 0,
  height INT DEFAULT 0,
  duration FLOAT DEFAULT 0,
  file_size BIGINT DEFAULT 0,
  is_drm BOOLEAN DEFAULT FALSE,
  is_downloadable BOOLEAN DEFAULT TRUE,
  is_duplicate BOOLEAN DEFAULT FALSE,
  status_note VARCHAR(255),
  qualities JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (extraction_id) REFERENCES scraper_extractions(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS scraper_downloads (
  id INT PRIMARY KEY AUTO_INCREMENT,
  video_id INT NULL,
  user_id INT NOT NULL,
  folder_name VARCHAR(255) DEFAULT 'General',
  filename VARCHAR(500) NOT NULL,
  quality VARCHAR(32) DEFAULT 'auto',
  format VARCHAR(32) DEFAULT 'mp4',
  source_url VARCHAR(1000) NOT NULL,
  output_path VARCHAR(1000),
  status ENUM('queued','downloading','converting','paused','completed','cancelled','failed') DEFAULT 'queued',
  progress FLOAT DEFAULT 0,
  speed_bps BIGINT DEFAULT 0,
  eta_seconds INT DEFAULT 0,
  bytes_downloaded BIGINT DEFAULT 0,
  total_bytes BIGINT DEFAULT 0,
  error_message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (video_id) REFERENCES scraper_videos(id) ON DELETE SET NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

INSERT IGNORE INTO scraper_adapters (name, display_name, domains, detection_methods, supports_download, requires_auth, is_enabled) VALUES
('direct_media', 'Direct Media Stream Adapter', JSON_ARRAY('*'), JSON_ARRAY('url_extension', 'http_head', 'hls_m3u8_parser'), TRUE, FALSE, TRUE),
('internet_archive_scraper', 'Internet Archive Adapter', JSON_ARRAY('archive.org'), JSON_ARRAY('archive_metadata_api', 'html_video', 'mp4_variants'), TRUE, FALSE, TRUE),
('generic_html', 'Generic HTML & Playwright Adapter', JSON_ARRAY('*'), JSON_ARRAY('cheerio_dom', 'playwright_dynamic', 'json_ld', 'open_graph', 'hls_m3u8_parser'), TRUE, FALSE, TRUE);

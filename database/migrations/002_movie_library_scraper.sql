-- Migration 002: Movie Library & Auto Website Scraper Module

CREATE TABLE IF NOT EXISTS movie_sources (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) UNIQUE NOT NULL,
  display_name VARCHAR(255) NOT NULL,
  base_url VARCHAR(500) NOT NULL,
  source_type ENUM('public_domain','creative_commons','direct_url','metadata_api','streaming_api','custom') NOT NULL,
  permits_import BOOLEAN DEFAULT FALSE,
  is_enabled BOOLEAN DEFAULT FALSE,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS movie_source_settings (
  id INT PRIMARY KEY AUTO_INCREMENT,
  source_id INT NOT NULL UNIQUE,
  api_key_encrypted TEXT,
  api_secret_encrypted TEXT,
  auth_type ENUM('none','api_key','bearer','basic') DEFAULT 'none',
  rate_limit_rpm INT DEFAULT 60,
  config JSON,
  last_tested_at TIMESTAMP NULL,
  test_status ENUM('untested','ok','error') DEFAULT 'untested',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (source_id) REFERENCES movie_sources(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS movie_source_permissions (
  id INT PRIMARY KEY AUTO_INCREMENT,
  source_id INT NOT NULL,
  permits_import BOOLEAN DEFAULT FALSE,
  permits_scrape BOOLEAN DEFAULT TRUE,
  license_type VARCHAR(255),
  attribution_required BOOLEAN DEFAULT TRUE,
  terms_url VARCHAR(500),
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (source_id) REFERENCES movie_sources(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS movie_metadata (
  id INT PRIMARY KEY AUTO_INCREMENT,
  source_id INT NOT NULL,
  external_id VARCHAR(255),
  source_website VARCHAR(255),
  original_movie_url VARCHAR(1000),
  title VARCHAR(500) NOT NULL,
  description TEXT,
  poster_url VARCHAR(1000),
  duration FLOAT,
  release_year INT,
  original_language VARCHAR(50),
  country VARCHAR(100),
  genre VARCHAR(255),
  director VARCHAR(255),
  actors TEXT,
  category VARCHAR(100),
  license_info VARCHAR(500),
  import_permission_status ENUM('authorized','metadata_only','unauthorized') DEFAULT 'metadata_only',
  download_url VARCHAR(1000),
  official_viewing_url VARCHAR(1000),
  raw_payload JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (source_id) REFERENCES movie_sources(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS movie_scraping_jobs (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  source_id INT NULL,
  source_website VARCHAR(255),
  query_text VARCHAR(500),
  filters JSON,
  results_count INT DEFAULT 0,
  status ENUM('queued','running','completed','failed') DEFAULT 'queued',
  error_message TEXT,
  started_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (source_id) REFERENCES movie_sources(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS movie_download_jobs (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  source_id INT NULL,
  source_website VARCHAR(255),
  source_url VARCHAR(1000) NOT NULL,
  target_filename VARCHAR(500),
  total_bytes BIGINT DEFAULT 0,
  downloaded_bytes BIGINT DEFAULT 0,
  progress INT DEFAULT 0,
  status ENUM('queued','downloading','completed','failed','cancelled') DEFAULT 'queued',
  error_message TEXT,
  started_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (source_id) REFERENCES movie_sources(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS movie_imports (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  source_id INT NULL,
  metadata_id INT NULL,
  download_job_id INT NULL,
  source_website VARCHAR(255),
  original_movie_url VARCHAR(1000),
  movie_title VARCHAR(500) NOT NULL,
  original_language VARCHAR(50),
  license_info VARCHAR(500),
  import_permission_status ENUM('authorized','unauthorized') DEFAULT 'authorized',
  imported_file_location VARCHAR(1000),
  file_size BIGINT DEFAULT 0,
  import_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (source_id) REFERENCES movie_sources(id) ON DELETE SET NULL,
  FOREIGN KEY (metadata_id) REFERENCES movie_metadata(id) ON DELETE SET NULL,
  FOREIGN KEY (download_job_id) REFERENCES movie_download_jobs(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS movie_library (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  project_id INT NULL,
  movie_id INT NULL,
  import_id INT NULL,
  source_id INT NULL,
  source_website VARCHAR(255),
  original_movie_url VARCHAR(1000),
  title VARCHAR(500) NOT NULL,
  original_language VARCHAR(50),
  license_info VARCHAR(500),
  import_permission_status ENUM('authorized','unauthorized') DEFAULT 'authorized',
  imported_file_location VARCHAR(1000),
  poster_url VARCHAR(1000),
  duration FLOAT,
  folder_name VARCHAR(255) DEFAULT 'General',
  processing_status ENUM('imported','waiting','extracting_audio','transcribing','translating','generating_voices','synchronizing','rendering','completed','failed') DEFAULT 'imported',
  progress INT DEFAULT 0,
  pipeline_paused BOOLEAN DEFAULT FALSE,
  pipeline_cancelled BOOLEAN DEFAULT FALSE,
  error_message TEXT,
  import_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL,
  FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE SET NULL,
  FOREIGN KEY (import_id) REFERENCES movie_imports(id) ON DELETE SET NULL,
  FOREIGN KEY (source_id) REFERENCES movie_sources(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS source_attributions (
  id INT PRIMARY KEY AUTO_INCREMENT,
  source_id INT NULL,
  library_id INT NULL,
  metadata_id INT NULL,
  source_website VARCHAR(255),
  original_movie_url VARCHAR(1000),
  license_name VARCHAR(255),
  attribution_text TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (source_id) REFERENCES movie_sources(id) ON DELETE SET NULL,
  FOREIGN KEY (library_id) REFERENCES movie_library(id) ON DELETE CASCADE,
  FOREIGN KEY (metadata_id) REFERENCES movie_metadata(id) ON DELETE SET NULL
);

INSERT IGNORE INTO movie_sources (name, display_name, base_url, source_type, permits_import, is_enabled, description) VALUES
('internet_archive', 'Internet Archive (Public Domain)', 'https://archive.org', 'public_domain', TRUE, TRUE, 'Openly licensed & Public Domain feature films and classic cinema from Archive.org'),
('wikimedia_commons', 'Wikimedia Commons (CC Video)', 'https://commons.wikimedia.org', 'creative_commons', TRUE, TRUE, 'Creative Commons and Public Domain videos from Wikimedia Commons'),
('direct_url', 'Direct Authorized Video URL', 'https://', 'direct_url', TRUE, TRUE, 'Import direct authorized MP4/MOV/MKV/WEBM video URLs'),
('tmdb', 'TMDB (Metadata & Discovery API)', 'https://api.themoviedb.org/3', 'metadata_api', FALSE, FALSE, 'Official movie & TV metadata discovery (viewing links only, no direct download)'),
('watchmode', 'Watchmode (Streaming Availability)', 'https://api.watchmode.com/v1', 'streaming_api', FALSE, FALSE, 'Official streaming availability & viewing links (no direct download)');

INSERT IGNORE INTO movie_source_settings (source_id, auth_type, config)
SELECT id, CASE WHEN name IN ('tmdb', 'watchmode') THEN 'api_key' ELSE 'none' END, JSON_OBJECT()
FROM movie_sources;

INSERT IGNORE INTO movie_source_permissions (source_id, permits_import, permits_scrape, license_type, attribution_required, terms_url, notes)
SELECT id, permits_import, TRUE,
  CASE
    WHEN name = 'internet_archive' THEN 'Public Domain / Creative Commons'
    WHEN name = 'wikimedia_commons' THEN 'Creative Commons / CC0'
    WHEN name = 'direct_url' THEN 'User-Verified Authorized URL'
    ELSE 'Metadata / Official Viewing Link Only'
  END,
  TRUE, base_url, description
FROM movie_sources;

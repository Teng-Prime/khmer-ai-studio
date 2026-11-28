CREATE DATABASE IF NOT EXISTS khmer_studio;
USE khmer_studio;

CREATE TABLE IF NOT EXISTS users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin','user') DEFAULT 'user',
  avatar_url VARCHAR(500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS projects (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  name VARCHAR(500) NOT NULL,
  description TEXT,
  status ENUM('draft','processing','completed','error') DEFAULT 'draft',
  source_language VARCHAR(50),
  total_dialogues INT DEFAULT 0,
  translated_dialogues INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS movies (
  id INT PRIMARY KEY AUTO_INCREMENT,
  project_id INT NOT NULL,
  original_filename VARCHAR(500) NOT NULL,
  stored_filename VARCHAR(500) NOT NULL,
  file_size BIGINT,
  duration FLOAT,
  resolution VARCHAR(50),
  mime_type VARCHAR(100),
  status ENUM('uploaded','extracting','transcribing','translating','generating_tts','mixing','exporting','completed','error') DEFAULT 'uploaded',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS characters (
  id INT PRIMARY KEY AUTO_INCREMENT,
  movie_id INT NOT NULL,
  name VARCHAR(255),
  gender ENUM('male','female','unknown') DEFAULT 'unknown',
  voice_style VARCHAR(100),
  voice_provider VARCHAR(100),
  voice_id VARCHAR(255),
  color VARCHAR(7) DEFAULT '#3b82f6',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS dialogues (
  id INT PRIMARY KEY AUTO_INCREMENT,
  movie_id INT NOT NULL,
  character_id INT,
  start_time FLOAT NOT NULL,
  end_time FLOAT NOT NULL,
  original_text TEXT,
  original_language VARCHAR(50),
  khmer_text TEXT,
  translation_style ENUM('natural','professional','casual','formal','dramatic') DEFAULT 'natural',
  status ENUM('pending','translated','approved','generating_audio','audio_ready') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE,
  FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS tts_audio (
  id INT PRIMARY KEY AUTO_INCREMENT,
  dialogue_id INT NOT NULL,
  character_id INT,
  audio_filename VARCHAR(500),
  duration FLOAT,
  emotion VARCHAR(50) DEFAULT 'normal',
  speed FLOAT DEFAULT 1.0,
  pitch FLOAT DEFAULT 0.0,
  provider VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (dialogue_id) REFERENCES dialogues(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS export_jobs (
  id INT PRIMARY KEY AUTO_INCREMENT,
  project_id INT NOT NULL,
  movie_id INT,
  status ENUM('queued','processing','completed','error') DEFAULT 'queued',
  progress INT DEFAULT 0,
  output_filename VARCHAR(500),
  options JSON,
  error_message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS provider_settings (
  id INT PRIMARY KEY AUTO_INCREMENT,
  provider_name VARCHAR(100) UNIQUE NOT NULL,
  api_key_encrypted TEXT,
  is_enabled BOOLEAN DEFAULT FALSE,
  supports_khmer BOOLEAN DEFAULT FALSE,
  config JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS processing_jobs (
  id INT PRIMARY KEY AUTO_INCREMENT,
  movie_id INT NOT NULL,
  job_type ENUM('extract_audio','transcribe','translate','generate_tts','mix_audio','export') NOT NULL,
  status ENUM('queued','running','completed','failed') DEFAULT 'queued',
  progress INT DEFAULT 0,
  error_message TEXT,
  started_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE
);

INSERT IGNORE INTO provider_settings (provider_name, is_enabled, supports_khmer) VALUES
('google_cloud_tts', FALSE, TRUE),
('elevenlabs', FALSE, FALSE),
('openai_whisper', FALSE, TRUE),
('gemini', FALSE, TRUE);

-- Movie Library & Auto Website Scraper Module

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

-- Smart Audio, Branding, Smart AI Tools, 9-Track Timeline, and Export Studio

CREATE TABLE IF NOT EXISTS audio_licenses (
  id INT PRIMARY KEY AUTO_INCREMENT,
  source_name VARCHAR(255) NOT NULL,
  license_type VARCHAR(255) NOT NULL,
  attribution_required BOOLEAN DEFAULT FALSE,
  attribution_text TEXT,
  commercial_use BOOLEAN DEFAULT TRUE,
  verified BOOLEAN DEFAULT TRUE,
  license_url VARCHAR(500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sound_effect_assets (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NULL,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL,
  duration FLOAT DEFAULT 2.0,
  file_path VARCHAR(500) NOT NULL,
  source VARCHAR(255) DEFAULT 'AI Khmer Studio Built-in',
  license_id INT NULL,
  tags VARCHAR(500),
  is_system BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (license_id) REFERENCES audio_licenses(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS background_music_assets (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NULL,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL,
  mood VARCHAR(100),
  bpm INT DEFAULT 90,
  duration FLOAT DEFAULT 15.0,
  file_path VARCHAR(500) NOT NULL,
  source VARCHAR(255) DEFAULT 'AI Khmer Studio Built-in',
  license_id INT NULL,
  is_ai_generated BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (license_id) REFERENCES audio_licenses(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS video_branding (
  id INT PRIMARY KEY AUTO_INCREMENT,
  movie_id INT NOT NULL,
  user_id INT NOT NULL,
  type ENUM('logo','watermark','text','social','url','qr','subscribe','intro','outro') NOT NULL,
  name VARCHAR(255) NOT NULL,
  asset_path VARCHAR(500),
  text_content TEXT,
  position_preset VARCHAR(50) DEFAULT 'top-right',
  pos_x FLOAT DEFAULT 85,
  pos_y FLOAT DEFAULT 8,
  scale FLOAT DEFAULT 1.0,
  opacity FLOAT DEFAULT 0.9,
  start_time FLOAT DEFAULT 0,
  end_time FLOAT DEFAULT 0,
  entrance_effect VARCHAR(50) DEFAULT 'fade',
  exit_effect VARCHAR(50) DEFAULT 'fade',
  config JSON,
  is_enabled BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS advertisement_clips (
  id INT PRIMARY KEY AUTO_INCREMENT,
  movie_id INT NOT NULL,
  user_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  mime_type VARCHAR(100),
  duration FLOAT DEFAULT 10.0,
  placement ENUM('start','end','timestamp') DEFAULT 'start',
  insert_at FLOAT DEFAULT 0,
  transition_effect VARCHAR(50) DEFAULT 'fade',
  show_ad_label BOOLEAN DEFAULT TRUE,
  ad_label_text VARCHAR(100) DEFAULT 'ពាណិជ្ជកម្ម / Ad',
  is_enabled BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS timeline_tracks (
  id INT PRIMARY KEY AUTO_INCREMENT,
  movie_id INT NOT NULL,
  track_index INT NOT NULL,
  track_type ENUM('original_video','khmer_dubbed_audio','original_audio','background_music','sound_effects','khmer_subtitles','logo_watermark','advertisement_video','promo_overlays') NOT NULL,
  name VARCHAR(255) NOT NULL,
  is_muted BOOLEAN DEFAULT FALSE,
  is_locked BOOLEAN DEFAULT FALSE,
  volume FLOAT DEFAULT 1.0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS timeline_clips (
  id INT PRIMARY KEY AUTO_INCREMENT,
  track_id INT NOT NULL,
  movie_id INT NOT NULL,
  clip_type VARCHAR(100) NOT NULL,
  title VARCHAR(255) NOT NULL,
  asset_id INT NULL,
  source_path VARCHAR(500),
  start_time FLOAT NOT NULL DEFAULT 0,
  end_time FLOAT NOT NULL DEFAULT 5,
  trim_start FLOAT DEFAULT 0,
  trim_end FLOAT DEFAULT 0,
  volume FLOAT DEFAULT 1.0,
  fade_in FLOAT DEFAULT 0,
  fade_out FLOAT DEFAULT 0,
  color VARCHAR(20) DEFAULT '#3b82f6',
  metadata JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (track_id) REFERENCES timeline_tracks(id) ON DELETE CASCADE,
  FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS video_export_jobs (
  id INT PRIMARY KEY AUTO_INCREMENT,
  project_id INT NOT NULL,
  movie_id INT NOT NULL,
  user_id INT NOT NULL,
  status ENUM('queued','processing','completed','error') DEFAULT 'queued',
  progress INT DEFAULT 0,
  resolution ENUM('720p','1080p','2k','4k') DEFAULT '1080p',
  fps INT DEFAULT 30,
  codec ENUM('h264','h265') DEFAULT 'h264',
  audio_bitrate VARCHAR(20) DEFAULT '192k',
  burn_subtitles BOOLEAN DEFAULT FALSE,
  include_srt BOOLEAN DEFAULT TRUE,
  include_logo BOOLEAN DEFAULT TRUE,
  include_ads BOOLEAN DEFAULT TRUE,
  include_music BOOLEAN DEFAULT TRUE,
  include_sfx BOOLEAN DEFAULT TRUE,
  estimated_size_bytes BIGINT DEFAULT 0,
  output_filename VARCHAR(500),
  srt_filename VARCHAR(500),
  error_message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

INSERT IGNORE INTO audio_licenses (id, source_name, license_type, attribution_required, attribution_text, commercial_use, verified, license_url) VALUES
(1, 'AI Khmer Studio Synth', 'CC0 1.0 Public Domain', FALSE, 'Synthesized royalty-free audio by AI Khmer Movie Studio (CC0)', TRUE, TRUE, 'https://creativecommons.org/publicdomain/zero/1.0/'),
(2, 'Open Audio Commons', 'CC BY 4.0', TRUE, 'Audio from Open Audio Commons (CC BY 4.0)', TRUE, TRUE, 'https://creativecommons.org/licenses/by/4.0/'),
(3, 'User Uploaded Asset', 'User-Verified License', FALSE, 'Uploaded by studio user (verify license before commercial distribution)', FALSE, FALSE, NULL);

INSERT IGNORE INTO sound_effect_assets (id, user_id, title, category, duration, file_path, source, license_id, tags, is_system) VALUES
(1, NULL, 'Kung Fu Punch Impact', 'Action & fighting', 1.2, '/uploads/sfx/sfx_action_punch.wav', 'AI Khmer Studio Synth', 1, 'punch,fight,hit,action', TRUE),
(2, NULL, 'Cinematic Boom Explosion', 'Explosion & impact', 2.8, '/uploads/sfx/sfx_explosion_boom.wav', 'AI Khmer Studio Synth', 1, 'explosion,boom,impact,bass', TRUE),
(3, NULL, 'Wood Floor Footsteps', 'Footsteps & movement', 2.4, '/uploads/sfx/sfx_footsteps_walk.wav', 'AI Khmer Studio Synth', 1, 'footsteps,walk,step', TRUE),
(4, NULL, 'Gentle Rain & Thunder', 'Nature & weather', 4.0, '/uploads/sfx/sfx_nature_rain.wav', 'AI Khmer Studio Synth', 1, 'rain,weather,nature,wind', TRUE),
(5, NULL, 'Urban Traffic Ambience', 'City & environment', 4.0, '/uploads/sfx/sfx_city_ambience.wav', 'AI Khmer Studio Synth', 1, 'city,street,traffic', TRUE),
(6, NULL, 'Dark Tension Riser', 'Horror & suspense', 3.2, '/uploads/sfx/sfx_horror_riser.wav', 'AI Khmer Studio Synth', 1, 'horror,suspense,riser,tension', TRUE),
(7, NULL, 'Cartoon Boing Pop', 'Comedy', 1.0, '/uploads/sfx/sfx_comedy_boing.wav', 'AI Khmer Studio Synth', 1, 'comedy,boing,pop,funny', TRUE),
(8, NULL, 'Warm Heartbeat Swell', 'Emotional & cinematic', 3.0, '/uploads/sfx/sfx_emotional_swell.wav', 'AI Khmer Studio Synth', 1, 'emotional,swell,cinematic', TRUE),
(9, NULL, 'Fast Whoosh Transition', 'Transitions & cinematic effects', 1.4, '/uploads/sfx/sfx_transition_whoosh.wav', 'AI Khmer Studio Synth', 1, 'whoosh,transition,swoosh', TRUE),
(10, NULL, 'Soft Bell Notification', 'UI & notification sounds', 1.1, '/uploads/sfx/sfx_ui_chime.wav', 'AI Khmer Studio Synth', 1, 'ui,chime,bell,notification', TRUE);

INSERT IGNORE INTO background_music_assets (id, user_id, title, category, mood, bpm, duration, file_path, source, license_id, is_ai_generated) VALUES
(1, NULL, 'Golden Lotus Tears', 'Emotional', 'touching', 72, 16.0, '/uploads/music/bgm_emotional_piano.wav', 'AI Khmer Studio Synth', 1, TRUE),
(2, NULL, 'Moonlight Over Mekong', 'Romantic', 'warm', 80, 16.0, '/uploads/music/bgm_romantic_strings.wav', 'AI Khmer Studio Synth', 1, TRUE),
(3, NULL, 'Autumn Rain Farewell', 'Sad', 'melancholic', 64, 16.0, '/uploads/music/bgm_sad_cello.wav', 'AI Khmer Studio Synth', 1, TRUE),
(4, NULL, 'Shadow Chase Protocol', 'Action', 'intense', 132, 14.0, '/uploads/music/bgm_action_pulse.wav', 'AI Khmer Studio Synth', 1, TRUE),
(5, NULL, 'Hidden Truth Investigation', 'Suspense', 'tense', 96, 16.0, '/uploads/music/bgm_suspense_drone.wav', 'AI Khmer Studio Synth', 1, TRUE),
(6, NULL, 'Midnight Corridor', 'Horror', 'eerie', 70, 16.0, '/uploads/music/bgm_horror_dark.wav', 'AI Khmer Studio Synth', 1, TRUE),
(7, NULL, 'Sunny Tuk-Tuk Morning', 'Comedy', 'playful', 118, 14.0, '/uploads/music/bgm_comedy_bounce.wav', 'AI Khmer Studio Synth', 1, TRUE),
(8, NULL, 'Angkor Horizon', 'Adventure', 'inspiring', 110, 16.0, '/uploads/music/bgm_adventure_brass.wav', 'AI Khmer Studio Synth', 1, TRUE),
(9, NULL, 'Chronicles of Heritage', 'Documentary', 'informative', 92, 16.0, '/uploads/music/bgm_documentary_pad.wav', 'AI Khmer Studio Synth', 1, TRUE),
(10, NULL, 'Epic Finale Overture', 'Cinematic', 'grand', 100, 16.0, '/uploads/music/bgm_cinematic_epic.wav', 'AI Khmer Studio Synth', 1, TRUE),
(11, NULL, 'Calm Temple Breeze', 'Ambient', 'peaceful', 60, 18.0, '/uploads/music/bgm_ambient_calm.wav', 'Open Audio Commons', 2, TRUE);

-- Advanced Video Scraper & Downloader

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

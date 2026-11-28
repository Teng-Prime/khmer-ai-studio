-- Migration 003: Smart Audio, Branding, Smart AI Tools, 9-Track Timeline, and Export Studio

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

-- Seed honest audio licenses
INSERT IGNORE INTO audio_licenses (id, source_name, license_type, attribution_required, attribution_text, commercial_use, verified, license_url) VALUES
(1, 'AI Khmer Studio Synth', 'CC0 1.0 Public Domain', FALSE, 'Synthesized royalty-free audio by AI Khmer Movie Studio (CC0)', TRUE, TRUE, 'https://creativecommons.org/publicdomain/zero/1.0/'),
(2, 'Open Audio Commons', 'CC BY 4.0', TRUE, 'Audio from Open Audio Commons (CC BY 4.0)', TRUE, TRUE, 'https://creativecommons.org/licenses/by/4.0/'),
(3, 'User Uploaded Asset', 'User-Verified License', FALSE, 'Uploaded by studio user (verify license before commercial distribution)', FALSE, FALSE, NULL);

-- Seed 10 Sound Effect Categories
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

-- Seed 11 Background Music Categories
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

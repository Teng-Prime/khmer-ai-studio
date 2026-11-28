export const VOICE_STYLES = [
  { id: 'male_deep', label: 'Male Deep Voice' },
  { id: 'male_young', label: 'Male Young Voice' },
  { id: 'female_soft', label: 'Female Soft Voice' },
  { id: 'female_strong', label: 'Female Strong Voice' },
  { id: 'elderly', label: 'Elderly Voice' },
  { id: 'child', label: 'Child Voice' },
];

export const EMOTIONS = [
  'normal',
  'happy',
  'sad',
  'angry',
  'crying',
  'romantic',
  'scared',
  'excited',
  'serious',
  'whispering',
  'dramatic',
];

export const TRANSLATION_STYLES = [
  { id: 'natural', label: 'Natural Khmer Conversation' },
  { id: 'professional', label: 'Professional Movie Dubbing' },
  { id: 'casual', label: 'Casual Khmer' },
  { id: 'formal', label: 'Formal Khmer' },
  { id: 'dramatic', label: 'Dramatic / Emotional Khmer' },
];

export const PROCESSING_STEPS = [
  { id: 'upload', label: 'Upload Movie' },
  { id: 'extract', label: 'Extract Audio' },
  { id: 'transcribe', label: 'Transcribe Speech' },
  { id: 'translate', label: 'Translate to Khmer' },
  { id: 'characters', label: 'Characters' },
  { id: 'voice', label: 'AI Khmer Voices' },
  { id: 'sync', label: 'Audio Sync' },
  { id: 'export', label: 'Export' },
];

export const SOURCE_LANGUAGES = [
  { id: 'auto', label: 'Auto-Detect Language' },
  { id: 'en', label: 'English' },
  { id: 'zh', label: 'Chinese' },
  { id: 'th', label: 'Thai' },
  { id: 'ko', label: 'Korean' },
  { id: 'ja', label: 'Japanese' },
  { id: 'vi', label: 'Vietnamese' },
  { id: 'fr', label: 'French' },
  { id: 'es', label: 'Spanish' },
  { id: 'hi', label: 'Hindi' },
];

export const DISCOVERY_CATEGORIES = [
  { id: 'popular', label: 'Popular Movies' },
  { id: 'latest', label: 'Latest Movies' },
  { id: 'chinese', label: 'Chinese Movies' },
  { id: 'korean', label: 'Korean Dramas' },
  { id: 'japanese', label: 'Japanese Movies' },
  { id: 'thai', label: 'Thai Movies' },
  { id: 'english', label: 'English Movies' },
  { id: 'animation', label: 'Animation' },
  { id: 'tv_series', label: 'TV Series' },
  { id: 'public_domain', label: 'Public Domain Movies' },
];

export const LIBRARY_STATUSES = [
  { id: 'all', label: 'All Statuses' },
  { id: 'imported', label: 'Imported' },
  { id: 'waiting', label: 'Waiting' },
  { id: 'extracting_audio', label: 'Extracting Audio' },
  { id: 'transcribing', label: 'Transcribing' },
  { id: 'translating_khmer', label: 'Translating to Khmer' },
  { id: 'generating_voices', label: 'Generating Khmer Voices' },
  { id: 'synchronizing', label: 'Synchronizing' },
  { id: 'rendering', label: 'Rendering' },
  { id: 'completed', label: 'Completed' },
  { id: 'failed', label: 'Failed' },
];

export const SFX_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'action_fighting', label: 'Action & Fighting' },
  { id: 'explosion_impact', label: 'Explosion & Impact' },
  { id: 'footsteps_movement', label: 'Footsteps & Movement' },
  { id: 'nature_weather', label: 'Nature & Weather' },
  { id: 'city_environment', label: 'City & Environment' },
  { id: 'horror_suspense', label: 'Horror & Suspense' },
  { id: 'comedy', label: 'Comedy' },
  { id: 'emotional_cinematic', label: 'Emotional & Cinematic' },
  { id: 'transitions_effects', label: 'Transitions & Cinematic Effects' },
  { id: 'ui_notification', label: 'UI & Notification Sounds' },
];

export const MUSIC_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'emotional', label: 'Emotional' },
  { id: 'romantic', label: 'Romantic' },
  { id: 'sad', label: 'Sad' },
  { id: 'action', label: 'Action' },
  { id: 'suspense', label: 'Suspense' },
  { id: 'horror', label: 'Horror' },
  { id: 'comedy', label: 'Comedy' },
  { id: 'adventure', label: 'Adventure' },
  { id: 'documentary', label: 'Documentary' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'ambient', label: 'Ambient' },
];

export const TIMELINE_TRACKS = [
  { index: 1, type: 'original_video', name: '1. Original Video', color: '#3b82f6' },
  { index: 2, type: 'khmer_dub', name: '2. Khmer Dubbed Audio', color: '#8b5cf6' },
  { index: 3, type: 'original_audio', name: '3. Original Audio', color: '#06b6d4' },
  { index: 4, type: 'background_music', name: '4. Background Music', color: '#10b981' },
  { index: 5, type: 'sound_effects', name: '5. Sound Effects', color: '#f59e0b' },
  { index: 6, type: 'khmer_subtitles', name: '6. Khmer Subtitles', color: '#ec4899' },
  { index: 7, type: 'logo_watermark', name: '7. Logo & Watermark', color: '#6366f1' },
  { index: 8, type: 'advertisement', name: '8. Advertisement Video', color: '#ef4444' },
  { index: 9, type: 'text_promo', name: '9. Text & Promotional Overlays', color: '#14b8a6' },
];

export const SMART_AI_TOOLS = [
  { id: 'detect_scenes', label: 'AI Auto Scene Detection', desc: 'Detect scene cuts and transitions automatically' },
  { id: 'auto_sync_audio', label: 'AI Lip-Sync Timing Fix', desc: 'Align Khmer dubbed audio timing to speech' },
  { id: 'auto_balance_volume', label: 'AI Auto Audio Balancing', desc: 'Balance loudness levels (-14 LUFS)' },
  { id: 'remove_silent_gaps', label: 'AI Smart Silence Trimmer', desc: 'Trim unnecessary silent gaps' },
  { id: 'auto_sync_subtitles', label: 'AI Auto Khmer Subtitles', desc: 'Generate and sync Khmer subtitles' },
  { id: 'auto_transitions', label: 'AI Auto Scene Transitions', desc: 'Insert smooth scene transitions' },
  { id: 'detect_aspect_ratio', label: 'AI Aspect Ratio Detection', desc: 'Detect optimal video aspect ratio' },
  { id: 'analyze_video_quality', label: 'AI Video Quality Analyzer', desc: 'Analyze video resolution and bitrate' },
  { id: 'noise_reduction', label: 'AI Background Noise Removal', desc: 'Reduce background noise in dialogue' },
  { id: 'dialogue_enhancement', label: 'AI Voice Clarity Enhancer', desc: 'Enhance Khmer voice clarity' },
  { id: 'bgm_balancing', label: 'AI Auto Audio Ducking', desc: 'Duck background music during dialogue' },
  { id: 'auto_logo_placement', label: 'AI Auto Logo Placement', desc: 'Place channel logo in optimal corner' },
  { id: 'suggest_ad_placements', label: 'AI Smart Ad Slot Finder', desc: 'Find natural breaks for ad insertion' },
  { id: 'optimize_export', label: 'AI Export Optimizer', desc: 'Recommend optimal export settings' },
];

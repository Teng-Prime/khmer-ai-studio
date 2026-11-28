export const VOICE_STYLES = [
  { id: 'male_deep', label: 'ប្រុសសំឡេងធំ' },
  { id: 'male_young', label: 'ប្រុសសំឡេងក្មេង' },
  { id: 'female_soft', label: 'ស្រីសំឡេងទន់ភ្លន់' },
  { id: 'female_strong', label: 'ស្រីសំឡេងធំ' },
  { id: 'elderly', label: 'សំឡេងមនុស្សចាស់' },
  { id: 'child', label: 'សំឡេងកុមារ' },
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
  { id: 'natural', label: 'ភាសាខ្មែរធម្មជាតិ' },
  { id: 'professional', label: 'ខ្មែរបែបដាប់ប្រូ' },
  { id: 'casual', label: 'ខ្មែរប្រចាំថ្ងៃ' },
  { id: 'formal', label: 'ខ្មែរផ្លូវការ' },
  { id: 'dramatic', label: 'ខ្មែរបែបរំភើប' },
];

export const PROCESSING_STEPS = [
  { id: 'upload', label: 'បញ្ចូលភាពយន្ត' },
  { id: 'extract', label: 'ដកស្រង់សំឡេង' },
  { id: 'transcribe', label: 'ចម្លងអត្ថបទ' },
  { id: 'translate', label: 'បកប្រែជាខ្មែរ' },
  { id: 'characters', label: 'តួអង្គ' },
  { id: 'voice', label: 'ជំនាន់សំឡេង AI' },
  { id: 'sync', label: 'ធ្វើសម្លេងសម្រប' },
  { id: 'export', label: 'នាំចេញ' },
];

export const SOURCE_LANGUAGES = [
  { id: 'auto', label: 'ស្វែងរកដោយស្វ័យប្រវត្តិ (Auto-Detect)' },
  { id: 'en', label: 'អង់គ្លេស (English)' },
  { id: 'zh', label: 'ចិន (Chinese)' },
  { id: 'th', label: 'ថៃ (Thai)' },
  { id: 'ko', label: 'កូរ៉េ (Korean)' },
  { id: 'ja', label: 'ជប៉ុន (Japanese)' },
  { id: 'vi', label: 'វៀតណាម (Vietnamese)' },
  { id: 'fr', label: 'បារាំង (French)' },
  { id: 'es', label: 'អេស្ប៉ាញ (Spanish)' },
  { id: 'hi', label: 'ហិណ្ឌូ (Hindi)' },
];

export const DISCOVERY_CATEGORIES = [
  { id: 'popular', label: 'ភាពយន្តពេញនិយម (Popular)' },
  { id: 'latest', label: 'ភាពយន្តថ្មីៗ (Latest)' },
  { id: 'chinese', label: 'ភាពយន្តចិន (Chinese)' },
  { id: 'korean', label: 'រឿងភាគកូរ៉េ (Korean Dramas)' },
  { id: 'japanese', label: 'ភាពយន្តជប៉ុន (Japanese)' },
  { id: 'thai', label: 'ភាពយន្តថៃ (Thai)' },
  { id: 'english', label: 'ភាពយន្តអង់គ្លេស (English)' },
  { id: 'animation', label: 'គំនូរជីវចល (Animation)' },
  { id: 'tv_series', label: 'រឿងភាគ (TV Series)' },
  { id: 'public_domain', label: 'ភាពយន្តសាធារណៈ (Public Domain)' },
];

export const LIBRARY_STATUSES = [
  { id: 'all', label: 'ទាំងអស់' },
  { id: 'imported', label: 'បាននាំចូល (Imported)' },
  { id: 'waiting', label: 'រង់ចាំ (Waiting)' },
  { id: 'extracting_audio', label: 'ដកស្រង់សំឡេង (Extracting)' },
  { id: 'transcribing', label: 'ចម្លងអត្ថបទ (Transcribing)' },
  { id: 'translating_khmer', label: 'បកប្រែខ្មែរ (Translating)' },
  { id: 'generating_voices', label: 'បង្កើតសំឡេងខ្មែរ (TTS)' },
  { id: 'synchronizing', label: 'ធ្វើសម្លេងសម្រប (Syncing)' },
  { id: 'rendering', label: 'កំពុងបំប្លែង (Rendering)' },
  { id: 'completed', label: 'បានបញ្ចប់ (Completed)' },
  { id: 'failed', label: 'បរាជ័យ (Failed)' },
];

export const SFX_CATEGORIES = [
  { id: 'all', label: 'ទាំងអស់' },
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
  { id: 'all', label: 'ទាំងអស់' },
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
  { id: 'detect_scenes', label: 'AI Auto Scene Detection', desc: 'សម្គាល់ការផ្លាស់ប្តូរឈុតឆាក' },
  { id: 'auto_sync_audio', label: 'AI Lip-Sync Timing Fix', desc: 'កែសម្រួលពេលវេលាសំឡេងឱ្យត្រូវមាត់' },
  { id: 'auto_balance_volume', label: 'AI Auto Audio Balancing', desc: 'លៃតម្រូវតុល្យភាពសំឡេង -14 LUFS' },
  { id: 'remove_silent_gaps', label: 'AI Smart Silence Trimmer', desc: 'កាត់បន្ថយភាពស្ងៀមស្ងាត់' },
  { id: 'auto_sync_subtitles', label: 'AI Auto Khmer Subtitles', desc: 'បង្កើត & សម្របអក្សររត់ខ្មែរ' },
  { id: 'auto_transitions', label: 'AI Auto Scene Transitions', desc: 'បន្ថែម Transition ស្វ័យប្រវត្តិ' },
  { id: 'detect_aspect_ratio', label: 'AI Aspect Ratio Detection', desc: 'ស្វែងរកទំហំអេក្រង់សមស្រប' },
  { id: 'analyze_video_quality', label: 'AI Video Quality Analyzer', desc: 'វិភាគគុណភាពវីដេអូ' },
  { id: 'noise_reduction', label: 'AI Background Noise Removal', desc: 'កាត់បន្ថយសំឡេងរំខាន' },
  { id: 'dialogue_enhancement', label: 'AI Voice Clarity Enhancer', desc: 'បង្កើនភាពច្បាស់សំឡេងខ្មែរ' },
  { id: 'bgm_balancing', label: 'AI Auto Audio Ducking', desc: 'បន្ថយភ្លេងស្វ័យប្រវត្តិពេលតួអង្គនិយាយ' },
  { id: 'auto_logo_placement', label: 'AI Auto Logo Placement', desc: 'ដាក់ Logo នៅទីតាំងសមស្រប' },
  { id: 'suggest_ad_placements', label: 'AI Smart Ad Slot Finder', desc: 'រកចន្លោះឈុតសម្រាប់ដាក់ពាណិជ្ជកម្ម' },
  { id: 'optimize_export', label: 'AI Export Optimizer', desc: 'ណែនាំការកំណត់ Export ល្អបំផុត' },
];

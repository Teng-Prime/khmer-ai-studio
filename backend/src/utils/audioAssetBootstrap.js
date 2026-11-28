const fs = require('fs');
const path = require('path');
const { ensureDir, getUploadPath } = require('./fileUtils');

/**
 * Write a valid 16-bit mono PCM WAV file using pure JS sine/chord/noise synthesis
 * so built-in SFX and Background Music assets always play cleanly in <audio>
 * and mix cleanly with FFmpeg without requiring external downloads.
 */
function writeSynthesizedWav(filePath, { duration = 2.0, freq = 440, chord = null, noise = 0, pulseHz = 0, gain = 0.25 }) {
  if (fs.existsSync(filePath)) return;
  ensureDir(path.dirname(filePath));

  const sampleRate = 22050;
  const numSamples = Math.max(1, Math.floor(sampleRate * duration));
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20);  // PCM format
  buffer.writeUInt16LE(1, 22);  // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  const freqs = Array.isArray(chord) && chord.length > 0 ? chord : [freq];
  const fadeSamples = Math.min(numSamples / 4, Math.floor(sampleRate * 0.15));

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    let sample = 0;
    for (const f of freqs) {
      sample += Math.sin(2 * Math.PI * f * t) / freqs.length;
    }
    if (noise > 0) {
      sample = sample * (1 - noise) + (Math.random() * 2 - 1) * noise;
    }
    if (pulseHz > 0) {
      const env = 0.5 + 0.5 * Math.sin(2 * Math.PI * pulseHz * t);
      sample *= env;
    }
    // Smooth fade-in / fade-out
    let amp = gain;
    if (i < fadeSamples) amp *= i / fadeSamples;
    else if (i > numSamples - fadeSamples) amp *= (numSamples - i) / fadeSamples;

    const val = Math.max(-1, Math.min(1, sample * amp));
    buffer.writeInt16LE(Math.round(val * 32767), 44 + i * 2);
  }

  fs.writeFileSync(filePath, buffer);
}

const BUILTIN_SFX_SPECS = [
  { filename: 'sfx_action_punch.wav', duration: 1.2, freq: 110, noise: 0.5, pulseHz: 4 },
  { filename: 'sfx_explosion_boom.wav', duration: 2.8, freq: 65, noise: 0.7, pulseHz: 1.5 },
  { filename: 'sfx_footsteps_walk.wav', duration: 2.4, freq: 160, noise: 0.35, pulseHz: 2.5 },
  { filename: 'sfx_nature_rain.wav', duration: 4.0, freq: 240, noise: 0.85, pulseHz: 0.5 },
  { filename: 'sfx_city_ambience.wav', duration: 4.0, freq: 180, noise: 0.6, pulseHz: 0.8 },
  { filename: 'sfx_horror_riser.wav', duration: 3.2, chord: [110, 116.5], noise: 0.2, pulseHz: 2 },
  { filename: 'sfx_comedy_boing.wav', duration: 1.0, freq: 520, pulseHz: 6 },
  { filename: 'sfx_emotional_swell.wav', duration: 3.0, chord: [261.63, 329.63, 392.0], pulseHz: 0.6 },
  { filename: 'sfx_transition_whoosh.wav', duration: 1.4, freq: 300, noise: 0.65, pulseHz: 1.5 },
  { filename: 'sfx_ui_chime.wav', duration: 1.1, chord: [587.33, 880.0], pulseHz: 1 },
];

const BUILTIN_MUSIC_SPECS = [
  { filename: 'bgm_emotional_piano.wav', duration: 16.0, chord: [220, 261.63, 329.63], pulseHz: 0.5 },
  { filename: 'bgm_romantic_strings.wav', duration: 16.0, chord: [293.66, 369.99, 440], pulseHz: 0.4 },
  { filename: 'bgm_sad_cello.wav', duration: 16.0, chord: [196, 233.08, 293.66], pulseHz: 0.35 },
  { filename: 'bgm_action_pulse.wav', duration: 14.0, chord: [146.83, 220, 293.66], pulseHz: 2.2 },
  { filename: 'bgm_suspense_drone.wav', duration: 16.0, chord: [110, 155.56], noise: 0.1, pulseHz: 0.8 },
  { filename: 'bgm_horror_dark.wav', duration: 16.0, chord: [98, 103.83, 146.83], noise: 0.15, pulseHz: 0.5 },
  { filename: 'bgm_comedy_bounce.wav', duration: 14.0, chord: [329.63, 392, 493.88], pulseHz: 2.0 },
  { filename: 'bgm_adventure_brass.wav', duration: 16.0, chord: [261.63, 329.63, 392, 523.25], pulseHz: 1.0 },
  { filename: 'bgm_documentary_pad.wav', duration: 16.0, chord: [246.94, 293.66, 369.99], pulseHz: 0.45 },
  { filename: 'bgm_cinematic_epic.wav', duration: 16.0, chord: [130.81, 196, 261.63, 329.63], pulseHz: 0.75 },
  { filename: 'bgm_ambient_calm.wav', duration: 18.0, chord: [174.61, 220, 261.63], pulseHz: 0.25 },
];

function ensureBuiltInAudioAssets() {
  try {
    const sfxDir = getUploadPath('sfx');
    const musicDir = getUploadPath('music');
    for (const spec of BUILTIN_SFX_SPECS) {
      writeSynthesizedWav(path.join(sfxDir, spec.filename), spec);
    }
    for (const spec of BUILTIN_MUSIC_SPECS) {
      writeSynthesizedWav(path.join(musicDir, spec.filename), spec);
    }
  } catch (err) {
    console.warn('[audioAssetBootstrap] Could not generate built-in audio assets:', err.message);
  }
}

module.exports = { ensureBuiltInAudioAssets };

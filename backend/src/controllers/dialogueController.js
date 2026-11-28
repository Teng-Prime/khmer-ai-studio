const { query } = require('../config/database');
const translationService = require('../services/translationService');
const subtitleService = require('../services/subtitleService');
const { cleanKhmerText, isKhmerText } = require('../utils/khmerUtils');

/**
 * Verify that the movie belongs to the authenticated user.
 */
async function verifyMovieOwnership(movieId, userId) {
  const rows = await query(
    `SELECT m.*, p.name AS project_name, p.user_id
     FROM movies m
     INNER JOIN projects p ON p.id = m.project_id
     WHERE m.id = ? AND p.user_id = ?
     LIMIT 1`,
    [movieId, userId]
  );
  return rows[0] || null;
}

/**
 * GET /api/dialogues/movie/:movieId
 * List all dialogues for a movie, joined with character & latest TTS audio info.
 */
async function getDialogues(req, res, next) {
  try {
    const movieId = Number(req.params.movieId || req.query.movieId);
    if (!movieId) {
      return res.status(400).json({ success: false, message: 'movieId is required' });
    }

    const movie = await verifyMovieOwnership(movieId, req.user.id);
    if (!movie) {
      return res.status(404).json({ success: false, message: 'រកមិនឃើញភាពយន្តទេ (Movie not found)' });
    }

    const dialogues = await query(
      `SELECT d.*,
              c.name AS character_name,
              c.gender AS character_gender,
              c.color AS character_color,
              c.voice_id AS character_voice_id,
              t.audio_filename,
              t.emotion AS tts_emotion,
              t.duration AS tts_duration
       FROM dialogues d
       LEFT JOIN characters c ON c.id = d.character_id
       LEFT JOIN tts_audio t ON t.id = (
         SELECT t2.id FROM tts_audio t2 WHERE t2.dialogue_id = d.id ORDER BY t2.created_at DESC LIMIT 1
       )
       WHERE d.movie_id = ?
       ORDER BY d.start_time ASC`,
      [movieId]
    );

    res.json({ success: true, data: dialogues });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/dialogues/:id
 * Update khmer_text, status, character_id, start_time, end_time, or translation_style.
 */
async function updateDialogue(req, res, next) {
  try {
    const dialogueId = Number(req.params.id);
    const rows = await query(
      `SELECT d.*
       FROM dialogues d
       INNER JOIN movies m ON m.id = d.movie_id
       INNER JOIN projects p ON p.id = m.project_id
       WHERE d.id = ? AND p.user_id = ?
       LIMIT 1`,
      [dialogueId, req.user.id]
    );

    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'រកមិនឃើញបន្ទាត់សន្ទនាទេ (Dialogue not found)' });
    }

    const { khmer_text, status, character_id, start_time, end_time, translation_style } = req.body;
    const updates = [];
    const params = [];

    if (khmer_text !== undefined) {
      const cleaned = cleanKhmerText(khmer_text);
      updates.push('khmer_text = ?');
      params.push(cleaned);
      if (status === undefined && cleaned) {
        updates.push("status = 'translated'");
      }
    }
    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
    }
    if (character_id !== undefined) {
      updates.push('character_id = ?');
      params.push(character_id || null);
    }
    if (start_time !== undefined) {
      updates.push('start_time = ?');
      params.push(Number(start_time));
    }
    if (end_time !== undefined) {
      updates.push('end_time = ?');
      params.push(Number(end_time));
    }
    if (translation_style !== undefined) {
      updates.push('translation_style = ?');
      params.push(translation_style);
    }

    if (updates.length > 0) {
      params.push(dialogueId);
      await query(`UPDATE dialogues SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    const updated = await query('SELECT * FROM dialogues WHERE id = ? LIMIT 1', [dialogueId]);
    res.json({
      success: true,
      data: updated[0],
      hasKhmer: updated[0]?.khmer_text ? isKhmerText(updated[0].khmer_text) : false,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/dialogues/:id/approve
 * Mark a single dialogue as approved.
 */
async function approveDialogue(req, res, next) {
  try {
    const dialogueId = Number(req.params.id);
    const rows = await query(
      `SELECT d.id, d.movie_id
       FROM dialogues d
       INNER JOIN movies m ON m.id = d.movie_id
       INNER JOIN projects p ON p.id = m.project_id
       WHERE d.id = ? AND p.user_id = ?
       LIMIT 1`,
      [dialogueId, req.user.id]
    );

    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Dialogue not found' });
    }

    await query("UPDATE dialogues SET status = 'approved' WHERE id = ?", [dialogueId]);
    const updated = await query('SELECT * FROM dialogues WHERE id = ? LIMIT 1', [dialogueId]);

    res.json({ success: true, data: updated[0] });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/dialogues/movie/:movieId/approve-all
 * Approve all translated dialogues for a movie.
 */
async function bulkApprove(req, res, next) {
  try {
    const movieId = Number(req.params.movieId || req.body.movieId);
    const movie = await verifyMovieOwnership(movieId, req.user.id);
    if (!movie) {
      return res.status(404).json({ success: false, message: 'Movie not found' });
    }

    const result = await query(
      "UPDATE dialogues SET status = 'approved' WHERE movie_id = ? AND status = 'translated' AND khmer_text IS NOT NULL AND khmer_text != ''",
      [movieId]
    );

    res.json({
      success: true,
      approvedCount: result.affectedRows || 0,
      message: `បានអនុម័ត ${result.affectedRows || 0} បន្ទាត់សន្ទនា`,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/dialogues/movie/:movieId/translate
 * Change translation style and translate / re-translate dialogues into Khmer using Gemini.
 */
async function updateTranslationStyle(req, res, next) {
  try {
    const movieId = Number(req.params.movieId || req.body.movieId);
    const style = req.body.style || 'natural';
    const dialogueIds = Array.isArray(req.body.dialogueIds) ? req.body.dialogueIds : null;

    const movie = await verifyMovieOwnership(movieId, req.user.id);
    if (!movie) {
      return res.status(404).json({ success: false, message: 'Movie not found' });
    }

    let dialogues;
    if (dialogueIds && dialogueIds.length > 0) {
      const placeholders = dialogueIds.map(() => '?').join(',');
      dialogues = await query(
        `SELECT d.*, c.name AS speaker_name FROM dialogues d LEFT JOIN characters c ON c.id = d.character_id WHERE d.movie_id = ? AND d.id IN (${placeholders}) ORDER BY d.start_time ASC`,
        [movieId, ...dialogueIds]
      );
    } else {
      dialogues = await query(
        'SELECT d.*, c.name AS speaker_name FROM dialogues d LEFT JOIN characters c ON c.id = d.character_id WHERE d.movie_id = ? ORDER BY d.start_time ASC',
        [movieId]
      );
    }

    if (dialogues.length === 0) {
      return res.json({ success: true, translatedCount: 0, data: [] });
    }

    const characters = await query('SELECT name, gender FROM characters WHERE movie_id = ?', [movieId]);
    const segments = dialogues.map((d) => ({
      id: d.id,
      text: d.original_text,
      speaker: d.speaker_name || 'unknown',
      start: d.start_time,
      end: d.end_time,
    }));

    const translated = await translationService.translateBatch(segments, style, {
      title: movie.project_name || movie.original_filename,
      characters,
    });

    for (const item of translated) {
      await query(
        "UPDATE dialogues SET khmer_text = ?, translation_style = ?, status = 'translated' WHERE id = ?",
        [item.khmer_text, style, item.id]
      );
    }

    await query(
      `UPDATE projects SET
        translated_dialogues = (SELECT COUNT(*) FROM dialogues WHERE movie_id = ? AND khmer_text IS NOT NULL AND khmer_text != ''),
        total_dialogues = (SELECT COUNT(*) FROM dialogues WHERE movie_id = ?)
       WHERE id = ?`,
      [movieId, movieId, movie.project_id]
    );

    const updatedDialogues = await query(
      'SELECT * FROM dialogues WHERE movie_id = ? ORDER BY start_time ASC',
      [movieId]
    );

    res.json({
      success: true,
      style,
      translatedCount: translated.length,
      data: updatedDialogues,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/dialogues/movie/:movieId/subtitles?format=srt|vtt
 */
async function exportSubtitles(req, res, next) {
  try {
    const movieId = Number(req.params.movieId);
    const format = (req.query.format || 'srt').toLowerCase();

    const movie = await verifyMovieOwnership(movieId, req.user.id);
    if (!movie) {
      return res.status(404).json({ success: false, message: 'Movie not found' });
    }

    const dialogues = await query(
      'SELECT id, start_time, end_time, khmer_text, original_text FROM dialogues WHERE movie_id = ? ORDER BY start_time ASC',
      [movieId]
    );

    if (format === 'vtt') {
      const vtt = subtitleService.generateVTT(dialogues);
      res.setHeader('Content-Type', 'text/vtt; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="movie_${movieId}_khmer.vtt"`);
      return res.send(vtt);
    }

    const srt = subtitleService.generateSRT(dialogues);
    res.setHeader('Content-Type', 'application/x-subrip; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="movie_${movieId}_khmer.srt"`);
    return res.send(srt);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDialogues,
  updateDialogue,
  approveDialogue,
  bulkApprove,
  updateTranslationStyle,
  exportSubtitles,
};

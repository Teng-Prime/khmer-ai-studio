const { query } = require('../config/database');
const translationService = require('../services/translationService');
const sseManager = require('../utils/sseManager');

/**
 * Translate all dialogues of a movie into Khmer using Gemini API.
 * @param {object} movie
 * @param {string} [style='natural']
 * @returns {Promise<{jobId: number}>}
 */
async function startTranslateJob(movie, style = 'natural') {
  const jobResult = await query(
    "INSERT INTO processing_jobs (movie_id, job_type, status, progress, started_at) VALUES (?, 'translate', 'running', 0, NOW())",
    [movie.id]
  );
  const jobId = jobResult.insertId;

  await query("UPDATE movies SET status = 'translating' WHERE id = ?", [movie.id]);
  await query("UPDATE projects SET status = 'processing' WHERE id = ?", [movie.project_id]);

  sseManager.emitProgress(movie.id, {
    movieId: movie.id,
    jobId,
    stage: 'translate',
    status: 'running',
    progress: 0,
  });

  (async () => {
    try {
      const dialogues = await query(
        `SELECT d.*, c.name AS speaker_name
         FROM dialogues d
         LEFT JOIN characters c ON c.id = d.character_id
         WHERE d.movie_id = ?
         ORDER BY d.start_time ASC`,
        [movie.id]
      );

      if (dialogues.length === 0) {
        throw new Error('No dialogues found to translate. Run transcription first.');
      }

      const characters = await query('SELECT name, gender FROM characters WHERE movie_id = ?', [movie.id]);
      const projectRows = await query('SELECT name FROM projects WHERE id = ? LIMIT 1', [movie.project_id]);
      const context = {
        title: projectRows[0]?.name || movie.original_filename,
        characters,
      };

      const batchSize = 20;
      let completed = 0;

      for (let i = 0; i < dialogues.length; i += batchSize) {
        const batch = dialogues.slice(i, i + batchSize).map((d) => ({
          id: d.id,
          text: d.original_text,
          speaker: d.speaker_name || 'unknown',
          start: d.start_time,
          end: d.end_time,
        }));

        const translated = await translationService.translateBatch(batch, style, context);

        for (const item of translated) {
          await query(
            "UPDATE dialogues SET khmer_text = ?, translation_style = ?, status = 'translated' WHERE id = ?",
            [item.khmer_text, style, item.id]
          );
        }

        completed += batch.length;
        const progress = Math.round((completed / dialogues.length) * 100);
        await query('UPDATE processing_jobs SET progress = ? WHERE id = ?', [progress, jobId]);
        sseManager.emitProgress(movie.id, {
          movieId: movie.id,
          jobId,
          stage: 'translate',
          status: 'running',
          progress,
          completed,
          total: dialogues.length,
        });
      }

      await query(
        `UPDATE projects SET
          translated_dialogues = (SELECT COUNT(*) FROM dialogues WHERE movie_id = ? AND khmer_text IS NOT NULL AND khmer_text != ''),
          total_dialogues = (SELECT COUNT(*) FROM dialogues WHERE movie_id = ?)
         WHERE id = ?`,
        [movie.id, movie.id, movie.project_id]
      );

      await query(
        "UPDATE processing_jobs SET status = 'completed', progress = 100, completed_at = NOW() WHERE id = ?",
        [jobId]
      );
      await query("UPDATE movies SET status = 'uploaded' WHERE id = ?", [movie.id]);

      sseManager.emitProgress(movie.id, {
        movieId: movie.id,
        jobId,
        stage: 'translate',
        status: 'completed',
        progress: 100,
      });
    } catch (err) {
      await query(
        "UPDATE processing_jobs SET status = 'failed', error_message = ?, completed_at = NOW() WHERE id = ?",
        [err.message, jobId]
      );
      await query("UPDATE movies SET status = 'error' WHERE id = ?", [movie.id]);
      sseManager.emitProgress(movie.id, {
        movieId: movie.id,
        jobId,
        stage: 'translate',
        status: 'failed',
        error: err.message,
      });
    }
  })();

  return { jobId };
}

module.exports = { startTranslateJob };

const { query } = require('../config/database');

async function verifyMovieOwnership(movieId, userId) {
  const rows = await query(
    `SELECT m.id FROM movies m
     INNER JOIN projects p ON p.id = m.project_id
     WHERE m.id = ? AND p.user_id = ? LIMIT 1`,
    [movieId, userId]
  );
  return Boolean(rows[0]);
}

/**
 * GET /api/characters/movie/:movieId
 */
async function getCharacters(req, res, next) {
  try {
    const movieId = Number(req.params.movieId || req.query.movieId);
    if (!movieId) {
      return res.status(400).json({ success: false, message: 'movieId is required' });
    }

    const owned = await verifyMovieOwnership(movieId, req.user.id);
    if (!owned) {
      return res.status(404).json({ success: false, message: 'Movie not found' });
    }

    const characters = await query(
      `SELECT c.*, COUNT(d.id) AS dialogue_count
       FROM characters c
       LEFT JOIN dialogues d ON d.character_id = c.id
       WHERE c.movie_id = ?
       GROUP BY c.id
       ORDER BY c.id ASC`,
      [movieId]
    );

    res.json({ success: true, data: characters });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/characters
 */
async function createCharacter(req, res, next) {
  try {
    const {
      movie_id,
      name,
      gender = 'unknown',
      voice_style = 'female_soft',
      voice_provider = 'google_cloud_tts',
      voice_id = 'km-KH-Standard-A',
      color = '#3b82f6',
    } = req.body;

    if (!movie_id || !name) {
      return res.status(400).json({ success: false, message: 'movie_id and name are required' });
    }

    const owned = await verifyMovieOwnership(Number(movie_id), req.user.id);
    if (!owned) {
      return res.status(404).json({ success: false, message: 'Movie not found' });
    }

    const result = await query(
      `INSERT INTO characters (movie_id, name, gender, voice_style, voice_provider, voice_id, color)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [movie_id, name.trim(), gender, voice_style, voice_provider, voice_id, color]
    );

    const rows = await query('SELECT * FROM characters WHERE id = ? LIMIT 1', [result.insertId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/characters/:id
 */
async function updateCharacter(req, res, next) {
  try {
    const id = Number(req.params.id);
    const rows = await query(
      `SELECT c.* FROM characters c
       INNER JOIN movies m ON m.id = c.movie_id
       INNER JOIN projects p ON p.id = m.project_id
       WHERE c.id = ? AND p.user_id = ? LIMIT 1`,
      [id, req.user.id]
    );

    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Character not found' });
    }

    const allowed = ['name', 'gender', 'voice_style', 'voice_provider', 'voice_id', 'color'];
    const updates = [];
    const params = [];

    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates.push(`${key} = ?`);
        params.push(req.body[key]);
      }
    }

    if (updates.length > 0) {
      params.push(id);
      await query(`UPDATE characters SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    const updated = await query('SELECT * FROM characters WHERE id = ? LIMIT 1', [id]);
    res.json({ success: true, data: updated[0] });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/characters/:id
 */
async function deleteCharacter(req, res, next) {
  try {
    const id = Number(req.params.id);
    const rows = await query(
      `SELECT c.id FROM characters c
       INNER JOIN movies m ON m.id = c.movie_id
       INNER JOIN projects p ON p.id = m.project_id
       WHERE c.id = ? AND p.user_id = ? LIMIT 1`,
      [id, req.user.id]
    );

    if (!rows[0]) {
      return res.status(404).json({ success: false, message: 'Character not found' });
    }

    await query('DELETE FROM characters WHERE id = ?', [id]);
    res.json({ success: true, message: 'Character deleted' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getCharacters,
  createCharacter,
  updateCharacter,
  deleteCharacter,
};

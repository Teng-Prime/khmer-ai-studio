const { query } = require('../config/database');

class Movie {
  static async create({
    projectId,
    originalFilename,
    storedFilename,
    fileSize,
    duration = null,
    resolution = null,
    mimeType,
  }) {
    const result = await query(
      `INSERT INTO movies (project_id, original_filename, stored_filename, file_size, duration, resolution, mime_type, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'uploaded')`,
      [projectId, originalFilename, storedFilename, fileSize, duration, resolution, mimeType]
    );
    return this.findById(result.insertId);
  }

  static async findById(id) {
    const rows = await query('SELECT * FROM movies WHERE id = ? LIMIT 1', [id]);
    return rows[0] || null;
  }

  static async findByIdForUser(id, userId) {
    const rows = await query(
      `SELECT m.*
       FROM movies m
       INNER JOIN projects p ON p.id = m.project_id
       WHERE m.id = ? AND p.user_id = ?
       LIMIT 1`,
      [id, userId]
    );
    return rows[0] || null;
  }

  static async findByProject(projectId) {
    return query(
      'SELECT * FROM movies WHERE project_id = ? ORDER BY created_at DESC',
      [projectId]
    );
  }

  static async getProcessingJobs(movieId) {
    return query(
      'SELECT * FROM processing_jobs WHERE movie_id = ? ORDER BY created_at ASC',
      [movieId]
    );
  }

  static async delete(id) {
    const result = await query('DELETE FROM movies WHERE id = ?', [id]);
    return result.affectedRows > 0;
  }
}

module.exports = Movie;

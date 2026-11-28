const { query } = require('../config/database');

class Project {
  static async findAllByUser(userId, { page = 1, limit = 12, status, search } = {}) {
    const offset = (page - 1) * limit;
    const conditions = ['p.user_id = ?'];
    const params = [userId];

    if (status && status !== 'all') {
      conditions.push('p.status = ?');
      params.push(status);
    }

    if (search) {
      conditions.push('(p.name LIKE ? OR p.description LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    const whereClause = conditions.join(' AND ');

    const countRows = await query(
      `SELECT COUNT(*) AS total FROM projects p WHERE ${whereClause}`,
      params
    );
    const total = countRows[0]?.total || 0;

    const rows = await query(
      `SELECT p.*,
              COUNT(m.id) AS movie_count,
              MAX(m.status) AS latest_movie_status
       FROM projects p
       LEFT JOIN movies m ON m.project_id = p.id
       WHERE ${whereClause}
       GROUP BY p.id
       ORDER BY p.updated_at DESC
       LIMIT ? OFFSET ?`,
      [...params, Number(limit), Number(offset)]
    );

    return {
      projects: rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  static async findByIdAndUser(id, userId) {
    const rows = await query(
      `SELECT p.*, COUNT(m.id) AS movie_count
       FROM projects p
       LEFT JOIN movies m ON m.project_id = p.id
       WHERE p.id = ? AND p.user_id = ?
       GROUP BY p.id
       LIMIT 1`,
      [id, userId]
    );
    return rows[0] || null;
  }

  static async create({ userId, name, description = '', sourceLanguage = 'auto' }) {
    const result = await query(
      'INSERT INTO projects (user_id, name, description, source_language) VALUES (?, ?, ?, ?)',
      [userId, name, description, sourceLanguage]
    );
    return this.findByIdAndUser(result.insertId, userId);
  }

  static async update(id, userId, fields) {
    const allowed = ['name', 'description', 'status', 'source_language'];
    const updates = [];
    const params = [];

    for (const key of allowed) {
      if (fields[key] !== undefined) {
        updates.push(`${key} = ?`);
        params.push(fields[key]);
      }
    }

    if (updates.length === 0) return this.findByIdAndUser(id, userId);

    params.push(id, userId);
    await query(
      `UPDATE projects SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`,
      params
    );
    return this.findByIdAndUser(id, userId);
  }

  static async delete(id, userId) {
    const result = await query(
      'DELETE FROM projects WHERE id = ? AND user_id = ?',
      [id, userId]
    );
    return result.affectedRows > 0;
  }

  static async getStatsByUser(userId) {
    const rows = await query(
      `SELECT
        COUNT(DISTINCT p.id) AS total_projects,
        COUNT(DISTINCT CASE WHEN p.status = 'completed' THEN p.id END) AS completed_projects,
        COUNT(DISTINCT CASE WHEN p.status = 'processing' THEN p.id END) AS processing_projects,
        COUNT(DISTINCT m.id) AS total_movies,
        COALESCE(SUM(m.duration), 0) AS total_duration_seconds,
        COALESCE(SUM(p.translated_dialogues), 0) AS total_khmer_lines
       FROM projects p
       LEFT JOIN movies m ON m.project_id = p.id
       WHERE p.user_id = ?`,
      [userId]
    );
    return rows[0] || {
      total_projects: 0,
      completed_projects: 0,
      processing_projects: 0,
      total_movies: 0,
      total_duration_seconds: 0,
      total_khmer_lines: 0,
    };
  }
}

module.exports = Project;

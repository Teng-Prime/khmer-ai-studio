const { query } = require('../config/database');

class User {
  static async findByEmail(email) {
    const rows = await query(
      'SELECT id, name, email, password_hash, role, avatar_url, created_at, updated_at FROM users WHERE email = ? LIMIT 1',
      [email]
    );
    return rows[0] || null;
  }

  static async findById(id) {
    const rows = await query(
      'SELECT id, name, email, role, avatar_url, created_at, updated_at FROM users WHERE id = ? LIMIT 1',
      [id]
    );
    return rows[0] || null;
  }

  static async create({ name, email, passwordHash, role = 'user' }) {
    const result = await query(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [name, email, passwordHash, role]
    );
    return this.findById(result.insertId);
  }
}

module.exports = User;

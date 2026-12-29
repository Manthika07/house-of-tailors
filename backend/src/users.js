import db, { verifyPassword } from './db.js';

export { verifyPassword };

function mapUserRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    fullName: row.full_name,
    firstName: row.first_name,
    initials: row.initials,
    role: row.role,
    passwordHash: row.password_hash,
  };
}

export function findUserByIdentifier(identifier) {
  const normalized = String(identifier || '').trim().toLowerCase();
  if (!normalized) return null;
  const row = db
    .prepare(
      'SELECT * FROM users WHERE (LOWER(username) = ? OR LOWER(email) = ?) AND is_active = 1'
    )
    .get(normalized, normalized);
  return mapUserRow(row);
}

export function findUserById(id) {
  const row = db
    .prepare('SELECT * FROM users WHERE id = ? AND is_active = 1')
    .get(id);
  return mapUserRow(row);
}

export function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safeUser } = user;
  return safeUser;
}

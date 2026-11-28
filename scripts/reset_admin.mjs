import crypto from 'crypto';
import path from 'path';
import Database from 'better-sqlite3';

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function getArg(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return null;
  return process.argv[idx + 1];
}

const dbPath = path.resolve(process.env.HOTEL_DB_PATH || 'data/kashmir_hotel.db');
const db = new Database(dbPath);

if (process.argv.includes('--clear-all')) {
  db.prepare('DELETE FROM staff_users').run();
  console.log(`Cleared staff_users in ${dbPath}. Visit /admin to create the first OWNER account.`);
  process.exit(0);
}

const email = (getArg('--email') || '').trim().toLowerCase();
const newPassword = getArg('--password') || '';

if (!email || newPassword.length < 8) {
  console.error('Usage: node scripts/reset_admin.mjs --email <staff-email> --password <min-8-chars>');
  console.error('   or: node scripts/reset_admin.mjs --clear-all');
  process.exit(1);
}

const user = db.prepare('SELECT id, name, email, role, is_active FROM staff_users WHERE LOWER(email) = LOWER(?)').get(email);
if (!user) {
  console.error(`No staff account found with email: ${email}`);
  process.exit(1);
}

const nextHash = hashPassword(newPassword);
db.prepare("UPDATE staff_users SET password_hash = ?, is_active = 1, updated_at = datetime('now') WHERE id = ?").run(
  nextHash,
  user.id
);

console.log(`Password updated cleanly for ${user.email} (role: ${user.role}, id: ${user.id}).`);

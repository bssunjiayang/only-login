import bcrypt from "bcryptjs";
import type { RowDataPacket } from "mysql2";
import { getPool } from "./db";

export type AppUser = {
  id: number;
  email: string;
  displayName: string;
};

type UserRow = RowDataPacket & {
  id: number;
  email: string;
  password_hash: string;
  display_name: string;
};

export async function ensureUsersTable() {
  await getPool().execute(`
    CREATE TABLE IF NOT EXISTS users (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      email VARCHAR(255) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      display_name VARCHAR(100) NOT NULL DEFAULT 'User',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      last_login_at TIMESTAMP NULL DEFAULT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY uq_users_email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

export async function seedAdminUser() {
  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@example.com";
  const password = process.env.SEED_ADMIN_PASSWORD ?? "admin123456";
  const passwordHash = await bcrypt.hash(password, 12);

  await getPool().execute(
    `INSERT INTO users (email, password_hash, display_name)
     VALUES (:email, :passwordHash, 'Admin')
     ON DUPLICATE KEY UPDATE email = email`,
    { email, passwordHash }
  );
}

export async function verifyUserPassword(email: string, password: string) {
  await ensureUsersTable();
  await seedAdminUser();

  const [rows] = await getPool().execute<UserRow[]>(
    `SELECT id, email, password_hash, display_name
     FROM users
     WHERE email = :email
     LIMIT 1`,
    { email }
  );

  const row = rows[0];
  if (!row) return null;

  const passwordMatches = await bcrypt.compare(password, row.password_hash);
  if (!passwordMatches) return null;

  await getPool().execute(
    "UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = :id",
    { id: row.id }
  );

  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name
  } satisfies AppUser;
}

export async function findUserById(id: number) {
  await ensureUsersTable();

  const [rows] = await getPool().execute<UserRow[]>(
    `SELECT id, email, password_hash, display_name
     FROM users
     WHERE id = :id
     LIMIT 1`,
    { id }
  );

  const row = rows[0];
  if (!row) return null;

  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name
  } satisfies AppUser;
}

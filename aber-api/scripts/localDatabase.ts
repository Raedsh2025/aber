import type { ClientConfig } from 'pg';

export function localConfig(value: string | undefined): ClientConfig {
  if (!value) throw new Error('اضبط DATABASE_URL في ملف aber-api/.env أولاً.');
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('رابط قاعدة البيانات غير صالح. راجع ترميز كلمة المرور.');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.hash ||
    [...url.searchParams.keys()].some((k) => !['schema', 'sslmode'].includes(k)) ||
    (url.searchParams.has('schema') && url.searchParams.get('schema') !== 'public') ||
    (url.searchParams.has('sslmode') && url.searchParams.get('sslmode') !== 'disable')
  ) {
    throw new Error(
      'يجب أن يشير DATABASE_URL مباشرة إلى PostgreSQL المحلي على localhost أو 127.0.0.1.',
    );
  }
  const database = decodeURIComponent(url.pathname.slice(1));
  if (
    !database ||
    database.includes('/') ||
    ['postgres', 'template0', 'template1'].includes(database.toLowerCase())
  ) {
    throw new Error('حدّد اسم قاعدة مشروع عابر في نهاية DATABASE_URL.');
  }
  return {
    host: url.hostname === '[::1]' ? '::1' : url.hostname,
    port: Number(url.port || 5432),
    user: decodeURIComponent(url.username) || undefined,
    password: decodeURIComponent(url.password) || undefined,
    database,
    ssl: false,
    connectionTimeoutMillis: 5000,
  };
}

// Standalone SQL files keep their own transaction for pgAdmin. The CLI wraps
// both upgrades and their postconditions in one transaction.
export function upgradeBody(sql: string): string {
  const match = sql.match(/^((?:\s*--[^\n]*\n)*)\s*BEGIN;([\s\S]*)COMMIT;\s*$/i);
  if (!match || /^\s*(BEGIN|COMMIT|ROLLBACK);/im.test(match[2]))
    throw new Error('تعذر التحقق من حدود معاملة التحديث.');
  return match[2];
}

export function installationFiles(files: string[]): string[] {
  const sql = files.filter((name) => name.endsWith('.sql')).sort();
  if (
    sql.length < 11 ||
    sql.some((name, i) => !name.startsWith(String(i + 1).padStart(3, '0') + '_'))
  )
    throw new Error('ملفات تأسيس قاعدة البيانات ناقصة أو مكررة. راجع db/migrations.');
  return sql;
}

export function createDatabaseSQL(name: string | undefined): string {
  if (!name || !/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(name))
    throw new Error('استخدم اسم قاعدة محلية بسيطاً مثل aber_local.');
  return `CREATE DATABASE "${name}" TEMPLATE template0 ENCODING 'UTF8'`;
}

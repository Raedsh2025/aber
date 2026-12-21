import 'dotenv/config';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, renameSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { join } from 'node:path';
import { localConfig } from './localDatabase';

function backup() {
  const config = localConfig(process.env.DATABASE_URL);
  const name = config.database;
  if (!name || !/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(name))
    throw new Error('تحقق من اسم قاعدة عابر المحلية');
  const folder = join(homedir(), 'AberBackups');
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const output = mkdtempSync(join(folder, name + '-' + stamp + '-'));
  const temp = join(output, 'incomplete.dump');
  const file = join(output, 'aber.dump');
  const env = {
    ...process.env,
    PGHOSTADDR: undefined,
    PGPASSWORD: typeof config.password === 'string' ? config.password : '',
    PGSSLMODE: 'disable',
    PGSERVICE: undefined,
  };
  execFileSync(
    'pg_dump',
    [
      '--no-password',
      '--host',
      config.host!,
      '--port',
      String(config.port),
      '--username',
      config.user ?? userInfo().username,
      '--format=custom',
      '--file',
      temp,
      name,
    ],
    { env, stdio: 'inherit' },
  );
  execFileSync('pg_restore', ['--list', temp], { stdio: ['ignore', 'ignore', 'inherit'] });
  renameSync(temp, file);
  console.log('تم إنشاء النسخة والتحقق من قراءة فهرسها', file);
}
try {
  backup();
} catch (error) {
  console.error(
    error instanceof Error && /[ء-ي]/.test(error.message)
      ? error.message
      : 'تعذّر النسخ. تحقّق من الاتصال ومن وجود pg_dump وpg_restore في PATH بإصدار متوافق مع الخادم. لا تستخدم ملف incomplete.dump.',
  );
  process.exitCode = 1;
}

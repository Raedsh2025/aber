import { describe, expect, it } from 'vitest';
import { installationFiles, createDatabaseSQL, localConfig, upgradeBody } from './localDatabase';
describe('local database updates', () => {
  it('uses the database in the local connection URL', () => {
    expect(localConfig('postgresql://postgres:a%40b@localhost:5433/aber_db')).toMatchObject({
      database: 'aber_db',
      password: 'a@b',
      port: 5433,
    });
  });
  it.each([
    undefined,
    'postgres://host.example/db',
    'postgres://localhost/postgres',
    'postgres://localhost/db?host=example.com',
    'postgres://localhost/',
  ])('rejects unsafe or missing targets', (url) => expect(() => localConfig(url)).toThrow());
  it('preserves PL/pgSQL blocks but rejects a premature commit', () => {
    expect(upgradeBody('-- test\r\nBEGIN;\r\nDO $$ BEGIN END $$;\nCOMMIT;')).toContain('BEGIN END');
    expect(() => upgradeBody('BEGIN;\nCOMMIT;\nCOMMIT;')).toThrow();
  });
});

describe('new laptop', () => {
  it('orders all installation scripts and rejects gaps or duplicates', () => {
    const files = [
      '001_a.sql',
      '002_b.sql',
      '003_c.sql',
      '004_d.sql',
      '005_e.sql',
      '006_f.sql',
      '007_g.sql',
      '008_h.sql',
      '009_i.sql',
      '010_j.sql',
      '011_k.sql',
    ];
    expect(() => installationFiles(files.slice(0, -1))).toThrow();
    expect(installationFiles([...files].reverse())).toEqual(files);
    expect(() => installationFiles(files.slice(1))).toThrow();
    expect(() => installationFiles([...files, '005_f.sql'])).toThrow();
  });
  it('validates database identifiers before creation', () => {
    expect(createDatabaseSQL('aber_local')).toContain('"aber_local"');
    for (const name of [undefined, 'a'.repeat(64), 'db"test', 'bad-name'])
      expect(() => createDatabaseSQL(name)).toThrow();
  });
});

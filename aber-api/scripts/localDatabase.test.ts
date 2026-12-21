import { describe, expect, it } from 'vitest';
import { localConfig, upgradeBody } from './localDatabase';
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

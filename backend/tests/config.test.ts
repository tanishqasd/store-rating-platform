import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
describe('production security configuration', () => {
  const run = (code: string, overrides: Record<string, string> = {}) =>
    spawnSync(
      process.execPath,
      ['--import', 'tsx', '--input-type=module', '-e', code],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          NODE_ENV: 'production',
          APP_ORIGIN: 'https://storerate.example',
          ...overrides,
        },
        encoding: 'utf8',
        windowsHide: true,
      },
    );
  it('enables Secure, HttpOnly and SameSite cookies', () => {
    const r = run(
      "const {cookieOptions}=await import('./backend/src/middleware/auth.ts');console.log(JSON.stringify(cookieOptions));",
    );
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout.trim())).toMatchObject({
      secure: true,
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    });
  });
  it('refuses an HTTP production origin', () => {
    const r = run("await import('./backend/src/config.ts');", {
      APP_ORIGIN: 'http://example.com',
    });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain('HTTPS APP_ORIGIN');
  });
  it('refuses placeholder JWT secrets', () => {
    const r = run("await import('./backend/src/config.ts');", {
      JWT_SECRET: 'REPLACE_WITH_A_RANDOM_SECRET_OF_AT_LEAST_32_CHARACTERS',
    });
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain('Replace the example JWT secret');
  });
  it('limits login attempts and returns consistent JSON', () => {
    const r = run(
      "const {app}=await import('./backend/src/app.ts');const {default:request}=await import('supertest');let response;for(let i=0;i<31;i++)response=await request(app).post('/api/auth/login').set('Origin','https://storerate.example').send({});console.log(JSON.stringify({status:response.status,body:response.body}));const {db}=await import('./backend/src/db.ts');await db.$disconnect();",
    );
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout.trim())).toMatchObject({
      status: 429,
      body: {
        error: { message: 'Too many attempts. Try again in 15 minutes.' },
      },
    });
  });
});

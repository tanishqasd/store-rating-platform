import { test, expect, type Page } from '@playwright/test';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
dotenv.config({ path: 'backend/.env' });
const root = process.cwd(),
  databaseUrl = process.env.E2E_DATABASE_URL;
if (
  !databaseUrl ||
  new URL(databaseUrl).pathname !== '/storerate_e2e_test' ||
  !['127.0.0.1', 'localhost', '[::1]'].includes(
    new URL(databaseUrl).hostname,
  ) ||
  new URL(databaseUrl).pathname === new URL(process.env.DATABASE_URL!).pathname
)
  throw new Error(
    'Set E2E_DATABASE_URL to the distinct local PostgreSQL database storerate_e2e_test.',
  );
const env = {
  ...process.env,
  DATABASE_URL: databaseUrl,
  NODE_ENV: 'test',
  PORT: '3002',
  APP_ORIGIN: 'http://127.0.0.1:5181',
  ALLOW_DEMO_SEED: 'true',
};
const db = new PrismaClient({ datasourceUrl: databaseUrl });
let backend: ChildProcess;
let frontend: import('vite').ViteDevServer;
async function startBackend() {
  backend = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    cwd: path.join(root, 'backend'),
    env,
    stdio: 'ignore',
    windowsHide: true,
  });
  for (let attempt = 0; attempt < 100; attempt++) {
    if (backend.exitCode !== null)
      throw new Error('Test backend exited during startup.');
    try {
      if ((await fetch('http://127.0.0.1:3002/api/health')).ok) return;
    } catch {
      /* Wait for readiness. */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Test backend did not become ready.');
}
async function stopBackend() {
  if (backend?.exitCode === null) {
    const done = new Promise<void>((resolve) =>
      backend.once('exit', () => resolve()),
    );
    backend.kill();
    await done;
  }
}
const demoPassword = 'StoreRate!2026',
  memberEmail = 'workflow-member@test.local',
  newOwnerEmail = 'workflow-owner@test.local',
  storeName = 'Workflow Neighbourhood Market';
async function login(page: Page, email: string, password = demoPassword) {
  await page.goto('/login');
  await page.getByLabel('Email address', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login(?:\?|$)/);
}
async function logout(page: Page) {
  const mobile = await page
    .getByRole('button', { name: 'Open navigation' })
    .isVisible();
  if (mobile)
    await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
}
async function fillPerson(
  page: Page,
  email: string,
  name = 'Workflow Customer Full Name',
) {
  await page.getByLabel('Full name', { exact: true }).fill(name);
  await page.getByLabel('Email address', { exact: true }).fill(email);
  await page
    .getByLabel('Address', { exact: true })
    .fill('58 Workflow Road, Pune');
  await page.getByLabel('Password', { exact: true }).fill(demoPassword);
}
test.describe.serial('real PostgreSQL browser workflows', () => {
  let unexpectedErrors: string[] = [];
  test.beforeEach(async ({ page }) => {
    unexpectedErrors = [];
    page.on('pageerror', (error) => unexpectedErrors.push(error.message));
  });
  test.afterEach(() => expect(unexpectedErrors).toEqual([]));
  test.beforeAll(async () => {
    let r = spawnSync(
      process.execPath,
      [
        'node_modules/prisma/build/index.js',
        'migrate',
        'deploy',
        '--schema',
        'backend/prisma/schema.prisma',
      ],
      { env, encoding: 'utf8', windowsHide: true },
    );
    if (r.status !== 0) throw new Error(r.stdout + r.stderr);
    await db.rating.deleteMany();
    await db.store.deleteMany();
    await db.session.deleteMany();
    await db.user.deleteMany();
    r = spawnSync(process.execPath, ['--import', 'tsx', 'prisma/seed.ts'], {
      cwd: path.join(root, 'backend'),
      env,
      encoding: 'utf8',
      windowsHide: true,
    });
    if (r.status !== 0) throw new Error(r.stdout + r.stderr);
    fs.mkdirSync('docs/screenshots', { recursive: true });
    await startBackend();
    const { createServer } = await import('vite');
    frontend = await createServer({
      root: path.join(root, 'frontend'),
      configFile: path.join(root, 'frontend/vite.config.ts'),
      server: {
        port: 5181,
        host: '127.0.0.1',
        strictPort: true,
        proxy: {
          '/api': { target: 'http://127.0.0.1:3002', changeOrigin: false },
        },
      },
    });
    await frontend.listen();
  });
  test.afterAll(async () => {
    await frontend?.close();
    await stopBackend();
    await db.$disconnect();
  });
  test('administrator creates users, owner and store; filters, sorts and inspects details', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await login(page, 'admin@storerate.local');
    await expect(
      page.getByRole('heading', { name: 'Overview', exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: 'docs/screenshots/admin-dashboard.png',
      fullPage: true,
    });
    await page.getByRole('link', { name: 'Add a user', exact: true }).click();
    await fillPerson(page, 'workflow-created@test.local');
    await page
      .getByRole('button', { name: 'Create user', exact: true })
      .dblclick();
    await expect(
      page.getByRole('heading', { name: 'User management', exact: true }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Add user', exact: true }).click();
    await fillPerson(page, newOwnerEmail, 'Workflow Store Owner Full Name');
    await page
      .getByRole('combobox', { name: 'Role', exact: true })
      .selectOption('STORE_OWNER');
    await page
      .getByRole('button', { name: 'Create user', exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: 'User management', exact: true }),
    ).toBeVisible();
    await page.getByLabel('Email', { exact: true }).fill('WORKFLOW-OWNER');
    await page
      .getByRole('button', { name: 'Apply filters', exact: true })
      .click();
    await expect(
      page.getByRole('link', {
        name: 'Workflow Store Owner Full Name',
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole('link', {
        name: 'Workflow Store Owner Full Name',
        exact: true,
      })
      .click();
    await expect(
      page.getByText('No store assigned', { exact: true }),
    ).toBeVisible();
    await page.goto('/admin/stores/new');
    await page.getByLabel('Owner assignment').selectOption('existing');
    await page.getByLabel('Find owner by email').fill(newOwnerEmail);
    await expect(
      page
        .getByLabel('Store owner', { exact: true })
        .getByRole('option', { name: new RegExp(newOwnerEmail) }),
    ).toHaveCount(1);
    await page.getByLabel('Store owner', { exact: true }).selectOption({
      label: `Workflow Store Owner Full Name (${newOwnerEmail})`,
    });
    await page.getByLabel('Store name', { exact: true }).fill(storeName);
    await page
      .getByLabel('Store email address', { exact: true })
      .fill('workflow-store@test.local');
    await page
      .getByLabel('Store address', { exact: true })
      .fill('58 Workflow Road, Pune');
    await page
      .getByRole('button', { name: 'Create store', exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Store management', exact: true }),
    ).toBeVisible();
    await page
      .getByRole('searchbox', { name: 'Name', exact: true })
      .fill('WORKFLOW');
    await page
      .getByRole('searchbox', { name: 'Address', exact: true })
      .fill('pune');
    await page
      .getByRole('button', { name: 'Apply filters', exact: true })
      .click();
    await expect(page.getByText(storeName, { exact: true })).toBeVisible();
    await expect(
      page.getByText('Not yet rated', { exact: true }),
    ).toBeVisible();
    for (const label of [
      'Name',
      'Email address',
      'Address',
      'Overall rating',
    ]) {
      await page.getByRole('button', { name: label, exact: true }).click();
      await page.getByRole('button', { name: label, exact: true }).click();
    }
    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByText('Page 2 of 2', { exact: true })).toBeVisible();
    await logout(page);
    expect(errors).toEqual([]);
  });
  test('member registers, submits, edits and persists a rating after browser refresh and backend restart', async ({
    page,
  }) => {
    await page.goto('/register');
    await fillPerson(page, memberEmail);
    await page
      .getByRole('button', { name: 'Create account', exact: true })
      .click();
    await expect(
      page.getByText('Account created. You can now log in.'),
    ).toBeVisible();
    await login(page, memberEmail);
    await expect(
      page.getByRole('heading', { name: 'Find your next favourite' }),
    ).toBeVisible();
    await page.getByLabel('Store name', { exact: true }).fill('WORKFLOW');
    await page
      .getByRole('searchbox', { name: 'Address', exact: true })
      .fill('pune');
    await page
      .getByRole('button', { name: 'Apply filters', exact: true })
      .click();
    await expect(page.getByRole('heading', { name: storeName })).toBeVisible();
    await page.getByRole('button', { name: 'Rate store', exact: true }).click();
    await page.getByRole('radio', { name: '4 stars', exact: true }).check();
    await page
      .getByRole('button', { name: 'Save rating', exact: true })
      .click();
    await expect(page.getByText('4 / 5', { exact: true })).toBeVisible();
    await page
      .getByRole('button', { name: 'Edit rating', exact: true })
      .click();
    await page.getByRole('radio', { name: '5 stars', exact: true }).check();
    await page
      .getByRole('button', { name: 'Save rating', exact: true })
      .dblclick();
    await expect(page.getByText('5 / 5', { exact: true })).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Find your next favourite' }),
    ).toBeVisible();
    await stopBackend();
    await startBackend();
    await page.reload();
    await page.getByLabel('Store name', { exact: true }).fill('Workflow');
    await page
      .getByRole('button', { name: 'Apply filters', exact: true })
      .click();
    await expect(page.getByText('5 / 5', { exact: true })).toBeVisible();
    const member = await db.user.findUniqueOrThrow({
      where: { email: memberEmail },
    });
    expect(await db.rating.count({ where: { userId: member.id } })).toBe(1);
    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    await expect(page.locator('.store-card').first()).toBeVisible();
    await page.screenshot({
      path: 'docs/screenshots/member-directory.png',
      fullPage: true,
    });
    await logout(page);
    await login(page, memberEmail);
    await page.goto('/admin/users');
    await expect(
      page.getByRole('heading', { name: 'This page needs a different role.' }),
    ).toBeVisible();
  });
  test('owner sees updated average and customers without private contact information', async ({
    page,
  }) => {
    await login(page, newOwnerEmail);
    await expect(
      page.getByRole('heading', { name: storeName, exact: true }),
    ).toBeVisible();
    await expect(page.getByText('5.0', { exact: true })).toBeVisible();
    await page.screenshot({
      path: 'docs/screenshots/owner-dashboard.png',
      fullPage: true,
    });
    await page
      .getByRole('link', { name: 'View customer ratings', exact: true })
      .click();
    await expect(
      page.getByText('Workflow Customer Full Name', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(memberEmail, { exact: true })).toHaveCount(0);
    for (const label of [
      'Customer name',
      'Rating',
      'Last submitted / updated',
    ]) {
      await page.getByRole('button', { name: label, exact: true }).click();
      await page.getByRole('button', { name: label, exact: true }).click();
    }
    await page
      .getByRole('searchbox', { name: 'Customer name', exact: true })
      .fill('no-such-customer');
    await page
      .getByRole('button', { name: 'Apply filters', exact: true })
      .click();
    await expect(
      page.getByText('No customer ratings match this view yet.'),
    ).toBeVisible();
    await logout(page);
  });
  test('administrator sees live counts and associated-store average', async ({
    page,
  }) => {
    await login(page, 'admin@storerate.local');
    const counts = {
      users: await db.user.count(),
      stores: await db.store.count(),
      ratings: await db.rating.count(),
    };
    for (const [label, value] of [
      ['Registered users', counts.users],
      ['Registered stores', counts.stores],
      ['Submitted ratings', counts.ratings],
    ] as const)
      await expect(
        page.locator('.stat').filter({ hasText: label }).locator('strong'),
      ).toHaveText(String(value));
    await page.goto('/admin/users');
    await page.getByLabel('Email', { exact: true }).fill(newOwnerEmail);
    await page
      .getByRole('button', { name: 'Apply filters', exact: true })
      .click();
    await page
      .getByRole('link', {
        name: 'Workflow Store Owner Full Name',
        exact: true,
      })
      .click();
    await expect(page.getByText(storeName, { exact: true })).toBeVisible();
    await expect(page.getByText('5.0', { exact: true })).toBeVisible();
  });
  test('validation, keyboard navigation and not-found state', async ({
    page,
  }) => {
    await page.goto('/register');
    await page
      .getByRole('button', { name: 'Create account', exact: true })
      .click();
    await expect(
      page.getByText('Name must contain at least 20 characters.'),
    ).toBeVisible();
    await page.getByLabel('Full name', { exact: true }).fill('x'.repeat(19));
    await page
      .getByRole('button', { name: 'Create account', exact: true })
      .click();
    await expect(page.getByLabel('Full name', { exact: true })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    await page.goto('/login');
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('link', { name: 'Skip to content' }),
    ).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(
      page.getByLabel('Email address', { exact: true }),
    ).toBeFocused();
    await page.goto('/does-not-exist');
    await expect(
      page.getByRole('heading', { name: 'We couldn’t find that page.' }),
    ).toBeVisible();
  });
  test('real loading, network failure, recovery and empty results', async ({
    page,
  }) => {
    await login(page, memberEmail);
    await expect(
      page.getByRole('heading', { name: 'Find your next favourite' }),
    ).toBeVisible();
    await page.route('**/api/stores?**', (route) => route.abort());
    await page.reload();
    await expect(page.getByRole('alert')).toContainText('Unable to connect', {
      timeout: 15000,
    });
    await page.unroute('**/api/stores?**');
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
    await expect(page.locator('.store-card').first()).toBeVisible();
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => {
      release = r;
    });
    await page.route('**/api/stores?**', async (route) => {
      await gate;
      await route.continue();
    });
    await page
      .getByLabel('Store name', { exact: true })
      .fill('nothing-matches-this');
    await page
      .getByRole('button', { name: 'Apply filters', exact: true })
      .click();
    await expect(page.getByRole('status')).toContainText('Loading');
    release();
    await expect(
      page.getByText('No stores match your search. Try clearing the filters.'),
    ).toBeVisible();
    await page.unroute('**/api/stores?**');
  });
  test('desktop, tablet and mobile remain usable without page overflow', async ({
    page,
  }) => {
    await login(page, memberEmail);
    await expect(page.locator('.store-card').first()).toBeVisible();
    for (const viewport of [
      { width: 1440, height: 1000 },
      { width: 820, height: 1180 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      if (viewport.width === 390) {
        await page.getByRole('button', { name: 'Open navigation' }).click();
        await expect(
          page.getByRole('link', { name: 'Password settings', exact: true }),
        ).toBeVisible();
        await page.getByRole('button', { name: 'Close navigation' }).click();
        await page.screenshot({
          path: 'docs/screenshots/member-mobile.png',
          fullPage: true,
        });
      }
      await page.getByLabel('Store name', { exact: true }).fill('workflow');
      await page
        .getByRole('button', { name: 'Apply filters', exact: true })
        .click();
      await expect(
        page.getByRole('heading', { name: storeName }),
      ).toBeVisible();
    }
    await page
      .getByRole('button', { name: 'Edit rating', exact: true })
      .click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
  test('independent audit of remaining admin forms, nested owner, empty owner and stored XSS', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await login(page, 'admin@storerate.local');
    await page.goto('/admin/users/new');
    await fillPerson(
      page,
      'browser-admin@test.local',
      'Browser Administrator Account',
    );
    await page
      .getByRole('combobox', { name: 'Role', exact: true })
      .selectOption('ADMIN');
    await page
      .getByRole('button', { name: 'Create user', exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: 'User management', exact: true }),
    ).toBeVisible();
    for (const label of ['Name', 'Email address', 'Address', 'Role']) {
      await page.getByRole('button', { name: label, exact: true }).click();
      await page.getByRole('button', { name: label, exact: true }).click();
    }
    await page
      .getByRole('searchbox', { name: 'Name', exact: true })
      .fill('BROWSER');
    await page
      .getByRole('combobox', { name: 'Role', exact: true })
      .selectOption('ADMIN');
    await page
      .getByRole('button', { name: 'Apply filters', exact: true })
      .click();
    await expect(
      page.getByRole('link', {
        name: 'Browser Administrator Account',
        exact: true,
      }),
    ).toBeVisible();
    await page.screenshot({
      path: 'docs/screenshots/admin-users.png',
      fullPage: true,
    });
    await page.goto('/admin/users/new');
    await fillPerson(page, 'browser-admin@test.local');
    await page
      .getByRole('button', { name: 'Create user', exact: true })
      .click();
    await expect(page.getByRole('alert')).toContainText('already in use');
    await page.getByRole('link', { name: 'Cancel', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'User management', exact: true }),
    ).toBeVisible();
    await page.goto('/admin/stores/new');
    await page.getByRole('link', { name: 'Cancel', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Store management', exact: true }),
    ).toBeVisible();
    await page.goto('/admin/stores/new');
    await page.getByLabel('Owner assignment').selectOption('new');
    await page
      .getByLabel('Store name', { exact: true })
      .fill('Browser Provisioned Local Store');
    await page
      .getByLabel('Store email address', { exact: true })
      .fill('browser-provisioned@test.local');
    await page
      .getByLabel('Store address', { exact: true })
      .fill('A local address');
    await page
      .getByLabel('Owner full name', { exact: true })
      .fill('Browser Provisioned Store Owner');
    await page
      .getByLabel('Owner email address', { exact: true })
      .fill('browser-provisioned-owner@test.local');
    await page
      .getByLabel('Owner address', { exact: true })
      .fill('A local address');
    await page.getByLabel('Owner password', { exact: true }).fill(demoPassword);
    await page
      .getByRole('button', { name: 'Create store', exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Store management', exact: true }),
    ).toBeVisible();
    const payload = '<img src=x onerror="window.pwned=1">';
    const result = await page.request.post('/api/admin/stores', {
      headers: { Origin: 'http://127.0.0.1:5181' },
      data: {
        name: payload,
        email: 'xss@test.local',
        address: 'Safe rendering test',
      },
    });
    expect(result.status()).toBe(201);
    await logout(page);
    await login(page, 'browser-provisioned-owner@test.local');
    await expect(
      page.getByText('Not yet rated', { exact: true }),
    ).toBeVisible();
    await page
      .getByRole('link', { name: 'View customer ratings', exact: true })
      .click();
    await expect(
      page.getByText('No customer ratings match this view yet.'),
    ).toBeVisible();
    await logout(page);
    await login(page, memberEmail);
    for (const sort of ['address', 'averageRating', 'name']) {
      await page.getByLabel('Sort by', { exact: true }).selectOption(sort);
      await expect(page.locator('.store-card').first()).toBeVisible();
      await page
        .getByRole('button', { name: 'Ascending', exact: true })
        .click();
      await expect(page.locator('.store-card').first()).toBeVisible();
      await page
        .getByRole('button', { name: 'Descending', exact: true })
        .click();
    }
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByText('Page 2 of 2', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Previous', exact: true }).click();
    await page.getByLabel('Store name', { exact: true }).fill('window.pwned');
    await page
      .getByRole('button', { name: 'Apply filters', exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: payload, exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => (window as unknown as Record<string, unknown>).pwned,
      ),
    ).toBeUndefined();
    expect(await page.locator('.store-card img').count()).toBe(0);
    expect(errors).toEqual([]);
  });
  test('each role changes password and returns to login with old sessions revoked', async ({
    page,
  }) => {
    for (const email of [memberEmail, newOwnerEmail, 'admin@storerate.local']) {
      await login(page, email);
      await page.goto('/settings');
      await page
        .getByLabel('Current password', { exact: true })
        .fill(demoPassword);
      await page
        .getByLabel('New password', { exact: true })
        .fill('ChangedPass!');
      await page
        .getByRole('button', { name: 'Update password', exact: true })
        .click();
      await expect(page).toHaveURL(/\/login/);
      await login(page, email, 'ChangedPass!');
      await expect(page).not.toHaveURL(/\/login/);
      await logout(page);
    }
  });
});

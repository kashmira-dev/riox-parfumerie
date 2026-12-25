import { test, expect } from '@playwright/test';

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};

const APP_URL = (env.RIOX_APP_URL || 'https://kashmira-dev.github.io/riox-parfumerie/').replace(/\/?$/, '/');
const API_BASE = 'https://riox-parfumerie-api.kanjibloom-official.workers.dev';

const SAMPLE_CART = [
  {
    perfumeId: 'test-perfume-1',
    name: 'Lattafa Ramz Gold',
    subtitle: 'Extrait de Parfum',
    image: 'https://via.placeholder.com/100',
    size: '100ml',
    qty: 1,
    unitPrice: 89,
  },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

test.describe('RIOX Parfumerie Smoke & Checkout QA', () => {
  test('Worker health endpoint responds 200', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/health`);
    expect(res.status()).toBe(200);
  });

  test('Guest sees Sign In / Register option on checkout', async ({ page }) => {
    await page.addInitScript((cart) => {
      localStorage.setItem('riox_region', 'UAE');
      localStorage.setItem('riox_cart', JSON.stringify(cart));
    }, SAMPLE_CART);

    await page.goto(`${APP_URL}checkout`, { waitUntil: 'domcontentloaded' });

    await expect(page.getByText('Guest Checkout')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Sign In / Register')).toBeVisible();
    await expect(page.getByText('Where should we deliver?')).toBeVisible();
  });

  test('Unauthenticated visitor is blocked from admin console', async ({ page }) => {
    await page.goto(`${APP_URL}admin`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByText(/RIOX ADMIN SIGN IN/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/RIOX ATELIER CONSOLE/i)).toHaveCount(0);
  });

  test('Signed-in user hides guest banner and prefills profile fields', async ({ page }) => {
    const testEmail = (env.RIOX_TEST_EMAIL || env.QA_USER_EMAIL)?.trim();
    const testPassword = (env.RIOX_TEST_PASSWORD || env.QA_USER_PASSWORD)?.trim();
    test.skip(!testEmail || !testPassword, 'Set RIOX_TEST_EMAIL & RIOX_TEST_PASSWORD for auth test');

    await page.addInitScript((cart) => {
      localStorage.setItem('riox_region', 'UAE');
      localStorage.setItem('riox_cart', JSON.stringify(cart));
    }, SAMPLE_CART);

    await page.goto(`${APP_URL}account`, { waitUntil: 'domcontentloaded' });

    const accountForm = page
      .locator('main form, form')
      .filter({ has: page.locator('input[type="password"]') })
      .first();

    const emailByLabel = accountForm.getByLabel(/email address/i);
    const emailInput = (await emailByLabel.count())
      ? emailByLabel.first()
      : accountForm.locator('input[type="email"], input[placeholder*="email" i]').first();

    const passwordByLabel = accountForm.getByLabel(/password/i);
    const passwordInput = (await passwordByLabel.count())
      ? passwordByLabel.first()
      : accountForm.locator('input[type="password"]').first();

    const signInButton = accountForm.getByRole('button', { name: /sign in/i }).first();

    await expect(emailInput).toBeVisible({ timeout: 15000 });
    await emailInput.fill(testEmail!);
    await passwordInput.fill(testPassword!);

    const signInResponsePromise = page.waitForResponse(
      (res) => res.url().includes('accounts:signInWithPassword') && res.request().method() === 'POST',
      { timeout: 20000 },
    );

    await signInButton.click();

    const signInRes = await signInResponsePromise;
    if (!signInRes.ok()) {
      const errBody = await signInRes.text();
      throw new Error(`Firebase signInWithPassword failed: ${signInRes.status()} ${errBody}`);
    }

    const memberBadge = page.getByText(/RioX Privé Member/i);
    const authErrorBanner = page.locator('.text-red-300').first();

    await expect(memberBadge.or(authErrorBanner)).toBeVisible({ timeout: 20000 });
    if (await authErrorBanner.isVisible()) {
      const errText = await authErrorBanner.innerText();
      throw new Error(`Login failed on /account: ${errText}`);
    }

    // Allow Firebase IndexedDB/local persistence to flush before SPA navigation.
    await page.waitForTimeout(400);

    // Prefer client-side SPA navigation so GitHub Pages 404 fallback does not trigger a hard reload.
    const checkoutLink = page
      .locator('a[href$="/checkout"], button')
      .filter({ hasText: /checkout/i })
      .first();

    if (await checkoutLink.isVisible().catch(() => false)) {
      await checkoutLink.click();
    } else {
      await page.evaluate(() => {
        const base = window.location.pathname.replace(/\/account\/?$/, '');
        window.history.pushState({}, '', `${base}/checkout`);
        window.dispatchEvent(new PopStateEvent('popstate'));
      });
    }

    await expect(page.getByText('Where should we deliver?')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Guest Checkout')).toBeHidden({ timeout: 15000 });

    const checkoutEmailInput = page.locator('input[type="email"]').first();
    await expect(checkoutEmailInput).toBeVisible({ timeout: 15000 });
    await expect(checkoutEmailInput).toHaveValue(new RegExp(`^${escapeRegex(testEmail!)}$`, 'i'), {
      timeout: 15000,
    });
  });
});
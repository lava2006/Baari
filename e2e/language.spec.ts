import { expect, test } from '@playwright/test';

test('language defaults to English, switches to Hindi, and persists across reload', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'Hold your place in line without standing in it.' })).toBeVisible();

  // Toggle button always shows both names
  await expect(page.getByRole('button', { name: 'English' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'हिन्दी' })).toBeVisible();

  await page.getByRole('button', { name: 'हिन्दी' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
  await expect(page.getByRole('heading', { name: 'लाइन में खड़े हुए बिना अपनी जगह पक्की करें।' })).toBeVisible();

  // Persists after reload
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
  await expect(page.getByRole('heading', { name: 'लाइन में खड़े हुए बिना अपनी जगह पक्की करें।' })).toBeVisible();
});

test('bad queue id and bad token id show friendly 404 messages', async ({ page }) => {
  await page.goto('/q/NOPE99/join?k=badkey');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();

  await page.goto('/t/noSuchTok1');
  await expect(page.getByRole('heading', { name: 'Token not found' })).toBeVisible();
});

import { expect, test } from '@playwright/test';

test('offline and stale states hide estimates honestly and show banners', async ({ page }) => {
  await page.goto('/t/demoTok047?demo=1');
  await expect(page.getByText('AIIMS Gate 2 — General OPD')).toBeVisible();

  // Open scenario panel and toggle stale
  await page.getByRole('button', { name: 'Demo Panel' }).click();
  await page.getByRole('button', { name: /Stale:/i }).click();
  await expect(page.getByText('Estimate unavailable')).toBeVisible();

  // Toggle offline
  await page.getByRole('button', { name: /Offline:/i }).click();
  await expect(page.getByText(/No internet/i)).toBeVisible();

  // Turn offline back off and reset
  await page.getByRole('button', { name: /Offline:/i }).click();
  await page.getByRole('button', { name: 'Reset demo' }).click();
});

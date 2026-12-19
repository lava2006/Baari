import { expect, test } from '@playwright/test';

const MOCK_DB_KEY = 'baari:mock-db-v2';
const IS_REAL = process.env.VITE_API_MODE === 'real';

test('full queue lifecycle across operator and two families', async ({ browser }) => {
  const opCtx = await browser.newContext({ viewport: { width: 360, height: 800 } });
  const fam1Ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
  const fam2Ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });

  const opPage = await opCtx.newPage();
  const fam1Page = await fam1Ctx.newPage();
  const fam2Page = await fam2Ctx.newPage();

  // 1. Operator creates queue at /new
  await opPage.goto('/new');
  await expect(opPage.getByRole('heading', { name: 'Start a queue' })).toBeVisible();
  await opPage.getByLabel('Place name').fill('City Hospital Gate 1');
  await opPage.getByLabel('4-digit PIN').fill('4321');
  await opPage.getByRole('button', { name: 'Create queue' }).click();
  await expect(opPage.getByRole('heading', { name: 'Your queue is ready' })).toBeVisible();

  // 2. Open poster
  await opPage.getByRole('button', { name: 'Open gate poster' }).click();
  await expect(opPage.getByRole('heading', { name: 'City Hospital Gate 1' })).toBeVisible();

  const posterMatch = /\/q\/([^/]+)\/poster/.exec(opPage.url());
  expect(posterMatch?.[1]).toBeTruthy();
  const queueId = decodeURIComponent(posterMatch?.[1] ?? '');

  const joinKey = await opPage.evaluate(
    ([qid]) => localStorage.getItem(`baari:op-joinkey:${qid}`) || '',
    [queueId] as const
  );
  expect(joinKey).toBeTruthy();
  const joinUrl = `/q/${queueId}/join?k=${joinKey}`;

  // In mock mode, separate browser contexts share the simulated DB via localStorage.
  // In real mode, all three browser contexts talk directly to the live HTTP backend!
  if (!IS_REAL) {
    const mockDb = await opPage.evaluate((k) => localStorage.getItem(k), MOCK_DB_KEY);
    await fam1Page.goto('/');
    await fam1Page.evaluate(([k, raw]) => { if (raw) localStorage.setItem(k, raw); }, [MOCK_DB_KEY, mockDb] as const);
  }

  // 3. Family 1 joins -> gets token #1
  await fam1Page.goto(joinUrl);
  await fam1Page.getByRole('button', { name: 'Take a number' }).click();
  await expect(fam1Page).toHaveURL(/\/t\//);
  await expect(fam1Page.getByText('Waiting', { exact: true })).toBeVisible();

  // Reopening join redirects back to same token (device idempotency)
  const fam1Url = fam1Page.url();
  await fam1Page.goto(joinUrl);
  await expect(fam1Page).toHaveURL(fam1Url);

  if (!IS_REAL) {
    const afterFam1 = await fam1Page.evaluate((k) => localStorage.getItem(k), MOCK_DB_KEY);
    await fam2Page.goto('/');
    await fam2Page.evaluate(([k, raw]) => { if (raw) localStorage.setItem(k, raw); }, [MOCK_DB_KEY, afterFam1] as const);
  }

  // 4. Family 2 joins -> gets token #2
  await fam2Page.goto(joinUrl);
  await fam2Page.getByRole('button', { name: 'Take a number' }).click();
  await expect(fam2Page).toHaveURL(/\/t\//);

  if (!IS_REAL) {
    const afterFam2 = await fam2Page.evaluate((k) => localStorage.getItem(k), MOCK_DB_KEY);
    await opPage.evaluate(([k, raw]) => { if (raw) localStorage.setItem(k, raw); }, [MOCK_DB_KEY, afterFam2] as const);
  }

  // 5. Operator starts serving -> calls #1, then Not here (#1 missed, #2 called), Recall #1, Pause, Close
  await opPage.goto(`/q/${queueId}/operator`);
  await opPage.getByRole('button', { name: /Start serving/i }).click();
  await expect(opPage.getByText('Your turn', { exact: true })).toBeVisible();

  await opPage.getByRole('button', { name: /Not here/i }).click();
  await opPage.getByRole('button', { name: /Recall/i }).click();
  await opPage.getByRole('button', { name: '#1' }).click();
  await opPage.getByRole('button', { name: /Pause/i }).click();
  await expect(opPage.getByText('Paused', { exact: true })).toBeVisible();

  await opPage.getByRole('button', { name: 'Close', exact: true }).click();
  await opPage.getByRole('button', { name: /Yes, close queue/i }).click();
  await expect(opPage.getByText('Closed', { exact: true })).toBeVisible();

  await opCtx.close();
  await fam1Ctx.close();
  await fam2Ctx.close();
});

import { expect, test } from '@playwright/test';

/**
 * Full Baari mock-mode end-to-end flow:
 * operator creates queue -> poster -> two families join -> operator advances ->
 * get-ready -> your turn -> missed -> recall -> paused -> closed.
 */
test('full queue lifecycle across operator and two families', async ({ browser }) => {
  const opCtx = await browser.newContext({ viewport: { width: 360, height: 800 } });
  const fam1Ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
  const fam2Ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });

  const opPage = await opCtx.newPage();
  const fam1Page = await fam1Ctx.newPage();
  const fam2Page = await fam2Ctx.newPage();

  // 1. Operator creates queue at /new
  await opPage.goto('/new');
  await expect(opPage.getByRole('heading', { name: 'Create a queue' })).toBeVisible();
  await opPage.getByLabel('Hospital or place name').fill('City Hospital Gate 1');
  await opPage.getByLabel('Queue name').fill('Night OPD');
  await opPage.getByLabel('4-digit operator PIN').fill('4321');
  await opPage.getByRole('button', { name: 'Create queue' }).click();
  await expect(opPage.getByRole('heading', { name: 'Your queue is ready' })).toBeVisible();

  // 2. Open poster and read join link
  await opPage.getByRole('button', { name: 'Open printable poster' }).click();
  await expect(opPage.getByText('City Hospital Gate 1')).toBeVisible();
  await expect(opPage.locator('svg').first()).toBeVisible();

  const mockDb = await opPage.evaluate(() =>
    JSON.parse(window.localStorage.getItem('baari:mock-db-v1') || '{}')
  );
  const queueId = Object.keys(mockDb.queues).find((id) => id !== 'demo');
  expect(queueId).toBeTruthy();
  const joinKey = mockDb.queues[queueId as string].joinKey as string;
  const joinUrl = `/q/${queueId}/join?k=${joinKey}`;

  // Seed mock DB into family browser contexts so separate devices share the queue state
  await fam1Page.goto('/');
  await fam1Page.evaluate((db) => {
    window.localStorage.setItem('baari:mock-db-v1', JSON.stringify(db));
  }, mockDb);
  await fam1Page.goto(joinUrl);
  await fam1Page.getByRole('button', { name: 'Take a number' }).click();
  await expect(fam1Page).toHaveURL(/\/t\//);
  await expect(fam1Page.getByText('Waiting')).toBeVisible();

  // Family 2 joins (after syncing latest mock DB from family 1)
  const dbAfterFam1 = await fam1Page.evaluate(() =>
    window.localStorage.getItem('baari:mock-db-v1')
  );
  await fam2Page.goto('/');
  await fam2Page.evaluate((raw) => {
    if (raw) window.localStorage.setItem('baari:mock-db-v1', raw);
  }, dbAfterFam1);
  await fam2Page.goto(joinUrl);
  await fam2Page.getByRole('button', { name: 'Take a number' }).click();
  await expect(fam2Page).toHaveURL(/\/t\//);

  // Sync DB back to operator and open operator console
  const dbAfterFam2 = await fam2Page.evaluate(() =>
    window.localStorage.getItem('baari:mock-db-v1')
  );
  await opPage.evaluate((raw) => {
    if (raw) window.localStorage.setItem('baari:mock-db-v1', raw);
  }, dbAfterFam2);
  await opPage.goto(`/q/${queueId}/operator`);

  // 3. Operator starts serving (#1 -> your turn, #2 -> get ready)
  await opPage.getByRole('button', { name: /Start serving/i }).click();
  await expect(opPage.getByText('Your turn')).toBeVisible();

  // 4. Mark #1 Not here (missed) -> Recall #1 -> Pause -> Close
  await opPage.getByRole('button', { name: /Not here/i }).click();
  await opPage.getByRole('button', { name: /Recall number/i }).click();
  await opPage.getByRole('button', { name: '#1' }).click();
  await opPage.getByRole('button', { name: /Pause queue/i }).click();
  await expect(opPage.getByText('Queue paused')).toBeVisible();

  await opPage.getByRole('button', { name: /Close queue/i }).click();
  await opPage.getByRole('button', { name: /Yes, close queue/i }).click();
  await expect(opPage.getByText('Closed')).toBeVisible();

  await opCtx.close();
  await fam1Ctx.close();
  await fam2Ctx.close();
});

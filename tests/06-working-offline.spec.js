const { test, expect } = require('@playwright/test');
const { listed } = require('./helpers');

test.use({ serviceWorkers: 'allow' });

test('the last data you saw can be read without a network', async ({ page, context }) => {
  // The real data here: the offline copy is made by the browser itself.
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready); // the offline copy is saved
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Highest score overall')).toBeVisible();
  await page.getByRole('link', { name: 'Models', exact: true }).click();
  await listed(page).first().click();
  await expect(page.getByRole('heading', { name: 'Benchmark results' })).toBeVisible();
});

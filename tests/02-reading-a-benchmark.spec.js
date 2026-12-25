const { test, expect } = require('@playwright/test');
const { button, openSite } = require('./helpers');

test('a benchmark’s page explains it, ranks its results and leads to a model', async ({ page }) => {
  await openSite(page);
  await page.getByRole('link', { name: 'Benchmarks', exact: true }).click();
  await expect(page.getByText(/^Of the 34 benchmarks here, \d+ can still tell the best models apart\./)).toBeVisible();
  await page.getByRole('link', { name: 'GPQA Diamond' }).filter({ visible: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'GPQA Diamond' })).toBeVisible();
  await expect(page.getByText('96.8% by GPT-6.2 Astra')).toBeVisible();
  await expect(page.getByText('Maxed out').filter({ visible: true }).first()).toBeVisible();
  const results = page.getByRole('table', { name: 'GPQA Diamond results' }).getByRole('row');
  await expect(results).toHaveCount(16); // the headings and the first 15
  await button(page, 'Show all 250 results').click();
  await expect(results).toHaveCount(251);

  await results.nth(1).getByRole('link', { name: 'GPT-6.2 Astra' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'GPT-6.2 Astra' })).toBeVisible();
  await expect(page.getByText('171.0, likely between 167.8 and 174.7')).toBeVisible();
  await expect(page.getByText('$8.00 in and $40 out, per million tokens on OpenRouter')).toBeVisible();
  await expect(page.getByRole('row', { name: /^GPQA Diamond/ })).toContainText('1 of 250');
});

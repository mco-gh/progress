const { test, expect } = require('@playwright/test');
const { button, openSite } = require('./helpers');

test('the overview says who leads, how fast things move and when it was checked', async ({ page }) => {
  await openSite(page);
  await expect(page.getByText(/^The best AI models gained \d+ points on a combined index of benchmarks in the past year\./)).toBeVisible();
  await expect(page.getByText('Highest score overall').locator('..')).toContainText('177.3');
  await expect(page.getByText('Highest score overall').locator('..')).toContainText('GPT-Ada (OpenAI)');
  await expect(page.getByText('Updated 24 Dec 2026')).toBeVisible();
  await expect(page.getByRole('table', { name: 'Each company’s best model' }).getByRole('row', { name: /^Anthropic/ })).toContainText('Claude Opus 5.6');

  await page.getByText('Show the record-setters as a table').click();
  const records = page.getByRole('table', { name: 'Models that set a new high on the index' });
  await expect(records.getByRole('row').nth(1)).toContainText(/GPT-Ada.*OpenAI.*21 Dec 2026.*177\.3/);

  await button(page, 'How updates work').click();
  await expect(page.getByRole('dialog').getByRole('row', { name: /METR time horizons/ })).toContainText('24 Dec 2026');
});

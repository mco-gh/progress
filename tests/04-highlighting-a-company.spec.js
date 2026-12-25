const { test, expect } = require('@playwright/test');
const { frozen, openSite } = require('./helpers');

test('one company’s models stand out on the chart, and any point can be read', async ({ page }) => {
  await openSite(page);
  const chart = page.getByRole('group', { name: /^Epoch Capabilities Index by model release date\./ });
  // The picture itself is hidden from screen readers, so its dots can only be found by class.
  const faded = chart.locator('circle.faded'), strong = chart.locator('circle.strong');
  await expect(faded).toHaveCount(0);
  await page.getByLabel('Highlight').selectOption('Anthropic');
  const theirs = frozen('progress').models.filter((m) => m.lab === 'Anthropic' && m.date >= '2023').length;
  await expect(strong).toHaveCount(theirs);
  await expect(faded).not.toHaveCount(0);

  await chart.focus();
  await page.keyboard.press('ArrowLeft'); // from the newest
  await expect(chart.getByRole('status')).toHaveText(/^.+: \d+\.\d\. .+ · \d+ \w+ 20\d\d/);
  await page.getByLabel('Highlight').selectOption('All companies');
  await expect(faded).toHaveCount(0);
});

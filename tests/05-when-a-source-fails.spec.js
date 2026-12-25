const { test, expect } = require('@playwright/test');
const { frozen, button, openSite } = require('./helpers');

test('a source that couldn’t be read is reported, with the date of what is shown instead', async ({ page }) => {
  const status = frozen('status');
  status.sources.metr = { ...status.sources.metr, error: 'HTTP 503', good: '2026-12-20T16:45:42.282Z' };
  await openSite(page, { status });
  await expect(page.getByText('1 of 6 sources couldn’t be read.')).toBeVisible();
  await button(page, 'How updates work').click();
  await expect(page.getByRole('dialog').getByRole('row', { name: /METR time horizons/ })).toContainText('Failed. Using 20 Dec 2026');
});

test('it says when the nightly check has stopped running', async ({ page }) => {
  await openSite(page, { status: { ...frozen('status'), checked: '2026-12-21T16:45:42.282Z' } });
  await expect(page.getByText('The nightly check hasn’t run lately.')).toBeVisible();
});

const { test, expect } = require('@playwright/test');
const { openSite, models, listed } = require('./helpers');

test('search, filter and sort the models', async ({ page }) => {
  await openSite(page);
  await page.getByRole('link', { name: 'Models', exact: true }).click();
  await expect(page.getByText('292 models')).toBeVisible();
  await expect(listed(page).first()).toHaveText('GPT-Ada');
  const find = page.getByRole('searchbox', { name: 'Find a model' });
  await find.fill('opus 5.6');
  await expect(listed(page)).toHaveText(['Claude Opus 5.6']);
  await expect(page.getByText('1 model', { exact: true })).toBeVisible();
  await expect(models(page).getByRole('row', { name: /^Claude Opus 5\.6/ })).toContainText(/Anthropic.*21 Dec 2026.*174\.7.*\$8\.00/);
  await find.fill('zebra');
  await expect(page.getByText('No models match. Try a shorter name, or clear the filters.')).toBeVisible();
  await find.fill('');

  await page.getByRole('combobox', { name: 'Company' }).selectOption('Google DeepMind');
  await expect(listed(page).first()).toHaveText('Gemini 4 Neon');
  await page.getByLabel('Access').selectOption('Open weights');
  await expect(listed(page).first()).toHaveText(/^Gemma/);
  await page.getByRole('combobox', { name: 'Company' }).selectOption('All');
  await page.getByLabel('Access').selectOption('All');
  await models(page).getByRole('button', { name: 'Released' }).click();
  await expect(models(page).getByRole('row').nth(1)).toContainText('21 Dec 2026');
  await models(page).getByRole('button', { name: 'Released' }).click();
  await expect(models(page).getByRole('row').nth(1)).toContainText('2023');
});

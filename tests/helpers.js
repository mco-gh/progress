const fs = require('fs');
const path = require('path');

const frozen = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, 'data', `${name}.json`), 'utf8'));
const button = (page, name) => page.getByRole('button', { name, exact: true });

/**
 * Open the site on a frozen copy of its data, taken on 24 December 2026, the day before
 * the tests think it is. The real data changes every night, and tests need numbers that
 * stay put. `status` replaces the report of the nightly check.
 */
async function openSite(page, { at = '/', status = frozen('status') } = {}) {
  await page.clock.setFixedTime(new Date('2026-12-25T09:00:00Z'));
  await page.route(/\/data\/(\w+)\.json/, (route) => {
    const name = new URL(route.request().url()).pathname.match(/(\w+)\.json$/)[1];
    return route.fulfill({ json: name === 'status' ? status : frozen(name) });
  });
  await page.goto(at);
}

const models = (page) => page.getByRole('table', { name: 'Models, with their index scores and prices' });
/** The models listed, from the top. */
const listed = (page) => models(page).getByRole('rowheader').getByRole('link');

module.exports = { frozen, button, openSite, models, listed };

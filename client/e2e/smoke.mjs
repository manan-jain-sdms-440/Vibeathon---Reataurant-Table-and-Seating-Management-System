// TableGuard E2E smoke test. Plain Node ESM script using playwright-core + installed Chrome.
// Run: node e2e/smoke.mjs   (BASE_URL defaults to http://localhost:3900)
import { chromium } from 'playwright-core';

const BASE = process.env.BASE_URL || 'http://localhost:3900';
const stamp = Date.now();
const EMAIL = `e2e-${stamp}@test.local`;
const PASSWORD = 'Password@123';

function ymd(daysAhead) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const DATE = ymd(2);
const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

// Label matcher: starts with the contract label (tolerates a required ' *' and avoids
// matching e.g. an aria-label like 'toggle password visibility').
const L = (label) => new RegExp(`^${label}\\b`);
const ok = (msg) => console.log(`✔ ${msg}`);

async function waitUntil(fn, timeout = 10000, interval = 250) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await fn()) return true;
    await new Promise((r) => setTimeout(r, interval));
  }
  return false;
}

// "Time", "Duration" and "Area" are native <select> elements.
async function chooseOption(select, value) {
  await select.selectOption(value);
}

// Current value of a native select, e.g. "19:00".
async function comboValue(select) {
  return (await select.inputValue()).trim();
}

// Values of all options in a native select.
async function listOptions(select) {
  await select.locator('option').first().waitFor({ state: 'attached' });
  return select.locator('option').evaluateAll((els) => els.map((e) => e.value.trim()));
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext();
const page = await context.newPage();
page.setDefaultTimeout(15000);

try {
  // 1. Register
  await page.goto(`${BASE}/`, { timeout: 60000 });
  await page.waitForURL(/\/home/, { timeout: 60000 });
  await page.getByRole('tab', { name: 'Register' }).click({ timeout: 60000 });
  await page.getByRole('button', { name: 'Create account' }).waitFor({ timeout: 60000 });
  await page.getByLabel(L('Restaurant name')).fill(`E2E Bistro ${stamp}`);
  await page.getByLabel(L('Email')).fill(EMAIL);
  await page.getByLabel(L('Password')).fill(PASSWORD);
  await page.getByLabel(L('Phone')).fill('555-0100');
  await page.getByLabel(L('Address')).fill('1 E2E Street');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/dashboard/);
  const stored = await page.evaluate(() => ({
    access: !!localStorage.getItem('tg_access'),
    refresh: !!localStorage.getItem('tg_refresh'),
    restaurant: !!localStorage.getItem('tg_restaurant'),
  }));
  if (!stored.access || !stored.refresh || !stored.restaurant) {
    throw new Error(`Expected tg_access, tg_refresh and tg_restaurant in localStorage, got ${JSON.stringify(stored)}`);
  }
  ok(`1. / → /home → Register tab: registered ${EMAIL} and landed on /dashboard (tg_access, tg_refresh, tg_restaurant stored)`);

  // 2. Tables → Add table T1 (4 seats)
  await page.goto(`${BASE}/dashboard/tables`, { timeout: 60000 });
  await page.getByRole('button', { name: 'Add table' }).click({ timeout: 60000 });
  let dialog = page.getByRole('dialog');
  await dialog.getByLabel(L('Table name')).fill('T1');
  await dialog.getByLabel(L('Seats')).fill('4');
  await dialog.getByRole('button', { name: 'Save table' }).click();
  await dialog.waitFor({ state: 'hidden' });
  await page.getByText('T1', { exact: true }).first().waitFor({ state: 'visible' });
  ok('2. Added table T1 (4 seats); row is visible');

  // 3. Dashboard → New booking for T1
  await page.goto(`${BASE}/dashboard`, { timeout: 60000 });
  await page.getByRole('button', { name: 'New booking' }).first().click({ timeout: 60000 });
  dialog = page.getByRole('dialog');
  await dialog.getByLabel(L('Date')).fill(DATE);
  const timeBox = dialog.getByLabel(L('Time'));
  await timeBox.waitFor();
  const bookedTime = await comboValue(timeBox);
  if (!/^\d{1,2}:\d{2}$/.test(bookedTime)) throw new Error(`Unexpected default Time value "${bookedTime}"`);
  await dialog.getByLabel(L('Party size')).fill('2');
  let card = dialog.getByRole('button', { name: /^T1,/ });
  await card.waitFor();
  if (!(await waitUntil(() => card.isEnabled()))) throw new Error('T1 card is not enabled for a fresh slot');
  await card.click();
  await dialog.getByLabel(L('Guest name')).fill('E2E Guest');
  await dialog.getByLabel(L('Phone')).fill('+91 98200 12345');
  await dialog.getByRole('button', { name: 'Confirm booking' }).click();
  await page.getByText(/Booking confirmed/).first().waitFor({ state: 'visible' });
  ok(`3. Booked T1 on ${DATE} at ${bookedTime} for 2 → "Booking confirmed"`);
  await dialog.waitFor({ state: 'hidden' }).catch(() => {});

  // 4. Same slot again → T1 card disabled
  await page.getByRole('button', { name: 'New booking' }).first().click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel(L('Date')).fill(DATE);
  const timeBox2 = dialog.getByLabel(L('Time'));
  if ((await comboValue(timeBox2)) !== bookedTime) await chooseOption(timeBox2, bookedTime);
  await dialog.getByLabel(L('Party size')).fill('2');
  card = dialog.getByRole('button', { name: /^T1,/ });
  await card.waitFor();
  const disabled = await waitUntil(() => card.isDisabled());
  if (!disabled) {
    const name = await card.textContent();
    throw new Error(`T1 card should be disabled for the booked slot, but is enabled (text: "${name}")`);
  }
  const cardText = (await card.textContent()) || '';
  ok(`4. T1 card disabled for the same slot${/Booked/i.test(cardText) ? ' (shows "Booked")' : ''} → PASS: double booking prevented in the UI`);
  await page.keyboard.press('Escape');

  // 5. Guest page booking at a different time
  const restaurant = await page.evaluate(() => JSON.parse(localStorage.getItem('tg_restaurant') || 'null'));
  const slug = restaurant?.slug;
  if (!slug) throw new Error(`No slug in localStorage tg_restaurant: ${JSON.stringify(restaurant)}`);
  await page.goto(`${BASE}/book/${slug}`, { timeout: 60000 });
  await page.getByRole('button', { name: 'Book table' }).waitFor({ timeout: 60000 });
  await page.getByLabel(L('Date')).fill(DATE);
  const guestTime = page.getByLabel(L('Time'));
  const options = await listOptions(guestTime);
  const booked = toMin(bookedTime);
  // Pick a slot at least 3h away from the dashboard booking, not at the very end of the day.
  const candidates = options.filter((o) => /^\d{1,2}:\d{2}$/.test(o) && Math.abs(toMin(o) - booked) >= 180);
  const inner = candidates.filter((o) => toMin(o) <= toMin(options[options.length - 1]) - 120);
  const otherTime = (inner.length ? inner : candidates)[0];
  if (!otherTime) throw new Error(`No time option 3h away from ${bookedTime}; options: ${options.join(', ')}`);

  async function fillGuestForm() {
    await page.getByLabel(L('Date')).fill(DATE);
    const box = page.getByLabel(L('Time'));
    if ((await comboValue(box)) !== otherTime) await chooseOption(box, otherTime);
    await page.getByLabel(L('Party size')).fill('2');
    await page.getByLabel(L('Your name')).fill('E2E Online Guest');
    await page.getByLabel(L('Phone')).fill('+91 98200 12345');
    await page.getByRole('button', { name: 'Book table' }).click();
  }

  await fillGuestForm();
  await page.getByText(/Booking confirmed/).first().waitFor({ state: 'visible' });
  ok(`5. Guest booked on /book/${slug} at ${otherTime} → "Booking confirmed"`);

  // 6. Same guest booking again → 409 Alert "No table is free"
  await page.goto(`${BASE}/book/${slug}`);
  await page.getByRole('button', { name: 'Book table' }).waitFor();
  await fillGuestForm();
  await page.getByRole('alert').filter({ hasText: 'No table is free' }).first().waitFor({ state: 'visible' });
  ok('6. Repeat guest booking for the same slot → Alert "No table is free"');

  console.log('\nE2E smoke: ALL STEPS PASSED');
  await browser.close();
  process.exit(0);
} catch (err) {
  console.error(`✘ FAILED at ${page.url()}`);
  console.error(err?.stack || err);
  await browser.close().catch(() => {});
  process.exit(1);
}

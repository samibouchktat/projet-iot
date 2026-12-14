const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const { chromium, request } = require('../../apps/frontend/node_modules/playwright');

async function run() {
  const base = process.env.WE_CONNECT_RECIPE_URL;
  const emailAdmin = process.env.WE_CONNECT_RECIPE_ADMIN;
  const passwordAdmin = process.env.WE_CONNECT_RECIPE_PASSWORD;
  assert.ok(base && emailAdmin && passwordAdmin, 'Configurer la pile de recette avant le test.');
  const api = await request.newContext({ baseURL: base, extraHTTPHeaders: { Origin: base } });
  let browser;
  try {
    async function post(path, data, status, headers = {}) {
      const response = await api.post(path, { data, headers, maxRedirects: 0, timeout: 8000 });
      assert.equal(response.status(), status, path);
      return status === 202 ? null : response.json();
    }

    const admin = await post('/api/v1/auth/login', { email: emailAdmin, password: passwordAdmin }, 200);
    const adminHeaders = { Authorization: 'Bearer ' + admin.access_token };
    const email = 'display-' + randomUUID() + '@example.org';
    const password = randomUUID();
    await post('/api/v1/users', {
      first_name: 'Recette', last_name: 'Affichage', email, password,
    }, 201, adminHeaders);
    const owner = await post('/api/v1/auth/login', { email, password }, 200);
    const ownerHeaders = { Authorization: 'Bearer ' + owner.access_token };
    const profile = await post('/api/v1/device-profiles', {
      name: 'Capteur affichage', visibility: 'PRIVATE',
      telemetry: [{ key: 'temp', label: 'Température', data_type: 'NUMBER' }],
    }, 201, ownerHeaders);
    const { device, credential } = await post('/api/v1/devices', {
      name: 'Capteur affichage', protocol_id: 'http', profile_id: profile.id,
    }, 201, ownerHeaders);

    browser = await chromium.launch({
      headless: true,
      executablePath: process.env.WE_CONNECT_RECIPE_CHROMIUM || undefined,
    });
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    page.setDefaultTimeout(10000);
    await page.goto(base + '/connexion');
    await page.getByLabel('Adresse e-mail', { exact: true }).fill(email);
    await page.getByLabel('Mot de passe', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Se connecter', exact: true }).click();
    await page.getByRole('heading', { name: 'Espace client', exact: true }).waitFor();
    await page.goto(base + '/equipements/' + device.id);
    await page.getByText('Temps réel connecté', { exact: true }).waitFor();
    const latest = page.getByRole('region', { name: 'Télémétrie' }).locator('dd');

    const timings = [];
    for (let index = 0; index < 20; index++) {
      const value = 20 + index;
      const started = performance.now();
      await post('/iot/v1/telemetry', {
        message_id: randomUUID(), measured_at: new Date().toISOString(), values: { temp: value },
      }, 202, { Authorization: 'Bearer ' + credential.secret, 'X-Device-Id': credential.identifier });
      await latest.filter({ hasText: new RegExp('^' + value + '$') }).waitFor();
      timings.push(performance.now() - started);
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    timings.sort((a, b) => a - b);
    const p95 = timings[Math.ceil(timings.length * 0.95) - 1];
    console.log(JSON.stringify({ samples: timings.length, p95_ms: Math.round(p95) }));
  } finally {
    if (browser) await browser.close();
    await api.dispose();
  }
}

run().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

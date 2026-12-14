
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { chromium, request } = require('../../apps/frontend/node_modules/playwright');

async function run() {
  const baseURL = process.env.WE_CONNECT_RECIPE_URL;
  const adminEmail = process.env.WE_CONNECT_RECIPE_ADMIN;
  const adminPassword = process.env.WE_CONNECT_RECIPE_PASSWORD;
  assert.ok(baseURL && adminEmail && adminPassword, 'Configurer la pile de recette.');
  const api = await request.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL } });
  let browser;
  try {
    async function fetch(method, path, status, data, token) {
      const headers = token ? { Authorization: 'Bearer ' + token } : undefined;
      const response = await api.fetch('/api/v1' + path, { method, data, headers });
      assert.equal(response.status(), status, method + ' ' + path);
      return response.json();
    }
    const login = (email, password) => fetch('POST', '/auth/login', 200, { email, password });
    const admin = await login(adminEmail, adminPassword);
    async function createClient() {
      const email = 'rule-ui-' + randomUUID() + '@example.org';
      const password = randomUUID();
      await fetch('POST', '/users', 201, {email, password, first_name: 'Lina', last_name: 'Recette'},
        admin.access_token);
      return {email, password, token: (await login(email, password)).access_token};
    }
    const owner = await createClient();
    const other = await createClient();
    const temperature = {key: 'temperature', label: 'Température', data_type: 'NUMBER', unit: '°C'};
    const humidity = {key: 'humidity', label: 'Humidité', data_type: 'NUMBER', unit: '%'};
    const command = {key: 'switch', label: 'Activer la ventilation', parameters: []};
    const profile = (token, name, telemetry, commands = []) =>
      fetch('POST', '/device-profiles', 201, {name, visibility: 'PRIVATE', telemetry, commands}, token);
    const register = (token, name, profile_id) =>
      fetch('POST', '/devices', 201, {name, profile_id, protocol_id: 'http'}, token);
    const door = {key: 'door', label: 'Porte ouverte', data_type: 'BOOLEAN'};
    const station = await profile(owner.token, 'Station environnementale', [temperature, humidity, door]);
    const thermometer = await profile(owner.token, 'Sonde de température', [temperature]);
    const actuator = await profile(owner.token, 'Ventilation', [], [command]);
    const main = await register(owner.token, 'Chambre froide nord', station.id);
    const single = await register(owner.token, 'Serre principale', thermometer.id);
    const sameProfile = await register(owner.token, 'Réserve sud', station.id);
    const target = await register(owner.token, 'Ventilation nord', actuator.id);
    const foreignProfile = await profile(other.token, 'Profil du second client', [temperature]);
    await register(other.token, 'Équipement privé étranger', foreignProfile.id);

    browser = await chromium.launch({
      headless: true, executablePath: process.env.WE_CONNECT_RECIPE_CHROMIUM || undefined,
    });
    const page = await browser.newPage({ viewport: { width: 1366, height: 920 } });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(baseURL + '/regles');
    await page.getByLabel('Adresse e-mail', { exact: true }).fill(owner.email);
    await page.getByLabel('Mot de passe', { exact: true }).fill(owner.password);
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await page.getByRole('button', { name: 'Nouvelle règle' }).click();
    const query = page.getByLabel('Rechercher un équipement');
    const source = page.locator('select[name=device]');
    const trigger = page.locator('select[name=trigger]');
    async function waitForValue(field, expected) {
      await page.waitForFunction(({ id, value }) => document.getElementById(id)?.value === value,
        { id: await field.getAttribute('id'), value: expected });
    }
    await source.locator('option', { hasText: 'Chambre froide nord' }).waitFor({ state: 'attached' });

    const humidityId = station.telemetry.find(field => field.key === 'humidity').id;
    const temperatureId = thermometer.telemetry.find(field => field.key === 'temperature').id;
    assert.ok(await trigger.isDisabled());
    await page.route('**/api/v1/dashboards/sources?*', route => {
      return new URL(route.request().url()).searchParams.get('q') === 'erreur simulée'
        ? route.fulfill({ status: 503, json: { detail: 'Catalogue temporairement indisponible.' } })
        : route.continue();
    }, { times: 1 });
    await query.fill('erreur simulée');
    await page.getByText('Catalogue temporairement indisponible.').waitFor();
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await page.getByText(/Aucun équipement trouvé pour/).waitFor();

    await query.fill('étranger');
    await page.getByText(/Aucun équipement trouvé pour.*étranger/).waitFor();
    assert.ok(await source.isDisabled());
    await query.fill('Ventilation');
    await page.getByText('Les équipements trouvés n’ont aucune mesure dans leur profil.').waitFor();
    assert.ok(await source.isDisabled());
    await query.fill('CHAMBRE');
    await source.locator('option', { hasText: 'Chambre froide nord' }).waitFor({ state: 'attached' });
    assert.equal(await source.locator('option').count(), 2);
    await source.selectOption(main.device.id);
    await trigger.selectOption({ label: 'Humidité (%)' });
    await waitForValue(trigger, humidityId);
    const condition = page.getByLabel('Mesure de la condition', { exact: true });
    await waitForValue(condition, humidityId);
    await condition.selectOption({ label: 'Porte ouverte' });
    await page.getByRole('combobox', {name: 'Valeur de comparaison'}).selectOption({label: 'Non'});
    assert.equal(await page.getByRole('combobox', {name:'Comparaison', exact:true}).getByRole('option').count(), 2);
    assert.equal(await trigger.inputValue(), humidityId);
    await condition.selectOption({label: 'Température (°C)'});
    const threshold = page.getByLabel('Valeur de comparaison (°C)', {exact: true});
    assert.equal(await threshold.inputValue(), '');
    await page.getByRole('combobox', {name:'Comparaison', exact:true}).selectOption('GT');
    await threshold.fill('26');
    await query.fill('Réserve');
    await source.locator('option', {hasText:'Réserve sud'}).waitFor({state:'attached'});
    await source.selectOption(sameProfile.device.id);
    await waitForValue(trigger, humidityId);
    assert.equal(await threshold.inputValue(), '26');
    await query.fill('Chambre');
    await source.locator('option', {hasText:'Chambre froide nord'}).waitFor({state:'attached'});
    await source.selectOption(main.device.id);
    await waitForValue(source, main.device.id);

    await query.fill('Serre');
    await source.locator('option', { hasText: 'Serre principale' }).waitFor({ state: 'attached' });
    assert.equal(await source.inputValue(), main.device.id);
    assert.equal(await trigger.inputValue(), humidityId);
    await source.selectOption(single.device.id);
    await waitForValue(trigger, temperatureId);
    assert.equal(await trigger.locator('option').count(), 2);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Effacer la recherche' }).click();
    await source.locator('option', { hasText: 'Chambre froide nord' }).waitFor({ state: 'attached' });
    assert.equal(await source.inputValue(), single.device.id);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    await page.getByLabel('Nom de la règle').fill('Température haute');
    await page.getByRole('combobox', {name: /^Comparaison/}).selectOption('GT');
    await page.getByLabel('Valeur de comparaison').fill('25');
    await page.getByRole('combobox', {name: /^Type d’action/}).selectOption('COMMAND');
    await page.getByRole('combobox', {name: /^Équipement cible/}).selectOption(target.device.id);
    await page.getByRole('combobox', {name: /^Commande/}).selectOption(actuator.commands[0].id);
    if (process.env.WE_CONNECT_RULE_SCREENSHOT) {
      await page.getByRole('region', {name: 'Déclencheur', exact: true})
        .screenshot({path: process.env.WE_CONNECT_RULE_SCREENSHOT});
    }
    const saved = page.waitForResponse(response =>
      new URL(response.url()).pathname === '/api/v1/rules' && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Enregistrer la règle' }).click();
    const created = await saved;
    assert.equal(created.status(), 201);
    const rule = await created.json();
    assert.equal(rule.device_id, single.device.id);
    assert.equal(rule.trigger_definition_id, temperatureId);
    assert.equal(rule.conditions[0].value, 25);
    assert.equal(rule.actions[0].device_id, target.device.id);

    await page.getByRole('heading', { name: 'Température haute', exact: true }).waitFor();
    await page.reload();
    await page.getByRole('button', { name: 'Ouvrir Température haute' }).click();
    await page.getByRole('heading', { name: 'Simuler la règle' }).waitFor();
    await page.getByLabel('Température', {exact: true}).fill('30');
    await page.getByRole('button', { name: 'Lancer la simulation' }).click();
    await page.getByText('Déclenchement prévu pour cet exemple').waitFor();
    await page.getByRole('button', { name: 'Modifier', exact: true }).click();
    await waitForValue(trigger, temperatureId);
    assert.equal(await source.inputValue(), single.device.id);

    const sample = await api.post('/iot/v1/telemetry', {
      headers: {'X-Device-Id': main.credential.identifier, Authorization: 'Bearer ' + main.credential.secret},
      data: {message_id: randomUUID(), measured_at: new Date().toISOString(), values: {humidity: 48.5}},
    });
    assert.equal(sample.status(), 202);
    for (let attempt = 0; attempt < 24; attempt++) {
      const measured = await fetch('GET', '/devices/' + main.device.id + '/telemetry/latest', 200, undefined, owner.token);
      if (measured.some(item => item.key === 'humidity')) break;
      assert.ok(attempt < 23, 'La mesure doit être disponible pour la jauge.');
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    const board = await fetch('POST', '/dashboards', 201, {name:'Studio · recherche et aperçu'}, owner.token);
    await page.setViewportSize({width:1440,height:900});
    await page.goto(baseURL + '/tableaux/' + board.id + '?edition=1');
    await page.getByRole('button', {name:'Ajouter Jauge', exact:true}).click();
    const inspector = page.getByRole('complementary', {name:'Propriétés'});
    const studioSearch = inspector.getByLabel('Rechercher un équipement', {exact:true});
    const deviceSelect = inspector.getByRole('combobox', {name:/^Équipement/});
    await studioSearch.fill('Ventilation');
    await inspector.getByText('Aucun résultat compatible avec ce widget.').waitFor();
    assert.ok(await deviceSelect.isDisabled());
    await studioSearch.fill('chambre');
    await deviceSelect.locator('option', {hasText:'Chambre froide nord'}).waitFor({state:'attached'});
    assert.equal(await deviceSelect.locator('option').count(), 2);
    await deviceSelect.selectOption(main.device.id);
    await inspector.getByRole('combobox', {name:/^Mesure/}).selectOption({label:'Humidité (%)'});
    const gauge = page.locator('gridster-item').filter({has: page.getByRole('heading', {name:'Jauge', exact:true})});
    await gauge.locator('canvas').waitFor();
    if (process.env.WE_CONNECT_STUDIO_SCREENSHOT) {
      await page.screenshot({path: process.env.WE_CONNECT_STUDIO_SCREENSHOT, fullPage: true});
    }
    await studioSearch.fill('introuvable');
    await inspector.getByText(/Aucun équipement trouvé pour/).waitFor();
    assert.equal(await deviceSelect.inputValue(), main.device.id);
    assert.equal(await inspector.getByRole('combobox', {name:/^Mesure/}).inputValue(), humidityId);
    await gauge.locator('canvas').waitFor();
    await inspector.getByRole('button', {name:'Effacer la recherche'}).click();
    await page.getByRole('button', {name:'Enregistrer', exact:true}).click();
    await page.getByText('Tableau enregistré.').waitFor();
    await page.reload();
    await gauge.locator('canvas').waitFor();
    assert.deepEqual(errors, []);
    console.log('Chromium : conditions indépendantes, types de mesure, recherche Studio, aperçu de jauge, sauvegarde et rechargement.');

  } finally {
    if (browser) await browser.close();
    await api.dispose();
  }
}

run().catch(error => {
  console.error(error.stack);
  process.exitCode = 1;
});

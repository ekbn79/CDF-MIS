/* Browser smoke test with Playwright: opens every page for several roles and fails on any
   JavaScript error. Usage: node tests/e2e.js http://localhost:8080/ [screenshotDir] */
let pw; try { pw = require('playwright'); } catch (e) { pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'); }
const base = process.argv[2] || 'http://localhost:8080/', shots = process.argv[3] || '';
(async () => {
  const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || undefined });
  const errors = []; let checks = 0;
  async function visit(page, hash, label) {
    await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(250);
    const t = await page.textContent('main'); checks++;
    if (/failed to load/.test(t)) errors.push(label + ': page reported failure');
    if (shots) await page.screenshot({ path: shots + '/' + label.replace(/[^a-z0-9]+/gi, '_') + '.png', fullPage: false });
  }
  for (const vp of [{ w: 1366, h: 900, tag: 'desk' }, { w: 390, h: 844, tag: 'phone' }]) {
    const page = await browser.newPage({ viewport: { width: vp.w, height: vp.h } });
    page.on('pageerror', e => errors.push(vp.tag + ' pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(vp.tag + ' console: ' + m.text()); });
    await page.goto(base + (base.includes('?') ? '' : '?mode=local'));
    await page.waitForSelector('[data-user]', { timeout: 60000 });
    if (shots) await page.screenshot({ path: shots + '/' + vp.tag + '_login.png' });
    const roles = vp.tag === 'desk' ? ['u-co', 'u-molg', 'u-ia', 'u-sup', 'u-admin', 'u-eng'] : ['u-eng', 'u-molg'];
    for (const r of roles) {
      await page.evaluate(id => { CDF.App.setUser(id); location.hash = '#/x'; }, r);
      for (const h of ['#/dash', '#/inbox', '#/projects', '#/map', '#/procurement', '#/payments', '#/grievances', '#/edms', '#/ws', '#/psip', '#/psip/KAR', '#/flags', '#/ledger', '#/sms', '#/learn', '#/uat', '#/admin', '#/dash/region/N', '#/dash/council/KAR']) await visit(page, h, vp.tag + '_' + r + '_' + h);
      const pid = await page.evaluate(() => Object.keys(CDF.E.st.projects).filter(k => k.indexOf('KAR') > 0 && CDF.E.contractOf(k))[0]);
      await visit(page, '#/project/' + pid, vp.tag + '_' + r + '_project');
      const ws = await page.evaluate(() => Object.keys(CDF.E.st.workspaces)[0]);
      await visit(page, '#/ws/' + ws, vp.tag + '_' + r + '_workspace');
    }
    await visit(page, '#/public', vp.tag + '_public');
    await page.close();
  }
  // a real click-through: approve the first item in the Controlling Officer inbox
  const page = await browser.newPage(); page.on('pageerror', e => errors.push('flow pageerror: ' + e.message));
  await page.goto(base + (base.includes('?') ? '' : '?mode=local')); await page.waitForSelector('[data-user]', { timeout: 60000 });
  await page.click('[data-user="u-co"]'); await page.goto(base + (base.includes('?') ? '' : '?mode=local') + '#/inbox'); await page.waitForSelector('[data-act]', { timeout: 60000 });
  const before = await page.evaluate(() => CDF.E.st.ledger.length);
  await page.click('button[data-act="project.approve"]'); await page.click('#actform button[type=submit]'); await page.waitForTimeout(800);
  const after = await page.evaluate(() => CDF.E.st.ledger.length);
  if (after !== before + 1) errors.push('flow: approval did not anchor a block (' + before + ' -> ' + after + ')'); checks++;
  await page.reload(); await page.waitForSelector('main', { timeout: 60000 }); await page.waitForTimeout(500);
  const kept = await page.evaluate(() => CDF.E.st.ledger.length);
  if (kept !== after) errors.push('flow: change not kept after reload (' + after + ' -> ' + kept + ')'); checks++;
  const self = await page.evaluate(() => CDF.UAT.selfTest()); checks++;
  if (self.failed) errors.push('selfTest failed: ' + JSON.stringify(self.lines.filter(l => !l[0])));
  // mobile field app and USSD simulator
  const q = base.includes('?') ? base.slice(base.indexOf('?')) : '?mode=local', root = base.split('?')[0];
  const mob = await browser.newPage({ viewport: { width: 390, height: 844 } }); mob.on('pageerror', e => errors.push('mobile pageerror: ' + e.message));
  await mob.goto(root + 'mobile.html' + q); await mob.waitForSelector('[data-u]', { timeout: 60000 });
  for (const id of ['u-eng', 'u-pmc', 'u-vdc', 'u-citizen', 'u-pos', 'u-rec', 'u-sup', 'u-reg']) {
    await mob.click('[data-u="' + id + '"]');
    const tiles = await mob.$$eval('[data-go]', b => b.map(x => x.getAttribute('data-go')));
    for (const t of tiles.concat(['tasks', 'track', 'me'])) { await mob.evaluate(t => { const b = document.querySelector('[data-go="' + t + '"]') || document.querySelector('[data-tab="' + t + '"]'); if (b) b.click(); }, t); await mob.waitForTimeout(120); checks++; if (shots) await mob.screenshot({ path: shots + '/mobile_' + id + '_' + t + '.png' }); await mob.evaluate(() => { const b = document.querySelector('[data-tab="home"]'); if (b) b.click(); }); }
    await mob.click('[data-tab="me"]'); await mob.click('#out');
  }
  const us = await browser.newPage({ viewport: { width: 1100, height: 800 } }); us.on('pageerror', e => errors.push('ussd pageerror: ' + e.message));
  await us.goto(root + 'ussd.html' + q); await us.waitForFunction(() => /Dial/.test(document.querySelector('#msg').textContent), null, { timeout: 60000 });
  await us.click('#dialB'); await us.waitForTimeout(300);
  for (const v of ['2', '2', 'KAR', '1', '3', 'Workers not paid for two months', '2']) { await us.fill('#inp', v); await us.click('#sendB'); await us.waitForTimeout(250); }
  const end = await us.textContent('#msg'); checks++;
  if (!/Complaint GRV-\d+ received/.test(end)) errors.push('ussd: unexpected end screen: ' + end);
  if (shots) await us.screenshot({ path: shots + '/ussd.png' });
  await browser.close();
  console.log(checks + ' checks, ' + errors.length + ' errors'); errors.slice(0, 40).forEach(e => console.log(' - ' + e));
  process.exit(errors.length ? 1 : 0);
})();

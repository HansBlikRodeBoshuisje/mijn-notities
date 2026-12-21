'use strict';
// Run separately via: node tests/browser.test.cjs (requires Playwright + Chromium).
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
(async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'notities-test-'));
  const root = path.join(temp, 'content');
  await fs.cp(path.resolve(__dirname, '..'), root, {recursive:true});
  const mime = { '.html':'text/html', '.css':'text/css', '.js':'application/javascript',
    '.png':'image/png', '.webmanifest':'application/manifest+json' };
  const server = http.createServer(async (req,res) => {
    const url = new URL(req.url,'http://localhost');
    let route = url.pathname;
    if (route === '/mijn-notities/') route += 'index.html';
    const file = path.join(root, route.replace('/mijn-notities/',''));
    try {
      res.writeHead(200,{'Content-Type':mime[path.extname(file)] || 'text/plain','Cache-Control':'no-cache'});
      res.end(await fs.readFile(file));
    } catch { res.statusCode=404; res.end('Not found'); }
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const url=origin+'/mijn-notities/';
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROMIUM || undefined,args:['--no-sandbox'],headless:true});
    const context=await browser.newContext({viewport:{width:393,height:873},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    const page=await context.newPage();
    const external=[],errors=[];
    page.on('request', r=>{if(!r.url().startsWith(origin)) external.push(r.url());});
    page.on('pageerror', e=>errors.push(e.message));
    await page.goto(url);
    await page.getByText('Offline beschikbaar').waitFor();
    await page.evaluate(()=>navigator.serviceWorker.ready);
    assert.ok(await page.evaluate(()=>!!navigator.serviceWorker.controller));
    await page.getByRole('button',{name:'Nieuwe notitie'}).click();
    await page.getByRole('textbox',{name:'Tekst van notitie'}).fill('Boodschappen\nMelk en brood');
    await page.getByText('Lokaal opgeslagen',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Notities',exact:true}).click();
    await page.getByRole('button',{name:/Boodschappen/}).waitFor();
    await page.getByRole('button',{name:'Nieuwe notitie'}).click();
    await page.getByRole('textbox',{name:'Tekst van notitie'}).fill('Bellen\nKoffie met Sam');
    await page.getByRole('button',{name:'Vastzetten'}).click();
    await page.getByRole('button',{name:'Notities',exact:true}).click();
    await page.getByRole('button',{name:/Bellen/}).waitFor();
    assert.match(await page.locator('.note-card').first().innerText(),/Bellen/);
    await page.getByRole('searchbox').fill('Melk');
    assert.equal(await page.locator('.note-card').count(),1);
    await page.getByRole('searchbox').fill('');
    // Actual offline reload, read and create.
    await context.setOffline(true);
    await page.reload();
    await page.getByRole('button',{name:/Boodschappen/}).waitFor();
    await page.getByRole('button',{name:/Boodschappen/}).click();
    await page.getByRole('textbox',{name:'Tekst van notitie'}).fill('Boodschappen\nMelk, brood, appels');
    await page.getByRole('button',{name:'Notities',exact:true}).click();
    await page.getByRole('button',{name:'Nieuwe notitie'}).click();
    await page.getByRole('textbox',{name:'Tekst van notitie'}).fill('<script>alert(1)</script>');
    await page.getByRole('button',{name:'Notities',exact:true}).click();
    await page.getByRole('button',{name:/<script>alert/}).waitFor();
    await page.reload();
    assert.equal(await page.locator('.note-card').count(),3);
    await page.getByRole('button',{name:/<script>alert/}).click();
    await page.getByRole('button',{name:'Verwijderen'}).click();
    await page.getByRole('dialog').getByRole('button',{name:'Verwijderen'}).click();
    assert.equal(await page.locator('.note-card').count(),2);
    await page.getByRole('button',{name:'Ongedaan maken'}).click();
    assert.equal(await page.locator('.note-card').count(),3);
    // Version bump is simulated in the server copy; operation must not touch note storage.
    await context.setOffline(false);
    const before = await page.evaluate(()=>localStorage.getItem('nl.hansblik.mijn-notities.v1'));
    const swPath=path.join(root,'sw.js');
    await fs.writeFile(swPath,(await fs.readFile(swPath,'utf8')).replace('1.0.0','1.0.1'));
    await page.evaluate(async ()=>(await navigator.serviceWorker.getRegistration()).update());
    await page.waitForFunction(async()=> (await caches.keys()).includes('mijn-notities-app-1.0.1') && !(await caches.keys()).includes('mijn-notities-app-1.0.0'));
    await page.reload();
    assert.equal(await page.evaluate(()=>localStorage.getItem('nl.hansblik.mijn-notities.v1')), before);
    assert.equal(await page.locator('.note-card').count(),3);
    assert.deepEqual(external,[]);
    assert.deepEqual(errors,[]);
    if (process.env.SCREENSHOT) await page.screenshot({path:process.env.SCREENSHOT,fullPage:true});
    console.log('Geslaagd: mobile UI, opslaan, zoeken, vastzetten, offline herladen en bewerken, verwijderen, herstellen, update behoudt notities, geen externe netwerkverzoeken, geen JavaScript-fouten.');
  } finally { if (browser) await browser.close(); await new Promise(resolve=>server.close(resolve)); await fs.rm(temp,{recursive:true,force:true}); }
})().catch(err=>{console.error(err);process.exitCode=1;});

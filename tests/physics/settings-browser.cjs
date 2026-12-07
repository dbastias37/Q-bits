// QBITS_CHROMIUM=/path/to/chromium node tests/physics/settings-browser.cjs
// QBITS_TOUCH=1 repeats the UI interactions using taps on a landscape phone.
// QBITS_GAME_URL selects a deployed build. Every run uses fresh browser storage.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.QBITS_PLAYWRIGHT || 'playwright');
const root = path.resolve(__dirname, '../..');
const url = process.env.QBITS_GAME_URL || 'https://qbits.test/';
const mime = {html:'text/html', js:'text/javascript', mjs:'text/javascript', wasm:'application/wasm', css:'text/css', woff2:'font/woff2', ttf:'font/ttf', mp3:'audio/mpeg', ogg:'audio/ogg', svg:'image/svg+xml', json:'application/json', png:'image/png'};
const pref = 'qbits.preferences.v1';

(async () => {
  const browser = await chromium.launch({executablePath:process.env.QBITS_CHROMIUM, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const touch = process.env.QBITS_TOUCH === '1';
    const context = await browser.newContext(touch ? {viewport:{width:852,height:393},isMobile:true,hasTouch:true} : {viewport:{width:1000,height:700}});
    const activate = (locator,options={}) => touch ? locator.tap(options) : locator.click(options);
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error=>errors.push(error.message));
    page.setDefaultTimeout(30000);
    if (!process.env.QBITS_GAME_URL) await page.route('https://qbits.test/**', route=>{
      const name = decodeURIComponent(new URL(route.request().url()).pathname.slice(1)) || 'index.html';
      const file = path.resolve(root,name);
      if (!file.startsWith(root+path.sep) || !fs.existsSync(file)) return route.fulfill({status:404,body:''});
      return route.fulfill({path:file,contentType:mime[path.extname(name).slice(1)] || 'application/octet-stream'});
    });
    await page.goto(url);
    await activate(page.locator('#boot-benchmark'),{timeout:140000});
    await activate(page.locator('#bench-exit'));
    await activate(page.locator('#main-settings'));
    await activate(page.locator('[data-settings-tab="performance"]'));
    const select = page.locator('#pref-physicsEngine'), save = page.locator('#settings-save');
    assert.equal(await select.inputValue(),'cannon');
    async function state(){
      return page.evaluate(pref=>{
        const slots=Object.fromEntries(Object.values(QBitsSavedGames.KEYS).map(key=>[key,localStorage.getItem(key)]));
        const physics=QBitsPhysics.metrics();
        return {active:QBitsPhysics.active,chosen:JSON.parse(localStorage.getItem(pref))?.physicsEngine,slots,bodies:physics.bodies,constraints:physics.constraints};
      },pref);
    }
    const original = await state();
    // Resource failure must leave the frozen scene, the selection, and both save slots recoverable.
    await page.route('**/vendor/jolt/*.wasm', route=>route.abort());
    await select.selectOption('jolt');await activate(save);
    await page.waitForFunction(()=>!window.QBitsSettings.switching && document.getElementById('settings-status').textContent.startsWith('Sigues usando Cannon.js.'));
    assert.deepEqual(await state(),original);
    await page.unroute('**/vendor/jolt/*.wasm');

    for(const chosen of ['jolt','cannon','jolt','cannon','jolt']){
      await select.selectOption(chosen);await activate(save);
      await page.waitForFunction(id=>!window.QBitsSettings.switching && QBitsPhysics.active===id,chosen);
      const result=await state();
      assert.equal(result.chosen,chosen);
      assert.equal(result.bodies,original.bodies);
      assert.equal(result.constraints,original.constraints);
      assert.deepEqual(result.slots,original.slots);
      assert.equal(await page.locator('#physics-transition').isVisible(),false);
    }
    await page.reload();
    await page.locator('#boot-benchmark').waitFor({state:'visible',timeout:140000});
    assert.equal((await state()).active,'jolt');
    assert.deepEqual((await state()).slots,original.slots);
    console.log('Cinco cambios, recuperación y recarga verificados.');
    const recovery=[];
    await page.exposeFunction('recordPhysicsRecovery',message=>recovery.push(message));
    await page.evaluate(()=>window.addEventListener('qbits-physics-recovery',event=>window.recordPhysicsRecovery(event.detail.message)));
    await activate(page.locator('#boot-benchmark'));
    await page.waitForFunction(()=>document.getElementById('bench-status').textContent.includes('lista'));
    await page.waitForFunction(()=>QBitsPhysics.active==='cannon'||QBitsPhysics.metrics().stepMs>0);
    const machinery=await state();
    assert.equal(machinery.active,'jolt',JSON.stringify(recovery));
    console.log('Escena preparada',machinery);
    assert.match(await page.locator('#bench-summary').innerText(),/3 acopl\..*2 en vuelo.*2 cintas activas/);
    await activate(page.locator('#bench-options'));
    await page.locator('#bench-cubes').fill('12');
    await activate(page.locator('#bench-drop'));
    await page.waitForFunction(()=>!document.getElementById('bench-drop').disabled);
    await activate(page.locator('#bench-break'));
    assert.equal((await state()).active,'jolt',JSON.stringify(recovery));
    await activate(page.locator('#bench-exit'));
    console.log('Desarme del benchmark completado.');
    await activate(page.locator('#main-lab'));await activate(page.locator('#saves-lab-new'));
    await page.waitForFunction(()=>document.body.dataset.gameMode==='playing' && document.body.dataset.gameScene==='lab' && document.body.dataset.transitioning!=='true');
    console.log('Banco de pruebas abierto.');
    if(touch)await activate(page.locator('#pause-button'));
    else await page.keyboard.press('Escape');
    await activate(page.locator('#pause-save'));
    await activate(page.locator('#pause-settings'));
    await activate(page.locator('[data-settings-tab="performance"]'));
    const savedLab=await state();
    assert(Object.values(savedLab.slots).some(Boolean),'la prueba incluye una partida guardada');
    for(const chosen of ['cannon','jolt']){
      await select.selectOption(chosen);await activate(save);
      await page.waitForFunction(id=>!window.QBitsSettings.switching&&QBitsPhysics.active===id,chosen);
      assert.deepEqual((await state()).slots,savedLab.slots);
    }
    await activate(page.locator('#settings-back'));await activate(page.locator('#pause-resume'));
    await page.keyboard.press('F2');await page.keyboard.press('F3');
    await page.waitForFunction(()=>document.getElementById('process-engine').textContent.includes('Jolt Physics'));
    assert.match(await page.locator('#matter-engine').innerText(),/Jolt Physics/);
    assert.deepEqual(errors,[]);assert.deepEqual(recovery,[]);
    console.log('Banco con mecanismos ('+machinery.bodies+' cuerpos, '+machinery.constraints+' restricciones)'+'. Guardado, cambio desde pausa y reanudación con F2/F3 verificados.');
    console.log('Chromium: fallo de carga, reintento, cinco cambios y preferencia después de recargar. Cuerpos '+original.bodies+', restricciones '+original.constraints+'.');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});

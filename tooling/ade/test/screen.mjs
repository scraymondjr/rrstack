// The whole app in a real browser, on a copy of the fixture, at laptop and phone size. Saves screenshots.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { app, snapshot } from './helpers.mjs';
import { browser } from './browser.mjs';
import { APP_DIR } from '../lib/config.mjs';

const shots = path.join(APP_DIR, 'shots'); fs.mkdirSync(shots, { recursive: true });
export const run = (size, w, h) => test(`everything works on screen at ${size}`, { timeout: 60000 }, async t => {
  const a = await app(); t.after(a.stop); const b = await browser(); t.after(b.close);
  const p = await b.page(a.url, w, h), shot = (n, full) => p.shot(path.join(shots, `${n}-${size}.png`), full);
  const send = async text => { const n = await p.js(`document.querySelectorAll('.mine').length`); await p.js(`document.querySelector('#q').focus()`); await p.type(text); await p.key('Enter'); await p.until(`!document.querySelector('.working') && document.querySelectorAll('.mine').length > ${n} && document.querySelector('#talk').lastElementChild.matches('.reply,.problem')`); };
  const fits = async where => assert.ok(await p.sideways() <= 0, `${where} fits the width`);
  const has = text => p.until(`document.body.innerText.includes(${JSON.stringify(text)})`);
  const start = snapshot(a.project);

  await has('Box 1 of 9 is waiting on you.'); await fits('main'); await shot('main'); await shot('main-full', true);
  if (w > 600) assert.ok(await p.js(`document.querySelector('#q').getBoundingClientRect().bottom < innerHeight`), 'decision and ask box fit without scrolling');

  // open a box, then a source file inside it, then back, then close with Escape
  await p.click('Core flow', `document.querySelector('#path')`); await has('It passes when'); await shot('open-box');
  await p.click('the current plan', `document.querySelector('#sheet')`); await p.until(`document.querySelector('#sheet .prose')`); await p.until(`Math.abs([...document.querySelectorAll('#sheet [data-heading]')].find(e=>e.dataset.heading.startsWith('The one core flow')).getBoundingClientRect().top) < 200`);
  await fits('file'); await shot('open-file');
  await p.click('Show the raw text'); await p.until(`document.querySelector('.raw')`);
  await p.click('Back'); await has('It passes when'); await p.key('Escape'); await p.until(`!document.querySelector('#sheet').open`);

  // ask, follow up, a gap in the files, hostile text
  await send("What's waiting on me right now, and what comes after it?"); await has('From '); await fits('answer'); await shot('answer'); await shot('answer-full', true);
  await send('What colour is the logo?'); await has("The project files don't answer this."); await has('Earlier in this conversation (1)');
  await send('SCRIPT <img src=x onerror="window.pwned=1">'); assert.equal(await p.js('window.pwned === undefined'), true);
  assert.equal(await p.js(`document.querySelectorAll('#talk img, #talk script').length`), 0);
  await send('SIGNED-OUT'); await has('claude auth login'); await shot('problem');

  // direction: discard, then apply
  await send('Change box 2\'s name to "Walkthrough"'); await has('Nothing is saved until you click Apply.'); await fits('draft'); assert.ok(await p.js(`document.querySelector('.draft .main').getBoundingClientRect().bottom <= innerHeight`), 'Apply is in view'); assert.ok(await p.js(`[...document.querySelectorAll('#talk > .mine')].at(-1).getBoundingClientRect().top >= 0`), 'so is the start of the exchange'); await shot('before-after');
  assert.deepEqual(snapshot(a.project), start); await p.click('Discard'); await has('No files were touched'); assert.deepEqual(snapshot(a.project), start);
  await send('Change box 2\'s name to "Walkthrough"'); await p.click('Apply'); await p.until(`document.querySelector('#talk > .reply .outcome')?.innerText.startsWith('Applied')`); await p.until(`document.querySelector('#path').innerText.includes('Walkthrough')`);
  const changed = snapshot(a.project); assert.deepEqual(Object.keys(changed).filter(k => changed[k] !== start[k]), ['checklist.json']);

  // change it -> drafted -> applied -> approve -> undo
  await p.click('Change it', `document.querySelector('#need')`); await p.type('Say 20–100 doors'); await shot('change-it');
  await p.js(`window.dispatchEvent(new Event('focus'))`); await new Promise(r => setTimeout(r, 300));
  assert.equal(await p.js(`document.querySelector('.change textarea').value`), 'Say 20–100 doors', 'a refresh keeps half-typed notes');
  await p.click('Save my note'); await has('You asked for a change'); await shot('change-asked');
  await p.click('Draft this change'); await p.until(`document.querySelectorAll('.pair').length >= 2 && document.querySelector('.draft .main')`); await shot('before-after-two-files', true);
  await p.click('Apply', `document.querySelector('.draft:has(.main)')`); await p.until(`document.querySelector('.promise')?.innerText.includes('20–100')`); await has('New wording for you to read');
  await p.click('Approve', `document.querySelector('#need')`); await has('Box 2 of 9 is waiting on you.'); await has('1 of 9 passed.'); await fits('box 2'); await shot('box-2-decision', true);
  await p.click('Undo'); await has('Box 1 of 9 is waiting on you.');
  await p.click('Checklist change: one short setup list'); await has('Read it in the plan'); await fits('small item'); await shot('small-item', true);

  // Approve button has the right name and the app is keyboard friendly
  assert.ok(await p.js(`return [...document.querySelectorAll('button,textarea,summary')].every(e => (e.innerText || e.getAttribute('aria-label') || document.querySelector('label[for="'+e.id+'"]')?.innerText || e.textContent).trim())`), 'every control has a name');
  if (w < 600) assert.deepEqual(await p.js(`return [...document.querySelectorAll('.main,.plain,#path button')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<43).map(e=>e.textContent)`), [], 'buttons are big enough to tap');
  assert.deepEqual(p.problems.filter(x => !/409|400/.test(x)), [], 'no errors in the browser console');

  // reload keeps the conversation; a broken checklist is said plainly
  await p.go(a.url); await has('Earlier in this conversation');
  fs.writeFileSync(a.cfg.stateFile, '{ oops'); await p.js(`window.dispatchEvent(new Event('focus'))`); await has("The checklist can't be read"); await shot('broken-checklist');
});

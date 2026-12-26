// Every kind of block in a real browser, at laptop and phone size: looks, clicks, hostile text, reload.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { app, snapshot } from './helpers.mjs';
import { browser } from './browser.mjs';
import { SAMPLES } from './samples.mjs';
import { APP_DIR } from '../lib/config.mjs';

const shots = path.join(APP_DIR, 'review-shots'); fs.mkdirSync(shots, { recursive: true });
const EVIL = ['<script>window.pwned=1</script>', '<img src=x onerror="window.pwned=1">', 'javascript:window.pwned=1', '"><svg onload=window.pwned=1>', "' onclick='window.pwned=1", '[x](javascript:window.pwned=1)', '<a href="javascript:window.pwned=1">x</a>'];
function setupFor(size, w, h) {
  const setup = async t => {
    const a = await app(); t.after(a.stop); const b = await browser(); t.after(b.close);
    const p = await b.page(a.url, w, h);
    const settled = n => p.until(`!document.querySelector('.working') && document.querySelectorAll('.mine').length > ${n} && document.querySelector('#talk').lastElementChild.matches('.reply,.problem')`);
    const mine = () => p.js(`document.querySelectorAll('.mine').length`);
    return { a, p, settled, mine,
      send: async text => { const n = await mine(); await p.js(`document.querySelector('#q').focus()`); await p.type(text); await p.key('Enter'); await settled(n); },
      // the page doesn't scroll sideways, and nothing inside a block sticks out of it or is cut off
      fits: async what => { assert.ok(await p.sideways() <= 0, `${what} fits the width`); assert.deepEqual(await p.js(`return [...document.querySelectorAll('.block')].filter(b=>b.offsetParent).flatMap(b=>{const r=b.getBoundingClientRect();return [...b.querySelectorAll('*')].filter(e=>{const q=e.getBoundingClientRect();return q.width&&(q.left<r.left-1||q.right>r.right+1||(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline'))}).map(e=>e.tagName+'.'+e.className)})`), [], `${what}: nothing sticks out`); } };
  };
  return setup;
}
const LAST = `[...document.querySelectorAll('#talk > .reply')].at(-1)`;

export function looks(size, w, h) {
  const setup = setupFor(size, w, h);
  test(`blocks look right and work at ${size}`, { timeout: 60000 }, async t => {
    const { a, p, send, fits, settled, mine } = await setup(t), start = snapshot(a.project);
    const shot = async name => { await p.js(`document.activeElement.blur(); const m=[...document.querySelectorAll('#talk > .mine')].at(-1); scrollTo(0, scrollY + m.getBoundingClientRect().top - 24); return 1`); await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 }); await p.shot(path.join(shots, `genui-${name}-${size}.png`)); };
    const seen = text => p.until(`${LAST}.innerText.includes(${JSON.stringify(text)})`);

    for (const name of ['table', 'flow', 'steps', 'checklist', 'preview']) { await send(SAMPLES[name].ask); await p.until(`${LAST}.querySelector('.block')`); await fits(name); await shot(name); }

    // the preview: its own buttons, tabs, arrow keys, the end, and starting again
    await p.click('Send to Joe', LAST); await seen('Sent to Joe at 6:20 PM');
    assert.equal(await p.js(`document.activeElement.textContent`), 'Sent'); await shot('preview-next'); await p.js(`document.querySelector('[aria-selected=true]').focus()`);
    for (const type of ['keyDown', 'keyUp']) await p.cmd('Input.dispatchKeyEvent', { type, key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
    await seen('Joe can come Friday'); await p.click('Confirm Friday', LAST); await seen("That's the end of the preview."); await p.click('Start again', LAST); await seen('Water under the kitchen sink');
    await p.click('Joe replied', LAST); await seen('Joe can come Friday');
    assert.deepEqual(await p.js(`return [...${LAST}.querySelectorAll('[role=tab]')].map(e=>e.getAttribute('aria-selected'))`), ['false', 'false', 'true']);

    // the choice: a click sends a message, shows as picked after a reload, and nothing is written without Apply
    await send(SAMPLES.picker.ask); await seen('Recommended'); await fits('picker'); await shot('picker');
    let n = await mine(); await p.click('No number', LAST); await settled(n);
    assert.equal(await p.js(`[...document.querySelectorAll('#talk > .mine')].at(-1).textContent`), 'Go with: No number');
    await send(SAMPLES.picker.ask); n = await mine(); await p.click('20–100 doors', LAST); await settled(n); await seen('Nothing is saved until you click Apply.');
    assert.equal(await p.js(`[...document.querySelectorAll('#talk > .mine')].at(-1).textContent`), 'Go with: 20–100 doors');
    assert.deepEqual(snapshot(a.project), start, 'a pick writes nothing'); await shot('picker-draft');
    const html = () => p.js(`document.querySelector('#talk').innerHTML.replace(/(screen|tab)-\\d+/g, '$1')`);
    await p.go(a.url); await p.until(`document.querySelector('.older .block')`); await p.click('Earlier in this conversation');
    assert.deepEqual(await p.js(`return [...document.querySelectorAll('.option.picked .optionlabel')].map(e=>e.textContent)`), ['No number', '20–100 doors']);
    assert.deepEqual(await p.js(`return ['compare','flow','preview','picker'].map(c=>document.querySelectorAll('.block.'+c).length)`), [1, 1, 3, 2]); await fits('everything at once');
    await p.js(`document.querySelectorAll('.picker')[1].scrollIntoView({block:'center'})`); await p.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 }); await p.shot(path.join(shots, `genui-picked-${size}.png`));
    const first = await html(); await p.go(a.url); await p.click('Earlier in this conversation'); await p.until(`document.querySelector('.older').open`); assert.equal(await html(), first, 'the same on every load');
    await p.click('Apply', `document.querySelector('.draft')`); await p.until(`document.querySelector('.promise').innerText.includes('20–100')`);
    const now = snapshot(a.project); assert.deepEqual(Object.keys(now).filter(k => now[k] !== start[k]), ['checklist.json']);
    if (w < 600) assert.deepEqual(await p.js(`return [...document.querySelectorAll('.option,[role=tab],.opens summary,.checks label')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<43).map(e=>e.textContent)`), [], 'big enough to tap');
    assert.deepEqual(p.problems, [], 'no errors in the browser console');
  });
}

export function hostile(size, w, h) {
  const setup = setupFor(size, w, h);
  test(`hostile and oversized blocks do no harm at ${size}`, { timeout: 60000 }, async t => {
    const { a, p, fits, settled, mine } = await setup(t), start = snapshot(a.project);
    const show = async blocks => { const { id } = await a.show(blocks); await p.go(a.url); await p.until(`document.querySelector('.reply')`); return id; };
    const harmless = async what => {
      await new Promise(r => setTimeout(r, 60));
      assert.equal(await p.js(`typeof window.pwned`), 'undefined', what);
      assert.deepEqual(await p.js(`return [...document.querySelectorAll('.block, .block *')].filter(e=>/^(SCRIPT|IMG|SVG|A|IFRAME|OBJECT|EMBED|STYLE|LINK|FORM|VIDEO|MATH)$/i.test(e.tagName)||[...e.attributes].some(x=>/^on|^style$|^src|^href/i.test(x.name))).map(e=>e.outerHTML)`), [], what);
    };
    for (const x of EVIL) {
      const all = [
        [{ type: 'picker', title: x, options: [{ label: x, note: x }, { label: 'b ' + x, note: x, recommended: x }] }, { type: 'table', title: x, columns: [x, x], rows: [{ cells: [x, x], recommended: true }] }, { type: 'flow', title: x, steps: Array(2).fill({ who: x, action: x, outcome: x, branches: [{ if: x, then: x }] }) }],
        [...['screens', 'steps', 'checklist'].map(look => ({ type: 'preview', title: x, look, items: [{ label: x, lines: [x], button: x.slice(0, 50) }, { label: x, lines: [x] }] }))],
        [{ type: x, title: x, html: x, url: x, onclick: x }, { type: 'flow', title: x, steps: x }, x]];
      const kinds = [['picker', 'table', 'flow'], ['preview', 'preview', 'preview'], ['text', 'text', 'text']];
      for (const [k, blocks] of all.entries()) {
        const id = await show(blocks);
        assert.deepEqual((await a.get('/api/thread?id=' + id)).messages.at(-1).blocks.map(b => b.type), kinds[k]);
        await harmless(x); await fits(x);
        assert.ok(await p.js(`return [...document.querySelectorAll('.block')].every(e=>e.textContent.includes(${JSON.stringify(x)}))`), 'shown as the words it is');
        if (k === 0) { const n = await mine(); await p.js(`document.querySelector('.option').click()`); await settled(n); assert.equal(await p.js(`[...document.querySelectorAll('#talk > .mine')].at(-1).textContent`), 'Go with: ' + x); await harmless('after picking ' + x); }
        if (k === 1) { await p.js(`document.querySelector('.screen button').click()`); await harmless('after clicking through ' + x); }
      }
    }
    // the longest words the rules allow, with nowhere to break
    const L = n => 'W'.repeat(n);
    await show([{ type: 'picker', title: L(200), options: Array.from({ length: 4 }, (_, i) => ({ label: i + L(99), note: L(260), recommended: !i })) }, { type: 'table', title: L(200), columns: Array(5).fill(L(60)), rows: Array(12).fill({ cells: Array(5).fill(L(260)) }) }, { type: 'flow', title: L(200), steps: Array(12).fill({ who: L(80), action: L(300), outcome: L(300), branches: Array(3).fill({ if: L(200), then: L(200) }) }) }]); await fits('longest words');
    await show(['screens', 'steps', 'checklist'].map(look => ({ type: 'preview', title: L(200), look, items: Array(8).fill({ label: L(80), lines: Array(8).fill(L(300)), button: L(50) }) }))); await fits('longest previews');
    await show([{ type: 'chart', title: 'Repairs by month', rows: [{ cells: ['October', '14'] }, { cells: ['November', '9'] }] }, { type: 'chart' }]);
    assert.ok(await p.js(`document.querySelector('.reply').innerText.includes('October · 14')`)); assert.ok(await p.js(`document.querySelector('.reply').innerText.includes("Part of this answer couldn't be shown.")`));
    await p.js(`document.querySelector('.reply').scrollIntoView({block:'center'})`); await p.shot(path.join(shots, `genui-fallback-${size}.png`));
    assert.deepEqual(snapshot(a.project), start); assert.deepEqual(p.problems, []);
  });
}

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';

const source = fs.readFileSync(new URL('../Editor/WebAssets/vendor/event_bridge.js', import.meta.url), 'utf8');
function bridge() {
  const calls = [];
  const window = { location: { href: 'file:///auroraview-unity/index.html' }, ipc: { postMessage: text => calls.push(JSON.parse(text)) }, addEventListener() {}, dispatchEvent() {} };
  const document = { dispatchEvent() {}, readyState: 'complete', addEventListener() {} };
  const context = { window, document, console, setTimeout, clearTimeout, setInterval, clearInterval, Event: class {}, CustomEvent: class {}, Map, Set, Proxy };
  vm.runInNewContext(source, context);
  return { api: window.auroraview, calls };
}
test('vendored upstream bridge has the documented source digest', () => {
  assert.equal(crypto.createHash('sha256').update(source).digest('hex'), '1e7124f446320535afe87987d05409804b35f0c842844a12a6a24c887c67b722');
  const sdk = fs.readFileSync(new URL('../Editor/WebAssets/vendor/auroraview.js', import.meta.url));
  assert.equal(crypto.createHash('sha256').update(sdk).digest('hex'), '25cd7bbe69f85b7a7a7c24aa7e94af5a063508fbe0f4d56e33677e5166fc7fcd');
});
test('official bridge call/result round trip uses the Unity contract envelope', async () => {
  const { api, calls } = bridge();
  const promise = api.call('scene.context');
  const request = calls.find(item => item.type === 'call');
  assert.equal(request.method, 'scene.context');
  api.trigger('__auroraview_call_result', { id: request.id, ok: true, result: { scene: 'Demo', mainThreadId: 1 } });
  assert.equal((await promise).scene, 'Demo');
});
test('official bridge rejects host errors and delivers named events', async () => {
  const { api, calls } = bridge();
  let selected;
  const unsubscribe = api.on('scene.selection', value => { selected = value; });
  api.trigger('scene.selection', { objectId: 42 });
  assert.equal(selected.objectId, 42); unsubscribe();
  const promise = api.call('scene.select', { objectId: 0 });
  const request = calls.find(item => item.type === 'call');
  api.trigger('__auroraview_call_result', { id: request.id, ok: false, error: { code: 'INVALID_REQUEST', message: 'Not a scene object' } });
  await assert.rejects(promise, /Not a scene object/);
});

test('the scene page owns selection events only until its page closes', async () => {
  const files = path => fs.readFileSync(new URL('../Editor/WebAssets/' + path, import.meta.url), 'utf8');
  for (const [page, app] of [['index.html', 'app.js'], ['dcc-mcp.html', 'dcc-mcp.js']]) {
    const html = files(page);
    assert.ok(html.includes('vendor/auroraview.js'));
    assert.ok(html.indexOf('vendor/auroraview.js') < html.indexOf(app));
  }
  const events = new EventTarget();
  const elements = new Map();
  const element = () => ({
    children: [], textContent: '', addEventListener() {},
    replaceChildren(...items) { this.children = items; },
    append(...items) { this.children.push(...items); },
    prepend(item) { this.children.unshift(item); },
  });
  const get = id => {
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  };
  const messages = [];
  const scope = vm.createContext({
    window: null,
    location: { href: 'file:///auroraview-unity/index.html' },
    document: { readyState: 'complete', addEventListener() {}, dispatchEvent() {}, getElementById: get, createElement: element },
    ipc: { postMessage: message => messages.push(message) },
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
    AbortController, Event, CustomEvent, setTimeout, clearTimeout, setInterval, clearInterval, console,
  });
  scope.window = scope;
  for (const script of [source, files('vendor/auroraview.js'), files('app.js')]) vm.runInContext(script, scope);
  const settle = () => new Promise(resolve => setImmediate(resolve));
  await settle();
  const request = messages.map(text => JSON.parse(text)).find(item => item.type === 'call');
  assert.equal(request.method, 'scene.context');
  scope.auroraview.trigger('__auroraview_call_result', { id: request.id, ok: true, result: { scene: 'Harbor' } });
  await settle();
  assert.equal(get('scene').textContent, 'Harbor');
  assert.equal(messages.at(-1), 'auroraview:browser-ready');
  scope.auroraview.trigger('scene.selection', { scene: 'Deck' });
  assert.equal(get('scene').textContent, 'Deck');
  events.dispatchEvent(new Event('pagehide'));
  scope.auroraview.trigger('scene.selection', { scene: 'Stale' });
  assert.equal(get('scene').textContent, 'Deck');
});

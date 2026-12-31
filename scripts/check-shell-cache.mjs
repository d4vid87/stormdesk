import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const handlers = {}, entries = new Map();
let offline = false, storageFailure = false, writeFailure = false, fetchOptions;
let writes = 0, fetches = 0, matchedCache, deleted = [], claimed = false;
function reply(status = 200, type = 'text/javascript', directive = '') {
  const headers = new Headers({ 'Content-Type': type, 'Cache-Control': directive });
  return { status, ok: status >= 200 && status < 300, headers, clone() { return this; } };
}
let fresh = reply();
runInNewContext(readFileSync(new URL('../site/sw.js', import.meta.url), 'utf8'), {
  URL, Set,
  self: {
    location: { toString: () => 'https://example.com/sw.js?v=test', origin: 'https://example.com' },
    addEventListener: (name, fn) => handlers[name] = fn,
    clients: { claim: async () => { claimed = true; } },
  },
  caches: {
    keys: async () => ['wd-shell-test', 'wd-shell-test-public-assets', 'unrelated-cache'],
    delete: async name => { deleted.push(name); },
    open: async name => {
      if (storageFailure) throw Error('cache unavailable');
      matchedCache = name;
      return {
        match: async req => entries.get(req.url),
        put: async (req, response) => {
          if (writeFailure) throw Error('quota exceeded');
          entries.set(req.url, response);
          writes++;
        },
      };
    },
  },
  fetch: async (_, options) => {
    fetches++;
    fetchOptions = options;
    if (offline) throw Error('offline');
    return fresh;
  },
});
async function request(destination, pathname = '/js/layout.js', options = {}) {
  let result;
  const tasks = [];
  handlers.fetch({
    request: { method: 'GET', destination, url: 'https://example.com' + pathname, headers: new Headers(), ...options },
    respondWith: p => { result = p; }, waitUntil: p => tasks.push(p),
  });
  const response = await result;
  await Promise.all(tasks);
  return response;
}

assert.equal(await request('script'), fresh);
assert.equal(fetchOptions.cache, 'no-cache');
assert.equal(writes, 1);
assert.equal(matchedCache, 'wd-shell-test-public-assets', 'Only the current shell cache is read');
offline = true;
assert.equal(await request('script'), fresh);
for (const [destination, path] of [['image', '/icon.png'], ['font', '/font.woff2']]) {
  const cached = reply();
  entries.set('https://example.com' + path, cached);
  const before = fetches;
  assert.equal(await request(destination, path), cached);
  assert.equal(fetches, before);
}
for (const route of ['/api/forecast', '/config', '/pair/devices', '/pair/start', '/archive/backup', '/history.csv']) {
  assert.equal(await request('', route), undefined, `${route} fetch is never intercepted`);
  assert.equal(await request('document', route), undefined, `${route} navigation is never intercepted`);
}
assert.equal(await request('', '/new-private-endpoint'), undefined, 'Unknown fetch endpoints are not shell assets');
assert.equal(await request('document', '/', { headers: new Headers({ Authorization: 'Bearer test' }) }), undefined);
assert.equal(await request('script', '/js/layout.js', { method: 'POST' }), undefined);
assert.equal(await request('script', '', { url: 'https://other.example/app.js' }), undefined);

offline = false;
for (const directive of ['private, max-age=600', 'no-store']) {
  fresh = reply(200, 'text/html', directive);
  assert.equal(await request('document', '/'), fresh);
  assert.equal(writes, 1, 'Private/no-store responses are never persisted');
}
entries.set('https://example.com/', reply(200, 'text/html'));
fresh = reply(200, 'text/html');
assert.equal(await request('document', '/'), fresh);
assert.equal(entries.get('https://example.com/'), fresh);

for (const [destination, path, type] of [
  ['script', '/app.js', 'text/javascript'],
  ['style', '/app.css', 'text/css'],
]) {
  const url = 'https://example.com' + path;
  const good = reply(200, type);
  const html = reply(200, 'TeXt/HtMl; charset=utf-8');
  for (const failure of [reply(404), reply(503), html]) {
    fresh = failure;
    for (const hit of [undefined, good, reply(404), html]) {
      if (hit) entries.set(url, hit);
      else entries.delete(url);
      const before = fetches;
      const previousWrites = writes;
      assert.equal(await request(destination, path), hit === good ? good : failure);
      assert.equal(fetches, before + 1);
      assert.equal(fetchOptions.cache, 'no-cache');
      assert.equal(writes, previousWrites);
    }
  }
  entries.set(url, good);
  assert.equal(await request(destination, path), good);
  storageFailure = true;
  assert.equal(await request(destination, path), fresh);
  storageFailure = false;
  fresh = reply(200, type);
  assert.equal(await request(destination, path), fresh);
  assert.equal(entries.get(url), fresh);
  offline = true;
  assert.equal(await request(destination, path), fresh);
  offline = false;
  for (const directive of ['private', 'no-store']) {
    const previousWrites = writes;
    fresh = reply(200, type, directive);
    assert.equal(await request(destination, path), fresh);
    assert.equal(writes, previousWrites);
  }
}
fresh = reply();
storageFailure = true;
assert.equal(await request('script'), fresh, 'Disabled cache still permits successful network loads');
storageFailure = false; writeFailure = true;
assert.equal(await request('script'), fresh, 'Quota errors are contained in the cache task');
let activation;
handlers.activate({ waitUntil: p => { activation = p; } });
await activation;
assert.deepEqual(deleted, ['wd-shell-test'], 'Old potentially sensitive shell cache is removed on activation');
assert.ok(claimed);
console.log('Shell cache: private/API isolation, current-cache scope, offline fallback and storage failures passed.');

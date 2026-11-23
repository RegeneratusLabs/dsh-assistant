/**
 * Self-test for @local/dsh-studio — the English-first design skill and its page.
 *
 *   node plugins/studio/selftest.mjs
 *
 * No DSH process, no browser, no network. Checks the wiring a translation can
 * break silently: the bundle patch must find the skill directory and run the
 * package's own row, the skill must keep its English identity, every path
 * SKILL.md promises must exist, and no upstream identifier may survive in the
 * scripts. The Phase 1 page is checked the same way: the works store's
 * validation and modes, the tool's plain-error discipline, the routes the page
 * reads, and the client registrations — loaded through the shared harness, so
 * only the pure parts run. Phase 2 adds the brief-to-draft loop: the prefilled
 * conversation prompts, the preview/export routes (hermetic: no chrome spawn),
 * the overlay and download flow, and locale parity for every new string. Phase 3
 * adds the brand kit: the WCAG maths in both halves, the store's save gate and
 * its refusals, the tool's brand action, the brand routes, and the Brand view's
 * form, badges and prompt line. Phase 4 adds the template gallery: the pinned
 * specimen map and its route, the six template and three workflow prompts, the
 * gallery view and Home's way into it, and a static pin that no effect depends
 * on a state it sets.
 */
import assert from 'node:assert/strict';
import fs, { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, truncateSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = path.dirname(fileURLToPath(import.meta.url));
const skillDir = path.join(root, 'skill');
const read = (...parts) => readFileSync(path.join(root, ...parts), 'utf8');
const pass = (message) => process.stdout.write(`PASS ${message}\n`);

/** A throwaway profile home for the Host half; the real one is never touched. */
const home = mkdtempSync(path.join(os.tmpdir(), 'dsh-studio-selftest-'));
process.env.DSH_HOME = home;
process.on('exit', () => rmSync(home, { recursive: true, force: true }));

const cjk = /[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uff00-\uffef]/;
/** Characters that may legitimately appear in English prose. */
const prose = (text) => text.replace(/[·×→←—–…「」『』【】]/g, '');

const manifest = JSON.parse(read('package.json'));
assert.equal(manifest.name, '@local/dsh-studio');
assert.equal(manifest.dsh?.bundle?.patch, './cordis.patch.yml');
assert.equal(manifest.exports['./package.json'], './package.json');
for (const [name, version] of Object.entries(manifest.dependencies ?? {})) {
  assert.match(version, /^\d+\.\d+\.\d+$/, `${name} must be pinned to an exact version`);
}
pass('manifest: bundle patch, exported package.json, pinned dependencies');

// The patch computes the skill directory from the package location, so a link
// install and a copied install both work; both halves of that expression matter.
const patch = read('cordis.patch.yml');
assert.match(patch, /providerName: studio/);
assert.match(patch, /@local\/dsh-studio\/package\.json/);
assert.match(patch, /'skill'\)/);
assert.match(patch, /@deepseek-ai\/dsh-skill-filesystem/);
pass('patch: filesystem provider rooted at the package skill directory');

const skill = read('skill', 'SKILL.md');
const front = /^---\n([\s\S]*?)\n---\n/.exec(skill);
assert.ok(front, 'SKILL.md must open with YAML frontmatter');
assert.match(front[1], /^name: studio$/m);
assert.match(front[1], /^description: /m);
assert.match(front[1], /version: 0\.1\.0/);
assert.match(front[1], /Regeneratus Labs/);
const description = /^description: (.*)$/m.exec(front[1])[1];
assert.ok(!cjk.test(description), 'the description agents see must be English');
assert.match(description, /prototype/i);
assert.match(description, /deck|slides/i);
assert.match(description, /animation/i);
assert.match(description, /critique/i);
pass('skill frontmatter: name, English description, trigger coverage, provenance');

// Every resource SKILL.md promises must be on disk. Drop prose punctuation and
// placeholders before checking so only real paths are tested.
const promised = new Set();
for (const match of skill.matchAll(/`((?:references|scripts)\/[^`]+?)`/g)) {
  const candidate = match[1].replace(/[.,;:)]+$/, '').trim();
  if (candidate.includes('<') || candidate.includes('*') || candidate.includes('…')) continue;
  promised.add(candidate);
}
assert.ok(promised.size >= 25, `expected the skill to promise its references and scripts, found ${promised.size}`);
for (const relative of promised) {
  assert.ok(existsSync(path.join(skillDir, relative)), `SKILL.md points at missing ${relative}`);
}
pass(`skill references resolve (${promised.size} paths)`);

// The gate file was renamed with the fork; the old Chinese name must not linger
// in instructions or in the scripts that write it.
assert.match(skill, /director-script\.md/);
for (const doc of ['skill/SKILL.md', 'skill/references/modules/motion.md', 'skill/references/ai-video-review.md']) {
  assert.ok(!read(doc).includes('导演稿'), `${doc} still names the old gate file`);
}
pass('gate filenames translated (director-script.md)');

// The state directory and env var were renamed; a leftover upstream name would
// write to the wrong place (and, under workspace permissions, fail).
const scripts = readdirSync(path.join(skillDir, 'scripts'), { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.(py|mjs|js|sh)$/.test(file))
  .map((file) => path.join('skill', 'scripts', file));
for (const file of scripts) {
  const body = read(file);
  assert.ok(!body.includes('HUASHU_DESIGN_HOME'), `${file} still reads HUASHU_DESIGN_HOME`);
  assert.ok(!body.includes('HUASHU_CLOUD_OK'), `${file} still reads HUASHU_CLOUD_OK`);
  if (file.endsWith('html2pptx.js')) continue; // upstream copyright line is licence text
  assert.ok(!body.includes('huashu-design'), `${file} still carries the upstream package name`);
}
pass(`scripts renamed to STUDIO_HOME / ~/.dsh-studio (${scripts.length} files)`);

// Translation completeness: headings must be English everywhere. Quoted CJK
// examples inside bodies are allowed where the subject is Chinese typography,
// the platform's copy rules, or provenance.
const docs = [
  'skill/SKILL.md',
  ...readdirSync(path.join(skillDir, 'references'), { withFileTypes: true })
    .flatMap((entry) => entry.isDirectory()
      ? readdirSync(path.join(skillDir, 'references', entry.name)).map((file) => `skill/references/${entry.name}/${file}`)
      : [`skill/references/${entry.name}`])
    .filter((file) => file.endsWith('.md'))
].map((file) => [file, read(file)]);
assert.ok(docs.length >= 45, `expected the full reference library, found ${docs.length} docs`);
for (const [file, body] of docs) {
  for (const heading of body.matchAll(/^(#{1,6}) (.+)$/gm)) {
    assert.ok(!cjk.test(prose(heading[2])), `${file} has a Chinese heading: ${heading[2]}`);
  }
  assert.ok(body.length > 200, `${file} looks truncated`);
}
pass(`reference library translated (${docs.length} docs, English headings, non-empty)`);

// The style library promises a specimen image per style; a broken path would
// send the agent looking for a screenshot that is not there.
const styles = read('skill', 'references', 'design-styles.md');
const specimens = [...styles.matchAll(/assets\/style-specimens\/[^\s`"')]+/g)]
  .map((match) => match[0])
  .filter((specimen) => !/[<>|]/.test(specimen));
assert.ok(specimens.length >= 40, `expected the specimen library to be referenced, found ${specimens.length}`);
for (const specimen of specimens) {
  assert.ok(existsSync(path.join(skillDir, specimen)), `design-styles.md points at missing ${specimen}`);
}
pass(`style specimens resolve (${specimens.length} paths)`);

/* ── Phase 1: the UI spine ────────────────────────────────────────────────── */
// The page is a host-owned list plus one client registration. What breaks
// silently here is manifest shape, a missing locale key, a tool that throws
// instead of explaining, and a store that forgets its modes.

// The client half must be a browser artifact the module system can compose, and
// the Host row must resolve to this package's own entry.
assert.equal(manifest.exports['.'], './index.js');
assert.equal(manifest.exports['./client'], './client.js');
assert.equal(manifest.dsh?.client?.platform, 'web');
assert.equal(manifest.dsh?.client?.immediately, true);
assert.ok(Array.isArray(manifest.dsh?.client?.inject), 'dsh.client needs an inject list');
assert.ok(
  manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-sidebar') &&
    manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-layout') &&
    manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-workspace'),
  `the page needs the sidebar, layout and workspace rows, not ${manifest.dsh.client.inject.join(', ')}`,
);
assert.deepEqual(
  Object.keys(manifest.dependencies ?? {}).sort(),
  ['pdf-lib', 'playwright', 'pptxgenjs'],
  'the page must not add a runtime dependency',
);
pass('manifest: client export, web client row, no new dependencies');

// Order is the point: the skill row stays first, the package row second.
const rows = [...patch.matchAll(/^\s*- id: ([^\s]+)\s*$/gm)].map((match) => match[1]);
assert.deepEqual(rows, ['dsh-studio-skill', 'studio'], `patch rows are ${rows.join(', ')}`);
assert.match(patch, /name: '@local\/dsh-studio'/);
pass('patch: skill row first, the package row second');

const upstream = ['guizang', '歸藏', 'media-desk', 'woniuniuniu', 'op7418', 'nexu-io', 'opendesign'];
for (const file of ['index.js', 'store.js', 'tools.js', 'export.js', 'client.js']) {
  const body = read(file);
  assert.ok(body.length > 3000, `${file} looks truncated`);
  assert.ok(!cjk.test(body), `${file} must be English only`);
  for (const word of upstream) assert.ok(!body.includes(word), `${file} still carries "${word}"`);
}
pass('host and client files exist, are English, and carry no upstream identifiers');

// The page may not reach into Harness Client internals, write outside its own
// component tree, or bypass the locale service.
const client = read('client.js');
assert.ok(!client.includes('dsh-client-ui-primitives'), 'client.js must not use client UI primitives');
assert.ok(!/require\(\s*['"]@deepseek-ai\//.test(client), 'client.js must not require a DSH client package');
assert.ok(!client.includes('document.body.appendChild'), 'client.js must not append to document.body');
assert.match(client, /ctx\.slots\.inject\('sidebar\.panellist'/);
assert.match(client, /ctx\.slots\.inject\('main'/);
assert.match(client, /ctx\.locale\.register\(NS, \{ en \}\)/);
assert.match(client, /api\/studio/);
assert.match(client, /ctx\.slots\.register/);
assert.ok(client.includes('uiWorkspace'), 'the page must ask the Workspace service for its prefilled conversation');
pass('client: no primitives, no body writes, panel + page registered through the locale service');

// One palette only: a colour literal may appear as a var() fallback, so a
// renamed token degrades instead of going black, but never as a paint on its
// own. Strip comments and the fallbacks, then no colour literal may remain.
const css = /const CSS = `([\s\S]*?)`;/.exec(client)?.[1] ?? '';
assert.ok(css.length > 1000, 'the stylesheet must be a single block');
assert.ok(!/var\(--dsw-alias-[a-z0-9-]+\)/.test(css), 'every theme token needs a fallback value');
const withoutFallbacks = css.replace(/var\(\s*--dsw-alias-[a-z0-9-]+\s*,\s*(?:rgba?\([^)]*\)|[^()]*)\)/g, 'var(--token)');
const paints = withoutFallbacks.replace(/\/\*[\s\S]*?\*\//g, '');
assert.ok(!/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/.test(paints), 'client.js must not paint with a literal colour outside a var() fallback');
// The only other colour literals in the file are the swatch data a person
// edits — the starter kit and an added swatch's default — which are values in a
// form, not paints. The block is marked so this scan can tell the two apart
// without going blind to a literal colour sneaking into a component.
const swatchData = /\/\* swatch data:[\s\S]*?\/\* end swatch data \*\//;
assert.ok(swatchData.test(client), 'the swatch data must be marked for the colour scan');
const outsideCss = client
  .replace(/const CSS = `[\s\S]*?`;/, '')
  .replace(swatchData, '')
  .replace(/\/\*[\s\S]*?\*\//g, '');
assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(outsideCss), 'literal colours outside the marked swatch data are paints in disguise');
pass('client: theme tokens only, each with a fallback, no second palette');

// Every key the page asks for must exist in the English dictionary, and the
// dictionary file is the one the Plugin Manager reads.
const locale = JSON.parse(read('locale', 'en.json'));
assert.ok(locale.meta?.title && locale.meta?.description, 'locale/en.json needs meta.title and meta.description');
const dictionary = locale.ui ?? {};
const usedKeys = new Set([...client.matchAll(/\bt\('([^']+)'\)/g)].map((match) => match[1]));
assert.ok(usedKeys.size >= 20, `expected a real page, found ${usedKeys.size} locale keys`);
for (const key of usedKeys) {
  assert.ok(Object.prototype.hasOwnProperty.call(dictionary, key), `client.js uses t('${key}') but locale/en.json has no ui.${key}`);
}
pass(`locale: English dictionary covers all ${usedKeys.size} keys used by the page`);

// The store owns everything under $DSH_HOME/studio and nothing else, with the
// profile's private modes.
const indexBody = read('index.js');
const storeBody = read('store.js');
assert.ok(indexBody.includes('$DSH_HOME/studio'), 'index.js must name $DSH_HOME/studio');
assert.match(storeBody, /0o700/, 'the store must create private directories');
assert.match(storeBody, /0o600/, 'the store must write a private library file');
assert.match(indexBody, /connection\.fetch\.register/);
assert.match(indexBody, /\/api\/studio/);
assert.match(indexBody, /\/api\/studio\/preview/);
assert.match(indexBody, /\/api\/studio\/export/);
assert.match(indexBody, /ctx\.tools\.register/);
pass('host: $DSH_HOME/studio paths, 0700/0600 guards, one tool and the page routes');

/* ── the works store ─────────────────────────────────────────────────────── */

const { apply, libraryDir } = await import('./index.js');
const { openStore, StudioError } = await import('./store.js');
const { buildTools } = await import('./tools.js');
const { AA_NORMAL, contrastRatio: hostContrast } = await import('./color.js');

/** The error a call throws, or null when it does not throw. */
function thrown(fn) {
  try {
    fn();
    return null;
  } catch (error) {
    return error;
  }
}

assert.equal(libraryDir(), path.join(home, 'studio'));

const storeDir = path.join(home, 'workstore');
const store = openStore(storeDir);
const thumbs = path.join(storeDir, 'thumbs');
assert.ok(statSync(storeDir).isDirectory() && statSync(thumbs).isDirectory(), 'openStore creates its directory and thumbs/');
assert.equal(statSync(storeDir).mode & 0o777, 0o700, 'the library directory is private');
assert.equal(statSync(thumbs).mode & 0o777, 0o700, 'the thumbs directory is private');
assert.ok(!existsSync(store.libraryPath), 'opening the store writes no file');

const first = store.addWork({ path: path.join(home, 'decks', 'offsite.html'), title: 'Offsite deck', module: 'Deck' });
assert.equal(first.created, true);
assert.equal(first.work.id, 'WORK-1');
assert.equal(first.work.module, 'deck');
assert.equal(first.work.theme, null);
assert.equal(first.work.thumb, null);
assert.match(first.work.createdAt, /^\d{4}-\d{2}-\d{2}T/);
assert.equal(statSync(store.libraryPath).mode & 0o777, 0o600, 'the library file is private');

const updated = store.addWork({ path: path.join(home, 'decks', 'offsite.html'), title: 'Offsite deck, revised', module: 'deck', theme: 'Editorial' });
assert.equal(updated.created, false, 'the same path updates rather than duplicates');
assert.equal(updated.work.id, first.work.id);
assert.equal(updated.work.createdAt, first.work.createdAt);
assert.equal(updated.work.theme, 'Editorial');

const second = store.addWork({ path: path.join(home, 'pages', 'launch.html'), title: 'Launch page', module: 'web' });
assert.equal(second.work.id, 'WORK-2');
assert.equal(store.listWorks().map((work) => work.id).join(','), 'WORK-2,WORK-1', 'newest work first');
assert.equal(JSON.parse(readFileSync(store.libraryPath, 'utf8')).length, 2);

const unknownField = thrown(() => store.addWork({ path: path.join(home, 'x.html'), title: 'x', module: 'web', extra: 1 }));
assert.ok(unknownField instanceof StudioError && unknownField.code === 'unknown_field', 'an unknown field is a named StudioError');
assert.equal(thrown(() => store.addWork({ path: path.join(home, 'x.html'), title: '  ', module: 'web' }))?.code, 'missing_field');
assert.equal(thrown(() => store.addWork({ path: path.join(home, 'x.html'), title: 'x', module: 'Web 2.0' }))?.code, 'invalid_module');
assert.equal(thrown(() => store.addWork({ path: path.join(home, 'x.html'), title: 'x', module: 'web', theme: 'x'.repeat(200) }))?.code, 'field_too_long');
assert.equal(thrown(() => store.addWork({ path: path.join(home, 'x.html'), title: 'x', module: 'web', id: 'WORK-9' }))?.code, 'unknown_field');

const expanded = store.addWork({ path: '~/notes/deck.html', title: 'Tilde path', module: 'web' });
assert.equal(expanded.work.path, path.join(os.homedir(), 'notes', 'deck.html'), '~/ expands at registration');
const relative = store.addWork({ path: 'relative/thing.html', title: 'Relative path', module: 'web' });
assert.equal(relative.work.path, path.join(process.cwd(), 'relative', 'thing.html'), 'a relative path resolves once, against the working directory');
assert.equal(store.removeWork(expanded.work.id).id, expanded.work.id);
assert.equal(thrown(() => store.removeWork('WORK-404'))?.code, 'not_found');
assert.equal(thrown(() => store.removeWork(''))?.code, 'missing_id');
assert.equal(store.listWorks().length, 3, 'the removals left the rest of the library alone');

// A file that cannot be read is reported by position and never overwritten.
const brokenDir = path.join(home, 'broken');
const broken = openStore(brokenDir);
writeFileSync(broken.libraryPath, '{not json', { mode: 0o600 });
assert.equal(thrown(() => broken.listWorks())?.code, 'store_corrupt');
writeFileSync(broken.libraryPath, JSON.stringify([{ id: 'WORK-1', title: 'x', path: '/x', module: 'web', theme: null, createdAt: new Date().toISOString(), thumb: null, extra: true }]));
assert.equal(thrown(() => broken.listWorks())?.code, 'unknown_field');
writeFileSync(broken.libraryPath, JSON.stringify([{ id: 'WORK-1', title: 'x', path: '/x', module: 'web', theme: null, createdAt: new Date().toISOString(), thumb: '../escape.png' }]));
assert.equal(thrown(() => broken.listWorks())?.code, 'invalid_thumb');
assert.equal(thrown(() => broken.addWork({ path: '/y', title: 'y', module: 'web' }))?.code, 'invalid_thumb', 'a write refuses a library it cannot read');

// A write that fails mid-way must not leave its temp file behind for the next
// run to trip on. The failure is simulated because a real full disk is not
// available here; the cleanup path is what is under test.
const writeFileSyncOriginal = fs.writeFileSync;
fs.writeFileSync = (target, ...rest) => {
  writeFileSyncOriginal(target, 'partial', { mode: 0o600 });
  throw new Error('simulated full disk');
};
const failedWrite = thrown(() => store.addWork({ path: path.join(home, 'decks', 'another.html'), title: 'Another deck', module: 'deck' }));
fs.writeFileSync = writeFileSyncOriginal;
assert.ok(failedWrite instanceof Error, 'a failed write surfaces the error');
assert.ok(!readdirSync(storeDir).some((name) => name.endsWith('.tmp')), 'a failed write cleans up its temp file');
pass('store: ids, one-work-per-path, validation, modes, corrupt-file refusal, write cleanup');

/* ── the tool ────────────────────────────────────────────────────────────── */

const [tool] = buildTools({ store });
assert.equal(tool.name, 'studio_library');
const addMessage = await tool.execute({ action: 'add', path: path.join(home, 'motion', 'loop.mp4'), title: 'Loop', module: 'Motion' });
assert.match(addMessage.message, /^Registered WORK-\d+: Loop \[motion\] — /);
const again = await tool.execute({ action: 'add', path: path.join(home, 'motion', 'loop.mp4'), title: 'Loop, second pass', module: 'motion' });
assert.match(again.message, /^Updated WORK-\d+: Loop, second pass/);
const refused = await tool.execute({ action: 'add', path: path.join(home, 'motion', 'loop.mp4'), title: 'Loop', module: 'motion', id: 'WORK-99' });
assert.match(refused.message, /^Not saved: a work has no field "id"/);
const listed = await tool.execute({ action: 'list' });
assert.match(listed.message, /^Works \(\d+\)\nWORK-\d+ {2}/);
const unknownAction = await tool.execute({ action: 'wobble' });
assert.match(unknownAction.message, /^Not saved: "wobble" is not add, list, remove or brand\.$/);
const removedByTool = await tool.execute({ action: 'remove', id: JSON.parse(readFileSync(store.libraryPath, 'utf8')).at(-1).id });
assert.match(removedByTool.message, /^Removed WORK-\d+: /);
pass('tool: add/update/list/remove answer in plain sentences, refusals included');

/* ── the routes the page reads ───────────────────────────────────────────── */

// The export route needs a browser to render; pointing the row at a path that
// does not exist keeps this test hermetic — every export request below stops at
// "no browser found" before any process is spawned.
const missingChrome = path.join(home, 'no-browsers', 'chrome-headless-shell');
const routes = [];
const registered = [];
const disposers = [];
const ctx = {
  tools: { register: (definition) => registered.push(definition) },
  connection: { fetch: { register: async (route) => { routes.push(route); return async () => {}; } } },
  effect: (fn) => { disposers.push(fn()); },
};
await apply(ctx, { chromeBinary: missingChrome });
assert.deepEqual(
  routes.map((route) => route.path).sort(),
  [
    '/api/studio',
    '/api/studio/brand',
    '/api/studio/export',
    '/api/studio/preview',
    '/api/studio/specimen',
    '/api/studio/thumb',
  ],
);
assert.deepEqual(registered.map((definition) => definition.name), ['studio_library']);

const listRoute = routes.find((route) => route.path === '/api/studio');
const empty = await (await listRoute.fetch({ url: '/api/studio', signal: undefined })).json();
assert.equal(empty.ok, true);
assert.deepEqual(empty.works, [], 'a fresh profile has no works');
assert.equal(empty.brandName, null, 'a fresh profile has no brand kit name');

const homeTool = registered[0];
await homeTool.execute({ action: 'add', path: path.join(home, 'pages', 'landing.html'), title: 'Landing', module: 'web' });
const payload = await (await listRoute.fetch({ url: '/api/studio', signal: undefined })).json();
assert.equal(payload.works.length, 1);
assert.equal(payload.works[0].title, 'Landing');

const thumbsDir = path.join(home, 'studio', 'thumbs');
mkdirSync(thumbsDir, { recursive: true, mode: 0o700 });
writeFileSync(path.join(thumbsDir, 'cover.png'), Buffer.from('89504e470d0a1a0a', 'hex'), { mode: 0o600 });
const thumbRoute = routes.find((route) => route.path === '/api/studio/thumb');
const thumb = await thumbRoute.fetch({ url: '/api/studio/thumb?name=cover.png', signal: undefined });
assert.equal(thumb.status, 200);
assert.equal(thumb.headers.get('content-type'), 'image/png');
assert.equal((await thumb.arrayBuffer()).byteLength, 8);
const traversal = await thumbRoute.fetch({ url: '/api/studio/thumb?name=../library.json', signal: undefined });
assert.equal(traversal.status, 404, 'a path is not a thumbnail name');
const markup = await thumbRoute.fetch({ url: '/api/studio/thumb?name=cover.svg', signal: undefined });
assert.equal(markup.status, 404, 'only raster thumbnails are served');
const outside = path.join(home, 'outside.png');
writeFileSync(outside, Buffer.from('89504e470d0a1a0a', 'hex'), { mode: 0o600 });
try {
  symlinkSync(outside, path.join(thumbsDir, 'linked.png'));
  const linked = await thumbRoute.fetch({ url: '/api/studio/thumb?name=linked.png', signal: undefined });
  assert.equal(linked.status, 404, 'a symlink in thumbs/ is not a thumbnail');
} catch (error) {
  // Windows without developer mode cannot create a symlink; the check is
  // meaningless there, but any other failure is real.
  if (!['EPERM', 'EACCES', 'ENOSYS'].includes(error?.code)) throw error;
}

/* Specimens: the pinned map is the allowlist, not the directory. A sheet that
   exists but is not pinned is refused, traversal is refused, and the bytes and
   headers come from the pinned file. */
const { MAX_SPECIMEN_BYTES, SPECIMEN_DIR, SPECIMEN_FILES, specimenResponse } = await import('./specimens.js');

/** The pixel size in a JPEG's start-of-frame marker, so a render can be pinned. */
function jpegSize(file) {
  const bytes = readFileSync(file);
  let at = 2;
  while (at + 9 < bytes.length) {
    if (bytes[at] !== 0xff) {
      at += 1;
      continue;
    }
    const marker = bytes[at + 1];
    if (marker >= 0xc0 && marker <= 0xc3) {
      return { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7) };
    }
    at += 2 + bytes.readUInt16BE(at + 2);
  }
  return null;
}

assert.equal(SPECIMEN_FILES.length, 9, 'one sheet per gallery card');
assert.equal(new Set(SPECIMEN_FILES).size, SPECIMEN_FILES.length, 'no sheet is pinned twice');
for (const sheet of SPECIMEN_FILES) {
  assert.ok(
    /^en\/[A-Za-z0-9][A-Za-z0-9._-]*\.jpg$/.test(sheet),
    `pinned sheet ${sheet} is an English-edition raster file name`,
  );
  assert.ok(existsSync(path.join(SPECIMEN_DIR, sheet)), `pinned sheet ${sheet} exists`);
  const source = path.join(SPECIMEN_DIR, sheet.replace(/\.jpg$/, '.html'));
  assert.ok(existsSync(source), `pinned sheet ${sheet} has its translation source`);
  assert.ok(!cjk.test(readFileSync(source, 'utf8')), `pinned sheet ${sheet} carries no Chinese copy`);
  assert.deepEqual(jpegSize(path.join(SPECIMEN_DIR, sheet)), { width: 1200, height: 750 }, `${sheet} is a 1200x750 render`);
}
const specimenRoute = routes.find((route) => route.path === '/api/studio/specimen');
for (const sheet of SPECIMEN_FILES) {
  const response = await specimenRoute.fetch({
    url: `/api/studio/specimen?name=${encodeURIComponent(sheet)}`,
    signal: undefined,
  });
  assert.equal(response.status, 200, `${sheet} is served`);
  assert.equal(response.headers.get('content-type'), 'image/jpeg');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(
    (await response.arrayBuffer()).byteLength,
    statSync(path.join(SPECIMEN_DIR, sheet)).size,
    `${sheet} is served whole`,
  );
}
assert.equal(
  (await specimenRoute.fetch({ url: '/api/studio/specimen?name=sheet-app.jpg', signal: undefined })).status,
  404,
  'an existing sheet that is not pinned is refused',
);
assert.equal(
  (await specimenRoute.fetch({ url: '/api/studio/specimen', signal: undefined })).status,
  404,
  'no name is a miss',
);
assert.equal(
  (await specimenRoute.fetch({ url: '/api/studio/specimen?name=..%2Fpackage.json', signal: undefined })).status,
  404,
  'traversal is refused',
);
assert.equal(
  (
    await specimenRoute.fetch({
      url: '/api/studio/specimen?name=en%2F..%2F..%2Fpackage.json',
      signal: undefined,
    })
  ).status,
  404,
  'a traversal with the edition prefix is refused',
);
assert.equal(
  (await specimenRoute.fetch({ url: '/api/studio/specimen?name=%2Fetc%2Fpasswd', signal: undefined })).status,
  404,
  'an absolute path is refused',
);

/* A throwaway copy of the pinned layout exercises the refusals that need a
   planted file: a symlink at a pinned name, a directory at a pinned name, and
   a sheet over the byte cap. The shipped library is never written to. */
const pinnedPoster = SPECIMEN_FILES.find((sheet) => sheet.startsWith('en/09-tanaka'));
const specimenTmp = path.join(home, 'specimens');
mkdirSync(path.join(specimenTmp, path.dirname(pinnedPoster)), { recursive: true, mode: 0o700 });
const realSheet = path.join(home, 'real-sheet.jpg');
writeFileSync(realSheet, Buffer.from('ffd8ff', 'hex'), { mode: 0o600 });
try {
  symlinkSync(realSheet, path.join(specimenTmp, pinnedPoster));
  const linkedSheet = await specimenResponse(
    { url: `/api/studio/specimen?name=${encodeURIComponent(pinnedPoster)}` },
    specimenTmp,
  );
  assert.equal(linkedSheet.status, 404, 'a symlink at a pinned name is not a sheet');
} catch (error) {
  // Windows without developer mode cannot create a symlink; the check is
  // meaningless there, but any other failure is real.
  if (!['EPERM', 'EACCES', 'ENOSYS'].includes(error?.code)) throw error;
}

const specimenDirs = path.join(home, 'specimens-dir');
mkdirSync(path.join(specimenDirs, path.dirname(pinnedPoster)), { recursive: true, mode: 0o700 });
mkdirSync(path.join(specimenDirs, pinnedPoster), { recursive: true });
assert.equal(
  (await specimenResponse({ url: `/api/studio/specimen?name=${encodeURIComponent(pinnedPoster)}` }, specimenDirs))
    .status,
  404,
  'a directory at a pinned name is not a sheet',
);

const specimenBig = path.join(home, 'specimens-big');
mkdirSync(path.join(specimenBig, path.dirname(pinnedPoster)), { recursive: true, mode: 0o700 });
const bigSheet = path.join(specimenBig, pinnedPoster);
writeFileSync(bigSheet, '', { mode: 0o600 });
truncateSync(bigSheet, MAX_SPECIMEN_BYTES + 1);
assert.equal(
  (await specimenResponse({ url: `/api/studio/specimen?name=${encodeURIComponent(pinnedPoster)}` }, specimenBig))
    .status,
  404,
  'a sheet over the byte cap is refused before it is read',
);
writeFileSync(bigSheet, Buffer.from('ffd8ff', 'hex'), { mode: 0o600 });
const smallSheet = await specimenResponse(
  { url: `/api/studio/specimen?name=${encodeURIComponent(pinnedPoster)}` },
  specimenBig,
);
assert.equal(smallSheet.status, 200, 'the same pinned name is served under the cap');
assert.equal((await smallSheet.arrayBuffer()).byteLength, 3);
// The type cap is closed by construction: every pinned name is a raster sheet,
// so markup has no pinned name to arrive under.
assert.ok(SPECIMEN_FILES.every((sheet) => !sheet.toLowerCase().endsWith('.svg')), 'markup is never pinned');
pass('P4 route: pinned specimen map, unknown/existing/traversal/symlink/type/size refusals, headers');

/* ── Phase 2: preview and export ─────────────────────────────────────────── */

const {
  buildExportArgs,
  exportFilename,
  exportResponse,
  findChromeBinary,
  MAX_PREVIEW_BYTES,
  resolveChrome,
} = await import('./export.js');

// The browser detection is duplicated from the browse plugin on purpose, so it
// is pinned here: an empty cache yields '', a configured binary wins, and a
// blank value falls back to detection.
const emptyBrowsers = path.join(home, 'no-browsers');
mkdirSync(emptyBrowsers, { recursive: true });
assert.equal(findChromeBinary(emptyBrowsers), '', 'an empty cache finds no browser');
assert.equal(resolveChrome({}, emptyBrowsers), '', 'empty config means auto-detect');
assert.equal(resolveChrome({ chromeBinary: '  /opt/chrome  ' }, emptyBrowsers), '/opt/chrome', 'config wins, trimmed');

// A configured path that names a directory (the empty detection dir) is still
// "no browser found": it is refused before any spawn, as a named StudioError.
const dirBrowserHtml = path.join(home, 'dir-browser.html');
writeFileSync(dirBrowserHtml, '<!doctype html><title>Dir browser</title>', { mode: 0o600 });
const dirBrowserWork = store.addWork({ path: dirBrowserHtml, title: 'Dir browser', module: 'web' });
const dirBrowserError = await exportResponse(
  store,
  { url: `/api/studio/export?id=${dirBrowserWork.work.id}&format=png` },
  emptyBrowsers,
).then(
  () => null,
  (error) => error,
);
assert.ok(dirBrowserError instanceof StudioError, 'an empty browser directory is a named refusal');
assert.equal(dirBrowserError.code, 'no_browser');
assert.equal(dirBrowserError.status, 503);

// The exact argv for each format, as a pure function: the selftest never
// spawns a browser, so this is where the flags are actually pinned.
const commonFlags = [
  '--no-sandbox',
  '--disable-gpu',
  '--disable-dev-shm-usage',
  '--disable-crash-reporter',
  '--no-first-run',
  '--disable-extensions',
  '--virtual-time-budget=5000',
  '--run-all-compositor-stages-before-draw',
];
const argsFor = (format, file = '/tmp/example.html', output = `/tmp/example.${format}`) =>
  buildExportArgs({ chrome: '/opt/chrome', file, output, format });
assert.deepEqual(argsFor('png'), [
  '/opt/chrome',
  ...commonFlags,
  '--hide-scrollbars',
  '--window-size=1920,1080',
  '--force-device-scale-factor=1',
  '--screenshot=/tmp/example.png',
  'file:///tmp/example.html',
]);
assert.deepEqual(argsFor('pdf'), [
  '/opt/chrome',
  ...commonFlags,
  '--no-pdf-header-footer',
  '--print-to-pdf=/tmp/example.pdf',
  'file:///tmp/example.html',
]);
assert.ok(argsFor('png', path.join(home, 'a b.html')).at(-1).endsWith('a%20b.html'), 'the file URL escapes spaces');
assert.throws(() => argsFor('gif'), /not an export format/, 'an unknown format is named');
assert.throws(() => buildExportArgs({ chrome: '', file: '/tmp/x.html', output: '/tmp/x.png', format: 'png' }), /No browser found/);

// A download name cannot smuggle a quote, a newline or a path separator into
// the response header.
const downloadName = exportFilename({ title: 'Draft: "poster" / v2' }, 'png');
assert.match(downloadName, /^[A-Za-z0-9 ._-]+\.png$/, `download name is sanitized: ${downloadName}`);
assert.ok(!/["/\r\n]/.test(downloadName));
assert.equal(exportFilename({ title: '···' }, 'pdf'), 'studio-work.pdf', 'an unusable title falls back');

// Preview: the library row is the allowlist, and the bytes are served under a
// policy that cannot reach the Host page framing them.
const draftHtml = path.join(home, 'pages', 'draft.html');
mkdirSync(path.dirname(draftHtml), { recursive: true, mode: 0o700 });
writeFileSync(draftHtml, '<!doctype html><title>Draft</title><h1>Draft</h1>', { mode: 0o600 });
const draftRegistered = await homeTool.execute({ action: 'add', path: draftHtml, title: 'Draft poster', module: 'web', theme: 'Editorial' });
const draftId = /WORK-\d+/.exec(draftRegistered.message)[0];

const previewRoute = routes.find((route) => route.path === '/api/studio/preview');
const previewed = await previewRoute.fetch({ url: `/api/studio/preview?id=${draftId}`, signal: undefined });
assert.equal(previewed.status, 200);
assert.equal(previewed.headers.get('content-type'), 'text/html; charset=utf-8');
assert.equal(previewed.headers.get('content-security-policy'), 'sandbox allow-scripts');
assert.equal(previewed.headers.get('x-content-type-options'), 'nosniff');
assert.equal(previewed.headers.get('cache-control'), 'no-store');
assert.match(await previewed.text(), /<h1>Draft<\/h1>/, 'the preview is the registered artifact');

const unknownPreview = await previewRoute.fetch({ url: '/api/studio/preview?id=WORK-404', signal: undefined });
assert.equal(unknownPreview.status, 404);
assert.match((await unknownPreview.json()).error, /^no work WORK-404$/);
const noId = await previewRoute.fetch({ url: '/api/studio/preview', signal: undefined });
assert.equal(noId.status, 400);
assert.match((await noId.json()).error, /a work id is required/);

const loopHtml = await homeTool.execute({ action: 'add', path: path.join(home, 'motion', 'loop.mp4'), title: 'Loop', module: 'motion' });
const loopId = /WORK-\d+/.exec(loopHtml.message)[0];
const notHtml = await previewRoute.fetch({ url: `/api/studio/preview?id=${loopId}`, signal: undefined });
assert.equal(notHtml.status, 415);
assert.match((await notHtml.json()).error, /is not an HTML page/);

const goneHtml = await homeTool.execute({ action: 'add', path: path.join(home, 'pages', 'gone.html'), title: 'Gone', module: 'web' });
const goneId = /WORK-\d+/.exec(goneHtml.message)[0];
const missing = await previewRoute.fetch({ url: `/api/studio/preview?id=${goneId}`, signal: undefined });
assert.equal(missing.status, 404);
assert.match((await missing.json()).error, /is not there any more/);

try {
  const realHtml = path.join(home, 'real.html');
  writeFileSync(realHtml, '<!doctype html><title>Linked</title>', { mode: 0o600 });
  const linkedHtml = path.join(home, 'pages', 'linked.html');
  symlinkSync(realHtml, linkedHtml);
  const linkedWork = await homeTool.execute({ action: 'add', path: linkedHtml, title: 'Linked', module: 'web' });
  const linkedId = /WORK-\d+/.exec(linkedWork.message)[0];
  const linked = await previewRoute.fetch({ url: `/api/studio/preview?id=${linkedId}`, signal: undefined });
  assert.equal(linked.status, 415, 'a symlink is not the delivered file');
  assert.match((await linked.json()).error, /is not a regular file/);
} catch (error) {
  // Windows without developer mode cannot create a symlink; the check is
  // meaningless there, but any other failure is real.
  if (!['EPERM', 'EACCES', 'ENOSYS'].includes(error?.code)) throw error;
}

const bigHtml = path.join(home, 'pages', 'big.html');
writeFileSync(bigHtml, '', { mode: 0o600 });
truncateSync(bigHtml, MAX_PREVIEW_BYTES + 1);
const bigWork = await homeTool.execute({ action: 'add', path: bigHtml, title: 'Big', module: 'web' });
const bigId = /WORK-\d+/.exec(bigWork.message)[0];
const tooBig = await previewRoute.fetch({ url: `/api/studio/preview?id=${bigId}`, signal: undefined });
assert.equal(tooBig.status, 413, 'the preview size cap is enforced');
assert.match((await tooBig.json()).error, /previews stop at 8 MB/);

// Export: a bad format is named before anything else, and a missing browser is
// a sentence rather than a spawn. No request below can start a child process.
const exportRoute = routes.find((route) => route.path === '/api/studio/export');
const badFormat = await exportRoute.fetch({ url: `/api/studio/export?id=${draftId}&format=gif`, signal: undefined });
assert.equal(badFormat.status, 400);
assert.match((await badFormat.json()).error, /is not an export format; use png or pdf/);
const noFormat = await exportRoute.fetch({ url: `/api/studio/export?id=${draftId}`, signal: undefined });
assert.equal(noFormat.status, 400);
assert.match((await noFormat.json()).error, /no format/);

for (const format of ['png', 'pdf']) {
  const noBrowser = await exportRoute.fetch({ url: `/api/studio/export?id=${draftId}&format=${format}`, signal: undefined });
  assert.equal(noBrowser.status, 503, `${format} stops before spawning when no browser is configured`);
  assert.match((await noBrowser.json()).error, /^No browser found to render this work/);
}
const exportUnknown = await exportRoute.fetch({ url: '/api/studio/export?id=WORK-404&format=png', signal: undefined });
assert.equal(exportUnknown.status, 404, 'export resolves the work before rendering');

// A refused export validates before touching the disk: if the directory exists
// at all, it is empty and private, and no browser was ever started.
const exportDir = path.join(home, 'studio', 'exports');
if (existsSync(exportDir)) {
  assert.equal(statSync(exportDir).mode & 0o777, 0o700, 'the export directory is private');
  assert.deepEqual(readdirSync(exportDir), [], 'a refused export leaves no output behind');
}
pass('P2 routes: preview bytes + headers, allowlist refusals, export format/no-browser refusals, chrome argv');

// A file where the home directory belongs: openStore cannot create the library,
// and apply must log and leave the plugin unregistered instead of throwing.
const blockedHome = path.join(home, 'blocked-home');
writeFileSync(blockedHome, 'x');
process.env.DSH_HOME = blockedHome;
const refusedApply = await apply(
  { tools: { register: () => {} }, connection: { fetch: { register: async () => { throw new Error('must not register'); } } }, effect: () => {} },
  {},
);
process.env.DSH_HOME = home;
assert.equal(refusedApply, undefined, 'apply resolves quietly when the store cannot be opened');
pass('routes: library list, thumbnail bytes, traversal and symlinks refused, apply degrades quietly');

for (const dispose of disposers) if (typeof dispose === 'function') dispose();

/* ── the browser half ────────────────────────────────────────────────────── */

const { loadClient } = await import('../../test/client-harness.mjs');
const { api: clientApi, registration } = loadClient(fileURLToPath(new URL('./client.js', import.meta.url)));
const L = clientApi.__logic;
assert.equal(registration.id, '@local/dsh-studio');
assert.equal(L.recentWorks([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'e' }]).length, 4);
assert.equal(L.recentWorks(null).length, 0);
assert.equal(L.thumbUrl({ thumb: null }), null);
assert.match(L.thumbUrl({ thumb: 'cover.png' }), /api\/studio\/thumb\?name=cover\.png$/);
assert.equal(L.moduleName('deck'), 'Deck');
assert.equal(L.moduleName(''), '');
assert.equal(L.formatDay('not a date'), '');
assert.match(L.formatDay('2026-11-17T09:00:00Z'), /2026/);
assert.deepEqual(Object.keys(L.en).sort(), Object.keys(dictionary).sort(), 'the page dictionary and locale/en.json must carry the same keys');
// The dictionary is built in the harness's realm, so compare its values one by
// one rather than by prototype-sensitive deep equality.
for (const [key, value] of Object.entries(L.en)) assert.equal(dictionary[key], value, `locale/en.json ui.${key} must match the page dictionary`);

const slots = [];
const dictionaries = [];
const effects = [];
clientApi.apply({
  effect: (fn) => { effects.push(fn); },
  locale: {
    register: (namespace, entries) => { dictionaries.push([namespace, entries]); return () => {}; },
    bind: () => (key) => key,
  },
  slots: {
    inject: (_name, callback) => callback(),
    register: (spec, component) => { slots.push({ spec, component }); return () => {}; },
  },
});
assert.equal(slots.length, 2);
assert.equal(slots[0].spec.name, 'sidebar.panellist');
assert.equal(slots[0].spec.id, 'studio');
assert.equal(slots[1].spec.name, 'main');
assert.equal(slots[1].spec.key, 'studio');
assert.equal(slots[0].spec.label(), 'panel', 'the panel label goes through the dictionary');
assert.equal(typeof slots[1].spec.inject().t, 'function', 'the page receives its translator');
assert.equal(effects.length, 2, 'styles and dictionaries are effects');
const cleanups = effects.map((fn) => fn());
assert.ok(cleanups.every((cleanup) => typeof cleanup === 'function'), 'every registration returns its cleanup');
assert.deepEqual(dictionaries.map(([namespace]) => namespace), ['dsh-studio']);
assert.ok(dictionaries[0][1].en, 'the English dictionary is registered');

// A slot entry that throws blanks the panel, so the two components must at
// least build their element tree with the stubbed React.
const glyph = slots[0].component({ size: 18, active: false });
assert.equal(glyph.type, 'svg', 'the sidebar glyph is an icon');
const page = slots[1].component({ t: (key) => key });
assert.equal(page.type, 'div');
assert.equal(page.props.className, 'stu-page');
assert.equal(page.children.length, 2, 'the page shell holds its header and body');
pass('client: registrations, dictionary parity, effects with cleanup, shell renders');

/* ── Phase 2: drafts, preview overlay, export flow ────────────────────────── */

assert.ok(clientApi.inject.includes('uiWorkspace'), 'the client declares the Workspace service it drafts through');

// The service reaches the page through the slot's inject face; with no service
// the page still renders and the composer explains why drafting is off.
const pageProps = slots[1].spec.inject();
assert.equal(typeof pageProps.t, 'function');
assert.equal(pageProps.workspace, null, 'a page without the service degrades instead of throwing');

/** Depth-first walk of a stubbed element tree. */
function findElement(node, predicate) {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElement(child, predicate);
      if (found) return found;
    }
    return null;
  }
  if (predicate(node)) return node;
  for (const child of node.children ?? []) {
    const found = findElement(child, predicate);
    if (found) return found;
  }
  return null;
}

/** Every element matching `predicate`, depth first. */
function findElements(node, predicate, found = []) {
  if (!node || typeof node !== 'object') return found;
  if (Array.isArray(node)) {
    for (const child of node) findElements(child, predicate, found);
    return found;
  }
  if (predicate(node)) found.push(node);
  for (const child of node.children ?? []) findElements(child, predicate, found);
  return found;
}

/* The prompt builders are read by a person before they send. They name the
   skill and the process in plain language, never a tool id or a module token,
   give a worked example instead of an angle-bracket placeholder, and end with
   one editable-draft hint. */
const free = L.freeBrief('a poster for the harvest fair');
assert.match(free, /studio skill/i, 'the prompt names the skill');
assert.match(free, /harvest fair/, 'the prompt carries the user’s brief');
assert.match(free, /\n\nThe design task is: a poster for the harvest fair\.\n\n/, 'the brief is its own punctuated paragraph, never a run-on');
assert.match(free, /three directions/i, 'the gate happens in chat');
assert.match(free, /save it to my works/i, 'the result is saved without naming a tool id');
assert.ok(!/studio_library|\bmodule\b|[<>]/.test(free), 'no tool ids, module tokens or angle-bracket placeholders');
assert.match(free.trim().split('\n').at(-1), /^This is a starting point — edit it before sending\.$/, 'ends with the edit hint');
assert.match(L.freeBrief('stop here!'), /design task is: stop here!\n/, 'existing punctuation is not doubled');
assert.equal(L.freeBrief('   '), '', 'an empty brief builds nothing');

/* The sentence composer's brief: leaving the choice alone is today's free
   brief byte for byte, a named kind says the noun up front, and an empty topic
   builds nothing for either. */
assert.equal(
  L.briefFrom('auto', 'a poster for the harvest fair'),
  L.freeBrief('a poster for the harvest fair'),
  'auto is the free brief, unchanged',
);
assert.equal(L.briefFrom('', 'a poster for the harvest fair'), L.freeBrief('a poster for the harvest fair'));
assert.equal(
  L.briefFrom('wobble', 'a poster for the harvest fair'),
  L.freeBrief('a poster for the harvest fair'),
  'an unknown kind is not a choice a person can make, so the studio chooses',
);
assert.equal(L.briefFrom('auto', '   '), '', 'an empty topic builds nothing');
assert.equal(L.briefFrom('deck', '   '), '', 'an empty topic builds nothing for a named kind either');
const deckFrom = L.briefFrom('deck', 'the team offsite');
assert.match(
  deckFrom,
  /^Use the studio skill to make a deck\.\n\nThe design task is: the team offsite\.\n\n/,
  'a named kind uses the same task line as the free brief',
);
assert.match(deckFrom, /three directions/i, 'the gate still happens in chat');
assert.match(deckFrom, /save it to my works/i, 'the result is still saved');
assert.match(
  deckFrom,
  /\n\nFollow the studio process: [^\n]+\nWhen the design is ready, save it to my works\.\n/,
  'the process and the save line keep the free brief shape',
);
assert.ok(!/video in this conversation/i.test(deckFrom), 'the video note belongs to motion only');
assert.match(L.briefFrom('infographic', 'where our water goes'), /^Use the studio skill to make an infographic\./);
assert.match(L.briefFrom('motion', 'our spring sale'), /video in this conversation/i, 'motion says the piece arrives as a video');
assert.match(
  L.briefFrom('deck', 'the team offsite', 'Harvest Studio'),
  /Follow my saved brand kit \(Harvest Studio\)\./,
  'a saved kit adds its one line',
);
assert.match(L.briefFrom('deck', 'stop here!'), /The design task is: stop here!\n/, 'existing punctuation is not doubled');
assert.ok(!/studio_library|\bmodule\b|[<>]/.test(deckFrom), 'no internal vocabulary or angle-bracket placeholder');
assert.match(deckFrom.trim().split('\n').at(-1), /^This is a starting point — edit it before sending\.$/, 'ends with the edit hint');
/* Pasted paragraphs keep their boundaries; wrapped lines and other runs of
   whitespace still collapse inside their paragraph. */
const pastedDeck = L.briefFrom(
  'deck',
  'the team offsite\n\nAudience: the whole company.\nKeep it to six slides.\n\nTone: warm.',
);
assert.match(
  pastedDeck,
  /The design task is: the team offsite\.\n\nAudience: the whole company\. Keep it to six slides\.\n\nTone: warm\.\n\n/,
  'a blank line stays a paragraph; a wrapped line joins its paragraph',
);
assert.equal(
  L.briefFrom('auto', 'first paragraph\n\nsecond paragraph'),
  L.freeBrief('first paragraph\n\nsecond paragraph'),
  'the free brief keeps paragraphs too, and auto is still byte for byte',
);
assert.match(
  L.freeBrief('first line\nsecond line'),
  /The design task is: first line second line\.\n/,
  'a plain paste with one newline is one paragraph',
);
assert.match(
  L.freeBrief('no full stop\n\nsecond'),
  /The design task is: no full stop\.\n\nsecond\.\n/,
  'the last paragraph gets the full stop, not the paste',
);

for (const module of ['deck', 'web', 'motion', 'infographic']) {
  const prompt = L.quickStart(module);
  assert.match(prompt, /studio skill/i, `${module} names the skill`);
  const lines = prompt.trim().split('\n');
  assert.match(lines.at(-1), /^This is a starting point — edit it before sending\.$/, `${module} ends with the edit hint`);
  const topic = lines.find((line) => line.startsWith('Topic: '));
  assert.ok(topic, `${module} carries a worked topic example`);
  assert.ok(topic.length > 'Topic: '.length, `${module} topic has words to overwrite`);
  assert.ok(!/[<>]/.test(prompt), `${module} has no angle-bracket placeholder`);
  assert.ok(!/studio_library|\bmodule\b/i.test(prompt), `${module} has no internal vocabulary`);
  assert.ok(!new RegExp(`\\b${module}\\b module`, 'i').test(prompt), `${module} is never named as a token`);
}
assert.match(L.quickStart('motion'), /video in this conversation/i, 'motion says the piece arrives as a video');
assert.ok(!/video in this conversation/i.test(L.quickStart('deck')), 'the video note belongs to motion only');
assert.equal(L.quickStart('wobble'), '', 'an unknown module builds no prompt');

const likeWork = {
  id: 'WORK-7',
  path: '/home/person/decks/offsite.html',
  module: 'deck',
  theme: 'Editorial',
  title: 'Offsite deck',
};
const like = L.makeLike(likeWork);
assert.match(like, /studio skill/i);
assert.match(like, /Find the work titled 'Offsite deck' in my works library/, 'the reference is named by title');
assert.match(like, /theme: 'Editorial'/, 'the theme is named');
assert.ok(!like.includes(likeWork.path), 'no absolute path in the prompt');
assert.ok(!/studio_library|\bmodule\b|[<>]/.test(like), 'no tool ids, module tokens or angle-bracket placeholders');
assert.match(like, /as a deck/, 'the new work is described in plain words');
assert.match(like, /New content: a launch page for our autumn workshops/, 'the new-content line is a worked example');
assert.match(like.trim().split('\n').at(-1), /^This is a starting point — edit it before sending\.$/);
const unthemed = L.makeLike({ path: '/x.html', module: 'web' });
assert.match(unthemed, /theme: not recorded/, 'a work without a theme still builds');
assert.ok(!unthemed.includes('/x.html'), 'no path leaks for an unthemed work either');
assert.match(unthemed, /as a landing page/, 'web is described as a landing page');
assert.ok(!/a new web\b/.test(unthemed), 'never "a new web"');

/* The one call into the Workspace service, isolated so the assertion is about
   the contract rather than React state. */
const workspace = {
  calls: [],
  startSession(workspaceId, options) {
    this.calls.push({ workspaceId, options });
  },
};
assert.equal(L.startSessionFor(workspace, 'use the studio skill'), true);
// The call object is built in the harness's realm, so compare its fields one by
// one rather than by prototype-sensitive deep equality.
assert.equal(workspace.calls[0].workspaceId, undefined, 'no workspace: the current one is used');
assert.equal(workspace.calls[0].options.prompt, 'use the studio skill');
assert.equal(workspace.calls[0].options.whenDraftExists, 'replace');
assert.equal(L.startSessionFor(workspace, '   '), false, 'an empty prompt asks for nothing');
assert.equal(workspace.calls.length, 1);
assert.equal(L.startSessionFor(null, 'text'), false, 'a missing service is a refusal, not a throw');

assert.equal(L.draftBrief(workspace, 'a deck for the offsite'), true);
assert.equal(workspace.calls[1].options.prompt, L.freeBrief('a deck for the offsite'), 'Draft it sends the built prompt');
assert.equal(workspace.calls[1].options.whenDraftExists, 'replace');
assert.equal(L.draftBrief(workspace, '   '), false, 'an empty brief does nothing');
assert.equal(workspace.calls.length, 2);

// The outcome helper keeps the visible copy friendly and the exception text
// out of the sentence (it goes to the error row's title only).
const noService = L.draftFrom(null, 'text', (key) => key);
assert.equal(noService.ok, false);
assert.equal(noService.error, 'draftUnavailable');
assert.equal(noService.detail, undefined);
const boomService = { startSession() { throw new Error('boom'); } };
const failedDraft = L.draftFrom(boomService, 'text', (key) => key);
assert.equal(failedDraft.ok, false);
assert.equal(failedDraft.error, 'draftFailed');
assert.equal(failedDraft.detail, 'boom');
const svc = { calls: [], startSession(workspaceId, options) { this.calls.push({ workspaceId, options }); } };
assert.equal(L.draftFrom(svc, 'text', (key) => key).ok, true);

clientApi.apply({
  effect: () => {},
  get: (name) => (name === 'uiWorkspace' ? svc : undefined),
  locale: { register: () => () => {}, bind: () => (key) => key },
  slots: { inject: (_name, callback) => callback(), register: () => () => {} },
});
assert.equal(clientApi.__logic.workspaceService({ uiWorkspace: svc }), svc, 'the service is found on the context');
assert.equal(clientApi.__logic.workspaceService({}), null, 'no service means no drafting');

/* Export and preview requests are functions with an injected fetch, so the
   success and error paths are asserted without a browser. */
const detailWork = {
  id: 'WORK-3',
  title: 'Draft poster',
  path: '/home/person/pages/draft.html',
  module: 'web',
  theme: 'Editorial',
  createdAt: '2026-11-18T09:00:00Z',
  thumb: null,
};

const exportCalls = [];
const okExportFetch = async (url, init) => {
  exportCalls.push({ url, init });
  return {
    ok: true,
    headers: { get: (name) => (name === 'content-disposition' ? 'attachment; filename="Draft poster.png"' : null) },
    blob: async () => 'BLOB',
  };
};
const okExport = await L.downloadExport(okExportFetch, detailWork, 'png');
assert.equal(okExport.ok, true);
assert.equal(okExport.blob, 'BLOB');
assert.equal(okExport.filename, 'Draft poster.png', 'the download name comes from the response header');
assert.match(exportCalls[0].url, /api\/studio\/export\?id=WORK-3&format=png$/, 'the export URL is the fetch target');
assert.equal(exportCalls[0].init.cache, 'no-store');
assert.equal(exportCalls[0].init.credentials, 'same-origin');

const failingExportFetch = async () => ({
  ok: false,
  status: 503,
  json: async () => ({ ok: false, code: 'no_browser', error: 'No browser found to render this work' }),
});
const failedExport = await L.downloadExport(failingExportFetch, detailWork, 'png');
assert.equal(failedExport.ok, false);
assert.equal(failedExport.error, 'No browser found to render this work', 'the Host sentence is shown, not saved as a file');

const plainFailureFetch = async () => ({
  ok: false,
  status: 500,
  json: async () => {
    throw new Error('not json');
  },
});
assert.match((await L.downloadExport(plainFailureFetch, detailWork, 'png')).error, /HTTP 500/);
const offlineFetch = async () => {
  throw new Error('offline');
};
assert.match((await L.downloadExport(offlineFetch, detailWork, 'png')).error, /Could not reach the server/);
const noHeaderExport = await L.downloadExport(
  async () => ({ ok: true, headers: { get: () => null }, blob: async () => 'BLOB' }),
  detailWork,
  'pdf',
);
assert.equal(noHeaderExport.filename, 'studio-work.pdf', 'a missing header falls back to a safe name');

const previewCalls = [];
const okProbe = await L.probePreview(async (url, init) => {
  previewCalls.push({ url, init });
  return { ok: true };
}, detailWork);
assert.equal(okProbe.ok, true);
assert.match(previewCalls[0].url, /api\/studio\/preview\?id=WORK-3$/);
const missingProbe = await L.probePreview(
  async () => ({ ok: false, status: 404, json: async () => ({ error: 'no work WORK-3' }) }),
  detailWork,
);
assert.equal(missingProbe.ok, false);
assert.equal(missingProbe.error, 'no work WORK-3', 'the 404 sentence reaches the failed state');
const downProbe = await L.probePreview(async () => {
  throw new Error('down');
}, detailWork);
assert.equal(downProbe.ok, false);
assert.equal(downProbe.error, null);

/* HomeView is presentational: the page owns the brief, so a render can pin both
   the disabled state and the click contract without a React renderer. */
const homeFor = (brief, onDraft, onQuick = () => {}) =>
  L.HomeView({
    works: [],
    status: 'ready',
    error: null,
    brief,
    onBrief: () => {},
    onDraft,
    canDraft: true,
    onQuick,
    onRetry: () => {},
    onOpenWork: () => {},
    onSeeAll: () => {},
    t: (key) => key,
  });

const draftCalls = [];
const readyHome = homeFor('a deck for the offsite', () => draftCalls.push(L.freeBrief('a deck for the offsite')));
const area = findElement(readyHome, (element) => element.type === 'textarea');
assert.equal(area.props.readOnly, undefined, 'the composer is editable');
assert.equal(area.props.value, 'a deck for the offsite');
// The display line is the sentence; the field carries the worked example of
// the thing that follows "about". The old question keys retire.
assert.equal(area.props.placeholder, 'aboutPlaceholder', 'the field carries a worked example');
assert.equal(area.props['aria-label'], 'brief', 'the field keeps its own accessible name');
assert.ok(!Object.prototype.hasOwnProperty.call(dictionary, 'briefPlaceholder'), 'the old placeholder key is gone');
assert.ok(!Object.prototype.hasOwnProperty.call(dictionary, 'briefQuestion'), 'the question key retires');
assert.ok(!Object.prototype.hasOwnProperty.call(dictionary, 'briefExample'), 'the old example key retires with it');
assert.equal(typeof area.props.onChange, 'function', 'typing updates the page');
const primary = findElement(readyHome, (element) => element.type === 'button' && element.props.className === 'stu-primary');
assert.equal(primary.props.disabled, false, 'Draft it is enabled for a non-empty brief');
assert.equal(primary.props['aria-describedby'], 'stu-draft-note', 'Draft it is described by its note');
const draftNote = findElement(readyHome, (element) => element.props?.id === 'stu-draft-note');
assert.equal(draftNote.props.className, 'stu-note', 'the note is a normal-size line, not a caption');
assert.equal(draftNote.children[0], 'draftNote', 'the promise line is the verbatim draft note');
primary.props.onClick();
assert.equal(draftCalls.length, 1, 'Draft it calls the draft action');

const emptyHome = homeFor('   ', () => draftCalls.push('called'));
const emptyPrimary = findElement(emptyHome, (element) => element.type === 'button' && element.props.className === 'stu-primary');
assert.equal(emptyPrimary.props.disabled, true, 'Draft it is off for an empty brief');
const emptyNote = findElement(emptyHome, (element) => element.props?.id === 'stu-draft-note');
assert.equal(emptyNote.children[0], 'aboutHint', 'the empty desk explains the disabled action');
assert.notEqual(emptyNote.children[0], 'draftNote', 'the promise line waits until there are words');
const noServiceHome = L.HomeView({
  works: [],
  status: 'ready',
  error: null,
  brief: 'a deck for the offsite',
  onBrief: () => {},
  onDraft: () => {},
  canDraft: false,
  onQuick: () => {},
  onRetry: () => {},
  onOpenWork: () => {},
  onSeeAll: () => {},
  t: (key) => key,
});
const noServiceNote = findElement(noServiceHome, (element) => element.props?.id === 'stu-draft-note');
assert.equal(noServiceNote.children[0], 'draftUnavailable', 'a page without drafting says so, not the topic hint');
assert.equal(
  findElement(noServiceHome, (element) => element.type === 'button' && element.props.className === 'stu-primary').props.disabled,
  true,
);

/* Home is the studio's front room: the nine pinned sheets as a wall, the
   composer standing in it, the honesty note pinned beside the desk, and four
   specimen-backed quick starts that still open the prefilled conversation. */
const wallSection = findElement(readyHome, (element) => element.props?.className === 'stu-wall');
assert.ok(wallSection, 'Home opens on the wall');
const desk = findElement(readyHome, (element) => element.props?.className === 'stu-desk');
assert.ok(desk, 'the composer is the desk card standing in the wall');
assert.equal(desk.props.role, 'group', 'the desk is a named group, so region navigation reaches it');
assert.equal(desk.props['aria-label'], 'composerLabel', 'the group has a dictionary name');
assert.ok(findElement(desk, (element) => element.type === 'textarea'), 'the desk holds the brief field');
assert.equal(findElements(desk, (element) => element.type === 'h2').length, 0, 'no question heading is left on the desk');

/* The desk's display line is the sentence itself: "Create me [kind] about",
   with a real select inside it and the topic field underneath. */
const createLine = findElement(desk, (element) => element.props?.className === 'stu-create');
assert.ok(createLine, 'the desk opens with the sentence composer');
assert.equal(
  findElements(createLine, (element) => element.props?.className === 'stu-create-word')
    .map((word) => word.children[0])
    .join(','),
  'createMeLead,createMeMid',
  'the sentence reads "Create me … about"',
);
const kindSelect = findElement(desk, (element) => element.type === 'select');
assert.ok(kindSelect, 'the sentence carries a real select');
assert.equal(kindSelect.props['aria-label'], 'kindLabel', 'the select names itself for AT');
assert.equal(kindSelect.props.value, 'auto', 'the studio chooses by default');
const kindWord = findElement(desk, (element) => element.props?.className === 'stu-kindlabel');
assert.ok(kindWord, 'the chosen noun is drawn as text behind the control');
assert.equal(kindWord.children[0], 'optionAuto', 'the drawn noun is the default choice');
assert.equal(kindWord.props['aria-hidden'], 'true', 'the span is the drawing; the select is the control');
const kindChoices = findElements(kindSelect, (element) => element.type === 'option');
assert.equal(kindChoices.length, 7, 'seven choices: the studio plus six kinds');
assert.equal(
  kindChoices.map((choice) => choice.props.value).join(','),
  'auto,poster,social,website,deck,motion,infographic',
  'the six kinds are the template ids, in plan order, after the studio choice',
);
assert.equal(
  kindChoices.map((choice) => choice.children[0]).join(','),
  'optionAuto,kindPoster,kindSocial,kindWebsite,kindDeck,kindMotion,kindInfographic',
  'every choice goes through the dictionary',
);
for (const choice of kindChoices) {
  assert.ok(Object.prototype.hasOwnProperty.call(dictionary, choice.children[0]), `ui.${choice.children[0]} exists`);
}
const kindCalls = [];
const chosenHome = L.HomeView({
  works: [],
  status: 'ready',
  error: null,
  brief: '',
  onBrief: () => {},
  kind: 'deck',
  onKind: (next) => kindCalls.push(next),
  onDraft: () => {},
  canDraft: true,
  onQuick: () => {},
  onRetry: () => {},
  onOpenWork: () => {},
  onSeeAll: () => {},
  t: (key) => key,
});
const chosenSelect = findElement(chosenHome, (element) => element.type === 'select');
assert.equal(chosenSelect.props.value, 'deck', 'the chosen kind is what the select shows');
assert.equal(
  findElement(chosenHome, (element) => element.props?.className === 'stu-kindlabel').children[0],
  'kindDeck',
  'the drawn noun follows the choice',
);
chosenSelect.props.onChange({ target: { value: 'infographic' } });
assert.deepEqual(kindCalls, ['infographic'], 'choosing a kind updates the page');
assert.equal(
  findElements(readyHome, (element) => element.type === 'label').length,
  0,
  'the sentence is the visible label; the field carries its own accessible name',
);

const sheets = findElements(wallSection, (element) => element.type === L.WallSheet);
assert.equal(sheets.length, 9, 'the wall hangs nine sheets');
assert.deepEqual(
  [...L.wallSheets].map((sheet) => sheet.place),
  ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9'],
  'the wall reads in composition order',
);
assert.equal(new Set(L.wallSheets.map((sheet) => sheet.specimen)).size, 9, 'each place is a different sheet');
for (const sheet of L.wallSheets) {
  assert.ok(SPECIMEN_FILES.includes(sheet.specimen), `${sheet.place} asks for a pinned sheet`);
  const rendered = L.WallSheet({ sheet, t: (key) => key });
  const figure = findElement(rendered, (element) => element.type === 'figure');
  assert.match(figure.props.className, /^stu-sheet stu-w\d$/, `${sheet.place} carries its place`);
  const image = findElement(rendered, (element) => element.type === L.Specimen);
  assert.equal(image.props.loading, 'eager', `${sheet.place} is above the fold and loads eagerly`);
  assert.equal(image.props.name, sheet.specimen);
  /* Every sheet renders its tag; the five whose label the fixed wide collage
     cannot hold carry a class the wide query hides. */
  const tag = findElement(rendered, (element) => String(element.props?.className ?? '').startsWith('stu-sample'));
  assert.equal(tag.children[0], 'sampleTag', `${sheet.place} renders the Sample tag`);
  assert.equal(tag.props['aria-hidden'], 'true', `${sheet.place}'s tag is not read out as a bare word`);
  assert.equal(
    tag.props.className,
    sheet.tag ? 'stu-sample' : 'stu-sample stu-sample-back',
    `${sheet.place}'s tag is ${sheet.tag ? 'kept' : 'hidden'} in the wide collage`,
  );
}
assert.equal(
  [...L.wallSheets].filter((sheet) => sheet.tag).map((sheet) => sheet.place).join(','),
  'w1,w3,w5,w8',
  'the four front sheets are the ones the wide collage labels',
);
const wideQuery = /@media \(min-width: 1181px\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
assert.match(
  wideQuery,
  /\.stu-sample-back \{ display: none; \}/,
  'only the fixed wide collage hides the back sheets\' tags',
);
assert.equal(
  (css.match(/\.stu-sample-back \{ display: none; \}/g) ?? []).length,
  1,
  'the back-tag rule exists once, inside the wide query',
);

/* The rest of Home's interaction and type floor, pinned as CSS text: a card
   says it is clickable, the desk's action stays legible while disabled, the
   field can grow, the phone-width tail is five sheets, and no hint is set in
   the below-AA tertiary ink. */
assert.match(css, /\.stu-qcard:hover \.stu-qtitle, \.stu-qcard:focus-visible \.stu-qtitle \{ text-decoration: underline; \}/, 'a quick-start card underlines its title on hover and keyboard focus');
assert.match(css, /\.stu-desk \.stu-primary:disabled \{ opacity: \.7; \}/, "the desk's disabled action stays legible");
assert.match(css, /\.stu-primary:disabled \{ opacity: \.5; cursor: default; \}/, 'the page-wide disabled treatment is unchanged');
assert.match(css, /\.stu-brief \{[^}]*min-height: 92px;[^}]*resize: vertical;/, 'the brief field still grows with its text');
assert.ok(!/\.stu-brief \{[^}]*resize: none;/.test(css), 'the brief field is not locked');
assert.match(css, /@media \(max-width: 760px\) \{[\s\S]*?\.stu-sheets > \.stu-sheet:nth-child\(n\+6\) \{ display: none; \}/, 'a phone-width panel shows the five front sheets');
assert.match(css, /\.stu-kindselect \{[^}]*position: absolute; inset: 0; width: 100%; height: 100%;/, 'the select lies over the drawn noun');
assert.match(css, /\.stu-kindselect \{[^}]*opacity: 0;/, 'the select is transparent; the drawn noun is what a person sees');
assert.match(css, /\.stu-kind:focus-within \.stu-kindlabel \{\s*outline: 2px solid var\(--dsw-alias-brand-primary, #3b6ef6\); outline-offset: 2px;/, 'the focus ring lands on the visible words');
assert.match(css, /\.stu-kind::after \{[^}]*right: 0\.6em;/, 'the caret sits on the underline tail, not past the box');
assert.ok(!/field-sizing/.test(css), 'no engine-dependent sizing is needed for the inline width');
assert.match(css, /\.stu-hint \{ margin: 0; font-size: 12\.5px; line-height: 1\.5; color: var\(--dsw-alias-label-secondary, #6b7280\); \}/, 'hints clear the type floor in readable ink');
assert.ok(!/\.stu-hint \{[^}]*label-tertiary/.test(css), 'no hint sits in the below-AA tertiary ink');
const sheetImage = L.Specimen({ name: L.wallSheets[0].specimen, t: (key) => key, loading: 'eager' });
assert.equal(sheetImage.props.loading, 'eager');
assert.equal(L.Specimen({ name: L.wallSheets[0].specimen, t: (key) => key }).props.loading, 'lazy', 'below-fold sheets wait');
assert.equal(L.Specimen({ name: '', t: (key) => key }).props['aria-label'], 'specimenFallback', 'a missing sheet still degrades');
assert.ok(!/fetch\(specimenUrl/.test(client), 'the wall loads its sheets through img src, not a fetch effect');

const wallNote = findElement(wallSection, (element) => element.props?.className === 'stu-wallnote');
assert.ok(wallNote, 'the honesty note is pinned on the wall');
assert.equal(wallNote.type, 'aside');
assert.equal(findElement(wallNote, (element) => element.type === 'b').children[0], 'wallNoteTitle');
assert.equal(findElement(wallNote, (element) => element.type === 'span').children[0], 'wallNoteBody');

const quickModules = [];
const chipHome = homeFor('x', () => {}, (module) => quickModules.push(module));
const chips = findElements(chipHome, (element) => element.type === L.QuickCard);
assert.equal(chips.length, 4, 'the four quick starts are specimen-backed cards');
const chipButtons = chips.map((element) =>
  L.QuickCard({ item: element.props.item, canDraft: element.props.canDraft, onQuick: element.props.onQuick, t: (key) => key }),
);
assert.ok(chipButtons.every((button) => button.type === 'button' && button.props.className === 'stu-qcard'), 'each card is a button');
assert.ok(chipButtons.every((button) => button.props.disabled === false), 'the chips are enabled when the service exists');
chipButtons[0].props.onClick();
assert.deepEqual(quickModules, ['deck'], 'a chip drafts its own module');
assert.deepEqual(
  [...L.quickStarts].map((item) => item.module),
  ['deck', 'web', 'motion', 'infographic'],
  'the four quick starts keep their order',
);
assert.deepEqual(
  [...L.quickStarts].map((item) => item.specimen),
  [L.specimens.deck, L.specimens.website, L.specimens.motion, L.specimens.infographic],
  'each quick start shows its kind of work',
);
for (const item of L.quickStarts) {
  assert.ok(SPECIMEN_FILES.includes(item.specimen), `${item.key} asks for a pinned sheet`);
  assert.ok(dictionary[item.body], `${item.key} has a one-line description`);
  const card = L.QuickCard({ item, canDraft: true, onQuick: () => {}, t: (key) => key });
  const shot = findElement(card, (element) => element.props?.className === 'stu-qshot');
  const image = findElement(shot, (element) => element.type === L.Specimen);
  assert.equal(image.props.loading, 'lazy', `${item.key} sits below the fold and waits`);
  const shotTag = findElement(shot, (element) => element.props?.className === 'stu-sample');
  assert.equal(shotTag.children[0], 'sampleTag');
  assert.equal(shotTag.props['aria-hidden'], 'true', `${item.key}'s tag is not read out as a bare word`);
  assert.equal(findElement(card, (element) => element.props?.className === 'stu-qtitle').children[0], item.key);
  assert.equal(findElement(card, (element) => element.props?.className === 'stu-qtext').children[0], item.body);
}
const offHome = L.QuickCard({ item: L.quickStarts[0], canDraft: false, onQuick: () => {}, t: (key) => key });
assert.equal(offHome.props.disabled, true, 'a quick start is off without the Workspace service');
assert.equal(offHome.props.title, 'draftUnavailable', 'and it says why');

/* Recent works is the honest rail: the same data the works list reads, as
   framed tiles when there are any, and a place waiting to be filled when
   there are none. */
const emptyRail = findElement(readyHome, (element) => element.props?.className === 'stu-rail');
assert.ok(emptyRail, 'the empty library gets a rail');
assert.equal(findElement(emptyRail, (element) => element.type === 'b').children[0], 'emptyRecent');
assert.equal(findElement(emptyRail, (element) => element.type === 'span').children[0], 'askInChat');
assert.ok(findElement(emptyRail, (element) => element.type === 'i'), 'the rail shows the waiting sheets');
const shelf = L.HomeView({
  works: [{ id: 'WORK-9', title: 'Harvest poster', module: 'poster', theme: 'Warm', path: '/w/poster.html', thumb: null, createdAt: '2026-11-18T09:00:00Z' }],
  status: 'ready',
  error: null,
  brief: '',
  onBrief: () => {},
  onDraft: () => {},
  canDraft: true,
  onQuick: () => {},
  onRetry: () => {},
  onOpenWork: () => {},
  onSeeAll: () => {},
  t: (key) => key,
});
const fullRail = findElement(shelf, (element) => String(element.props?.className ?? '').includes('stu-rail-full'));
assert.ok(fullRail, 'with works the rail becomes the framed shelf');
assert.equal(findElements(fullRail, (element) => element.type === L.WorkTile).length, 1, 'the delivered work hangs in the rail');
assert.equal(findElements(shelf, (element) => element.type === 'button' && element.children.includes('seeAll')).length, 1, 'and See all works appears');
const loadingRail = L.HomeView({
  works: [],
  status: 'loading',
  error: null,
  brief: '',
  onBrief: () => {},
  onDraft: () => {},
  canDraft: true,
  onQuick: () => {},
  onRetry: () => {},
  onOpenWork: () => {},
  onSeeAll: () => {},
  t: (key) => key,
});
const loadingLine = findElement(loadingRail, (element) => element.props?.role === 'status');
assert.equal(loadingLine.props['aria-busy'], true, 'the rail waits with a status');
assert.equal(loadingLine.children[0], 'loading');
const errorRail = L.HomeView({
  works: [],
  status: 'error',
  error: 'boom',
  brief: '',
  onBrief: () => {},
  onDraft: () => {},
  canDraft: true,
  onQuick: () => {},
  onRetry: () => {},
  onOpenWork: () => {},
  onSeeAll: () => {},
  t: (key) => key,
});
const errorRow = findElement(errorRail, (element) => element.type === L.ErrorRow);
assert.equal(errorRow.props.message, 'loadFailed', 'a failed read is the alert row, not an empty rail');
assert.equal(findElement(errorRail, (element) => element.props?.className === 'stu-rail'), null);

/* The detail panel: primary preview, no dead buttons for a video, the same
   make-like treatment as the chips, and errors kept with the actions. */
let previewOpens = 0;
const likeCallsBefore = workspace.calls.length;
const detail = L.WorkDetail({
  work: detailWork,
  onClose: () => {},
  onPreview: () => { previewOpens += 1; },
  workspace,
  canDraft: true,
  t: (key) => key,
});
assert.match(L.previewUrl(detailWork), /api\/studio\/preview\?id=WORK-3$/);
assert.match(L.exportUrl(detailWork, 'png'), /api\/studio\/export\?id=WORK-3&format=png$/);
assert.match(L.exportUrl(detailWork, 'pdf'), /api\/studio\/export\?id=WORK-3&format=pdf$/);
assert.equal(L.exportUrl(detailWork, 'exe'), L.exportUrl(detailWork, 'png'), 'an unknown format falls back to png');
assert.equal(L.isHtmlPath(detailWork.path), true);
assert.equal(L.isHtmlPath('/home/person/motion/loop.mp4'), false);

const previewButton = findElement(detail, (element) => element.type === 'button' && element.children.includes('preview'));
assert.match(previewButton.props.className, /\bstu-primary\b/, 'Preview is the primary action');
previewButton.props.onClick();
assert.equal(previewOpens, 1, 'Preview opens the in-page overlay');

const likeButton = findElement(detail, (element) => element.type === 'button' && element.children.includes('makeLike'));
assert.equal(likeButton.props.disabled, false, 'Make one like this is enabled with the service');
likeButton.props.onClick();
assert.equal(workspace.calls.length, likeCallsBefore + 1, 'Make one like this asks for a conversation');
assert.equal(workspace.calls.at(-1).options.prompt, L.makeLike(detailWork), 'it sends the make-like prompt');
const detailNote = findElement(detail, (element) => element.props?.className === 'stu-note');
assert.equal(detailNote.children[0], 'draftNote', 'the same one-liner sits beside the actions');

const exportButtons = findElements(
  detail,
  (element) => element.type === 'button' && element.children.some((text) => text === 'exportPng' || text === 'exportPdf'),
);
assert.equal(exportButtons.length, 2, 'both formats are buttons, not raw download links');
assert.ok(exportButtons.every((button) => button.props.disabled === false));
assert.equal(findElements(detail, (element) => element.type === 'a' && element.props.href).length, 0, 'no plain download anchors');
assert.equal(findElements(detail, (element) => element.type === 'a' && element.props.hidden === true).length, 1, 'the save anchor stays inside the tree');

const videoDetail = L.WorkDetail({
  work: { ...detailWork, path: '/home/person/motion/loop.mp4' },
  onClose: () => {},
  onPreview: () => {},
  workspace,
  canDraft: true,
  t: (key) => key,
});
assert.equal(findElements(videoDetail, (element) => element.type === 'button' && element.children.includes('preview')).length, 0, 'a video hides Preview');
assert.equal(
  findElements(videoDetail, (element) => element.type === 'button' && element.children.some((text) => text === 'exportPng' || text === 'exportPdf')).length,
  0,
  'a video hides the exports',
);
assert.ok(findElements(videoDetail, (element) => element.children.some((text) => text === 'nonHtmlNote')).length > 0, 'the panel says where a video lives');
assert.equal(findElements(videoDetail, (element) => element.type === 'button' && element.children.includes('copyPath')).length, 1, 'Copy path stays');

const noSvcDetail = L.WorkDetail({
  work: detailWork,
  onClose: () => {},
  onPreview: () => {},
  workspace: null,
  canDraft: false,
  t: (key) => key,
});
const noSvcLike = findElement(noSvcDetail, (element) => element.type === 'button' && element.children.includes('makeLike'));
assert.equal(noSvcLike.props.disabled, true, 'Make one like this is disabled without the service');
assert.equal(noSvcLike.props.title, 'draftUnavailable', 'and explains why');

// Error ownership: the page no longer takes a make-like callback, and both
// action errors render through ErrorRow inside the detail panel.
assert.match(client, /actionError \? h\(ErrorRow/, 'make-like errors render inside the detail panel');
assert.match(client, /exportError \? h\(ErrorRow/, 'export errors render inside the detail panel');
assert.ok(!client.includes('onMakeLike'), 'the page does not own the make-like action');

/* The overlay: a dialog, a pre-checked body with three states, and a close
   button wired to the page. The iframe only appears once the route answered. */
const readyBody = L.PreviewBody({ work: detailWork, state: 'ready', failure: null, onFailed: () => {}, t: (key) => key });
assert.equal(readyBody.type, 'iframe', 'the ready state frames the work');
assert.equal(readyBody.props.sandbox, 'allow-scripts', 'a delivered page gets scripts and nothing else');
assert.match(readyBody.props.src, /api\/studio\/preview\?id=WORK-3$/);
assert.equal(readyBody.props.title, 'preview');
const checkingBody = L.PreviewBody({ work: detailWork, state: 'checking', failure: null, onFailed: () => {}, t: (key) => key });
assert.equal(checkingBody.props.role, 'status', 'the checking state is a status');
assert.equal(checkingBody.props['aria-busy'], true);
const failedBody = L.PreviewBody({ work: detailWork, state: 'failed', failure: 'no work WORK-3', onFailed: () => {}, t: (key) => key });
assert.equal(failedBody.props.role, 'alert', 'the failed state is an alert');
assert.equal(failedBody.props.title, 'no work WORK-3', 'the Host sentence is the detail');

let closed = 0;
const overlay = L.PreviewOverlay({ work: detailWork, onClose: () => { closed += 1; }, t: (key) => key });
const dialog = findElement(overlay, (element) => element.props?.role === 'dialog');
assert.ok(dialog, 'the overlay is a dialog');
assert.equal(dialog.props['aria-modal'], 'true');
assert.equal(dialog.props.tabIndex, -1, 'the dialog takes focus');
const closeButton = findElement(overlay, (element) => element.type === 'button' && element.children.includes('close'));
closeButton.props.onClick();
assert.equal(closed, 1, 'Close dismisses the overlay');
pass('P2 client: plain prompts, Draft it + make-like contract, preview states, export fetch flow, motion detail, service degrade');

/* ── Phase 3: the brand kit ───────────────────────────────────────────────── */

/* Contrast maths: WCAG's published reference values, so a typo in the sRGB
   curve is caught here rather than by a person noticing unreadable text. */
assert.ok(Math.abs(hostContrast('#000000', '#ffffff') - 21) < 0.1, 'black on white is 21:1');
assert.ok(hostContrast('#777777', '#999999') < 2, 'mid grey on mid grey is under 2:1');
assert.ok(hostContrast('#333333', '#ffffff') >= 12, 'dark grey on white clears 12:1');
assert.ok(hostContrast('#333333', '#ffffff') >= AA_NORMAL, 'and passes AA');
assert.equal(AA_NORMAL, 4.5);
assert.equal(hostContrast('#333333', 'not a colour'), null, 'a non-colour has no ratio');
pass('P3 color: WCAG spot checks (21:1, sub-2:1, 12:1+, invalid input)');

/* The store mirrors the library's conventions exactly — 0700/0600, atomic
   writes, rejection by field name — and adds the gate that makes a saved kit
   readable. */
const brandStoreDir = path.join(home, 'brandstore');
const brandStore = openStore(brandStoreDir);
assert.equal(statSync(brandStoreDir).mode & 0o777, 0o700, 'the studio directory stays private');
assert.ok(!existsSync(brandStore.brandPath), 'opening the store writes no brand file');
assert.deepEqual(brandStore.getBrand(), { kit: null, report: [] }, 'no kits means a null kit and an empty report');

const logoFile = path.join(home, 'logo.png');
writeFileSync(logoFile, 'PNG', { mode: 0o600 });
const kitInput = {
  name: 'Harvest Studio',
  colors: [
    { role: 'primary', hex: '#3B6EF6' },
    { role: 'text', hex: '#1A1A1A' },
    { role: 'ground', hex: '#FFFFFF' },
  ],
  fonts: { heading: 'Fraunces', body: 'Inter' },
  tone: 'warm, plain-spoken',
  logo: logoFile,
};
const savedBrand = brandStore.saveBrand(kitInput);
assert.equal(savedBrand.kit.name, 'Harvest Studio');
assert.equal(savedBrand.kit.colors[1].hex, '#1a1a1a', 'hex is stored lowercase');
assert.equal(savedBrand.kit.logo, logoFile);
assert.equal(statSync(brandStore.brandPath).mode & 0o777, 0o600, 'the brand file is private');
const readBackBrand = brandStore.getBrand();
assert.deepEqual(readBackBrand.kit, savedBrand.kit, 'the kit round-trips through brand.json');
assert.equal(readBackBrand.report.length, 2, 'each non-ground colour gets one advisory row');
const textRow = readBackBrand.report.find((row) => row.role === 'text');
assert.equal(textRow.aa, true);
assert.ok(textRow.ratio >= 12, `text #1a1a1a on white is ${textRow.ratio}:1`);
const primaryRow = readBackBrand.report.find((row) => row.role === 'primary');
assert.equal(primaryRow.aa, false, 'primary is advisory, and the save was still allowed');
assert.equal(typeof primaryRow.groundHex, 'string');

/* The gate: every text/ground pair reaches AA, or the save is refused with one
   sentence naming the pair, both hex values and the measured ratio. */
const failingKit = {
  name: 'Low contrast',
  colors: [
    { role: 'text', hex: '#777777' },
    { role: 'ground', hex: '#999999' },
    { role: 'primary', hex: '#111111' },
  ],
  fonts: { heading: '', body: '' },
  tone: '',
  logo: '',
};
const gate = thrown(() => brandStore.saveBrand(failingKit));
assert.ok(gate instanceof StudioError, 'a failing pair is a named StudioError');
assert.equal(gate.code, 'contrast_failed');
assert.equal(gate.status, 400);
assert.match(gate.message, /^Text #777777 on ground #999999 measures 1\.6:1 — at least 4\.5:1 is needed for text\.$/);
assert.equal(gate.message.split('\n').length, 1, 'one sentence for one failing pair');
assert.equal(brandStore.getBrand().kit.name, 'Harvest Studio', 'a refused save leaves the saved kit alone');
assert.ok(!storeBody.includes('colorLabel(ground)'), 'the gate has no dead ground branch');
assert.match(storeBody, /on ground \$\{ground\.hex\}/, 'the gate names grounds directly');

const baseKit = () => ({
  name: 'Kit',
  colors: [
    { role: 'text', hex: '#111111' },
    { role: 'ground', hex: '#ffffff' },
  ],
  fonts: { heading: '', body: '' },
  tone: '',
  logo: '',
});
assert.equal(
  thrown(() => brandStore.saveBrand({ ...baseKit(), colors: [{ role: 'text', hex: '#12345' }, { role: 'ground', hex: '#ffffff' }] }))?.code,
  'invalid_hex',
);
assert.equal(
  thrown(() => brandStore.saveBrand({ ...baseKit(), colors: [{ role: 'brand', hex: '#111111' }, { role: 'ground', hex: '#ffffff' }] }))?.code,
  'invalid_role',
);
const unknownBrandField = thrown(() => brandStore.saveBrand({ ...baseKit(), palette: [] }));
assert.equal(unknownBrandField?.code, 'unknown_field');
assert.match(unknownBrandField.message, /has no field "palette"/, 'an unknown field is named');
assert.equal(
  thrown(() => brandStore.saveBrand({ ...baseKit(), colors: [{ role: 'text', hex: '#111111', label: 'x' }, { role: 'ground', hex: '#ffffff' }] }))?.code,
  'unknown_field',
);
assert.equal(
  thrown(() => brandStore.saveBrand({ ...baseKit(), colors: Array.from({ length: 9 }, () => ({ role: 'accent', hex: '#111111' })) }))?.code,
  'invalid_colors',
);
assert.equal(
  thrown(() => brandStore.saveBrand({ ...baseKit(), colors: [{ role: 'ground', hex: '#ffffff' }, { role: 'primary', hex: '#111111' }] }))?.code,
  'missing_role',
);
assert.equal(
  thrown(() => brandStore.saveBrand({ ...baseKit(), colors: [{ role: 'text', hex: '#111111' }, { role: 'primary', hex: '#111111' }] }))?.code,
  'missing_role',
);
assert.equal(thrown(() => brandStore.saveBrand({ ...baseKit(), name: '   ' }))?.code, 'missing_field');
assert.equal(thrown(() => brandStore.saveBrand({ ...baseKit(), name: 'x'.repeat(81) }))?.code, 'field_too_long');
assert.equal(thrown(() => brandStore.saveBrand({ ...baseKit(), tone: 'x'.repeat(401) }))?.code, 'field_too_long');

/* The logo is the one field that reaches outside the studio directory: it must
   be an existing regular file, and a symlink could point anywhere. */
assert.equal(
  thrown(() => brandStore.saveBrand({ ...baseKit(), logo: path.join(home, 'missing-logo.png') }))?.code,
  'invalid_logo',
);
const linkedLogo = path.join(home, 'linked-logo.png');
try {
  symlinkSync(logoFile, linkedLogo);
  const symlinkError = thrown(() => brandStore.saveBrand({ ...baseKit(), logo: linkedLogo }));
  assert.ok(symlinkError instanceof StudioError, 'a symlink logo is refused');
  assert.equal(symlinkError.code, 'invalid_logo');
} catch (error) {
  // Windows without developer mode cannot create a symlink; the check is
  // meaningless there, but any other failure is real.
  if (!['EPERM', 'EACCES', 'ENOSYS'].includes(error?.code)) throw error;
}

/* A file that cannot be read is reported and never overwritten. */
const corruptBrandDir = path.join(home, 'corruptbrand');
const corruptBrand = openStore(corruptBrandDir);
writeFileSync(corruptBrand.brandPath, '{not json', { mode: 0o600 });
assert.equal(thrown(() => corruptBrand.getBrand())?.code, 'store_corrupt');
assert.equal(thrown(() => corruptBrand.saveBrand(baseKit()))?.code, 'store_corrupt', 'a write refuses a brand file it cannot read');
writeFileSync(corruptBrand.brandPath, JSON.stringify({ ...baseKit(), extra: true }), { mode: 0o600 });
assert.equal(thrown(() => corruptBrand.getBrand())?.code, 'unknown_field');
assert.equal(readFileSync(corruptBrand.brandPath, 'utf8').includes('extra'), true, 'the unreadable file was not replaced');
pass('P3 store: round-trip, AA gate refusal, named validation, modes, corrupt-file refusal, logo symlink refused');

/* The tool: the model reads the kit at kickoff and saves it through the same
   gate, and every answer is a sentence it can act on. */
const [brandTool] = buildTools({ store: brandStore });
assert.match(
  (await brandTool.execute({ action: 'brand', op: 'get' })).message,
  /^Brand: Harvest Studio\nColors: primary #3b6ef6, text #1a1a1a, ground #ffffff\n/,
);
const noBrandTool = buildTools({ store: openStore(path.join(home, 'nobrand')) })[0];
assert.equal((await noBrandTool.execute({ action: 'brand', op: 'get' })).message, 'No brand kit saved yet.');
const savedBrandMessage = await brandTool.execute({ action: 'brand', op: 'save', kit: baseKit() });
assert.match(savedBrandMessage.message, /^Saved the brand kit "Kit": 2 colors; text on ground passes AA\.$/);
const refusedBrandMessage = await brandTool.execute({ action: 'brand', op: 'save', kit: failingKit });
assert.match(refusedBrandMessage.message, /^Not saved: Text #777777 on ground #999999 measures 1\.6:1/);
assert.match(refusedBrandMessage.message, /4\.5:1 is needed for text\.$/);
assert.match((await brandTool.execute({ action: 'brand', op: 'delete' })).message, /^Not saved: "delete" is not get or save\.$/);
assert.match((await brandTool.execute({ action: 'brand' })).message, /^Brand: Kit\n/);
pass('P3 tool: brand get absent/present, save and refusal in plain sentences');

/* The routes: one path, both verbs, the same error contract, and the list
   carrying just the name Home needs. */
const brandRoute = routes.find((route) => route.path === '/api/studio/brand');
assert.ok(brandRoute, 'the brand route is registered');
assert.ok(brandRoute.methods.includes('GET') && brandRoute.methods.includes('POST'), 'one route serves both verbs');
const freshBrandResponse = await brandRoute.fetch({ url: '/api/studio/brand' });
assert.equal(freshBrandResponse.status, 200);
const freshBrand = await freshBrandResponse.json();
assert.deepEqual(Object.keys(freshBrand).sort(), ['kit', 'ok', 'report']);
assert.equal(freshBrand.ok, true);
assert.equal(freshBrand.kit, null);
assert.deepEqual(freshBrand.report, []);

const routeKit = { ...baseKit(), name: 'Route Kit', colors: [{ role: 'text', hex: '#222222' }, { role: 'ground', hex: '#f5f5f5' }] };
const savedBrandResponse = await brandRoute.fetch({
  url: '/api/studio/brand',
  method: 'POST',
  json: async () => ({ kit: routeKit }),
});
assert.equal(savedBrandResponse.status, 200);
const savedBrandPayload = await savedBrandResponse.json();
assert.equal(savedBrandPayload.ok, true);
assert.equal(savedBrandPayload.kit.name, 'Route Kit');
assert.ok(Array.isArray(savedBrandPayload.report));
assert.equal(savedBrandPayload.report[0].role, 'text');
assert.equal(savedBrandPayload.report[0].aa, true);

const listedAfterBrand = await (await listRoute.fetch({ url: '/api/studio' })).json();
assert.equal(listedAfterBrand.brandName, 'Route Kit', 'the list carries the saved kit name for the Home chip');

const refusedBrandResponse = await brandRoute.fetch({
  url: '/api/studio/brand',
  method: 'POST',
  json: async () => ({ kit: failingKit }),
});
assert.equal(refusedBrandResponse.status, 400);
const refusedBrandPayload = await refusedBrandResponse.json();
assert.equal(refusedBrandPayload.ok, false);
assert.equal(refusedBrandPayload.code, 'contrast_failed');
assert.match(refusedBrandPayload.error, /measures 1\.6:1/);

const badBodyResponse = await brandRoute.fetch({
  url: '/api/studio/brand',
  method: 'POST',
  json: async () => {
    throw new Error('nope');
  },
});
assert.equal(badBodyResponse.status, 400);
assert.match((await badBodyResponse.json()).error, /request body is not JSON/);
assert.match(indexBody, /\/api\/studio\/brand/, 'index.js names the brand route');
pass('P3 routes: GET kit+report, POST validation and gate refusal, list brandName, bad body');

/* The skill's one new sentence: the model is told where the kit comes from and
   that it is safe because it passed its own gate. */
assert.match(skill, /works tool's brand action/);
assert.match(skill, /contrast gate/);
assert.ok(skill.split('\n').filter((line) => line.includes('works tool')).length === 1, 'one sentence, not a section');
pass('P3 skill: kickoff names the brand action and the gate');

/* The client mirrors the Host maths; the parity assertion is what keeps the two
   copies honest. */
for (const [first, second] of [
  ['#000000', '#ffffff'],
  ['#777777', '#999999'],
  ['#333333', '#ffffff'],
]) {
  assert.equal(L.contrastRatio(first, second), hostContrast(first, second), `client and host agree on ${first} vs ${second}`);
}
const clientPairs = L.contrastReport([
  { role: 'text', hex: '#777777' },
  { role: 'ground', hex: '#999999' },
  { role: 'primary', hex: '#3b6ef6' },
  { role: 'ground', hex: '#ffffff' },
]);
assert.equal(clientPairs.length, 4, 'two non-ground colours times two grounds');
const failingPair = clientPairs.find((pair) => pair.hex === '#777777' && pair.groundHex === '#999999');
assert.equal(failingPair.aa, false);
assert.equal(failingPair.ratio, 1.57);
const starter = L.starterKit();
assert.equal(starter.colors.length, 2);
assert.ok(starter.colors.some((color) => color.role === 'text') && starter.colors.some((color) => color.role === 'ground'));
assert.ok(L.contrastReport(starter.colors).every((pair) => pair.aa), 'the starter kit is readable by construction');

/* The Brand view: a controlled form with a swatch row per colour, live badges,
   add/remove, and the save action. */
const translate = (key) => L.en[key] ?? key;
const failingDraft = {
  name: 'Low',
  colors: [
    { role: 'text', hex: '#777777' },
    { role: 'ground', hex: '#999999' },
  ],
  fonts: { heading: 'Fraunces', body: 'Inter' },
  tone: 'warm',
  logo: '',
};
const brandDrafts = [];
let savedKit = null;
const brandView = L.BrandView({
  draft: failingDraft,
  onDraft: (next) => brandDrafts.push(next),
  onSave: (kit) => {
    savedKit = kit;
  },
  status: 'ready',
  error: null,
  errors: [],
  saving: false,
  saved: false,
  hasKit: true,
  onRetry: () => {},
  t: translate,
});
assert.equal(brandView.type, 'div');
const nameField = findElement(brandView, (element) => element.props?.id === 'stu-brand-name');
assert.equal(nameField.type, 'input');
assert.equal(nameField.props.value, 'Low');
assert.equal(nameField.props.className, 'stu-input');
const colorFields = findElements(brandView, (element) => element.type === 'input' && element.props?.type === 'color');
assert.equal(colorFields.length, 2, 'one colour input per swatch');
assert.deepEqual(colorFields.map((field) => field.props.value), ['#777777', '#999999']);
const hexInputs = findElements(
  brandView,
  (element) => element.type === 'input' && String(element.props?.className ?? '').includes('stu-swatchhex'),
);
assert.equal(hexInputs.length, 2, 'the hex is an editable field per swatch');
assert.deepEqual(hexInputs.map((field) => field.props.value), ['#777777', '#999999']);
assert.equal(hexInputs[0].props.maxLength, 7, 'the hex field accepts #rrggbb');
const roleSelects = findElements(brandView, (element) => element.type === 'select');
assert.deepEqual(roleSelects.map((select) => select.props.value), ['text', 'ground']);
assert.equal(roleSelects[0].children.length, 4, 'the four roles are offered');
assert.deepEqual(
  roleSelects[0].children.map((option) => option.children[0]),
  ['Primary', 'Accent', 'Text', 'Background'],
  'the ground token displays as Background',
);
const roleLabels = findElements(brandView, (element) => element.props?.className === 'stu-swatchlabel');
assert.equal(roleLabels.length, 2, 'each role select has a visible label');
assert.equal(roleLabels[0].children[0], 'Role');
assert.equal(roleLabels[0].props.htmlFor, 'stu-brand-role-0', 'the visible label points at its select');
assert.deepEqual(
  colorFields.map((field) => field.props['aria-label']),
  ['Text color', 'Background color'],
  'the colour picker is named by its role',
);
const badges = findElements(
  brandView,
  (element) => element.type === 'li' && String(element.props?.className ?? '').includes('stu-pair-'),
);
assert.equal(badges.length, 1, 'one text/background pair is badged');
assert.match(String(badges[0].children), /#777777 on background #999999: 1\.6:1/);
assert.match(String(badges[0].children), /not enough contrast — try a darker text or a lighter ground\./);
assert.ok(String(badges[0].props.className).includes('stu-pair-fail'));
assert.equal(badges[0].props.title, 'WCAG AA needs 4.5:1 for normal text.', 'AA stays available in the title');
const pairList = findElement(brandView, (element) => element.type === 'ul' && element.props?.className === 'stu-pairs');
assert.equal(pairList.props.role, 'status', 'the badge list is a live region');
assert.equal(pairList.props['aria-live'], 'polite');
const hints = findElements(brandView, (element) => element.props?.className === 'stu-hint');
assert.ok(hints.some((hint) => String(hint.children).includes('Text is your writing')), 'the roles are explained');
assert.ok(hints.some((hint) => String(hint.children).includes('Up to 8 colors')), 'the swatch cap is stated up front');

/* The hex field: typing lowercases at once, and leaving it expands shorthand. */
assert.equal(L.normaliseHex('#ABC'), '#aabbcc');
assert.equal(L.normaliseHex('#AABBCC'), '#aabbcc');
assert.equal(L.normaliseHex('AABBCC'), '#aabbcc', 'a missing # is supplied');
assert.equal(L.normaliseHex('#12345'), null);
assert.equal(L.normaliseHex(''), null);
hexInputs[0].props.onChange({ target: { value: '#ABCDEF' } });
assert.equal(brandDrafts.at(-1).colors[0].hex, '#abcdef', 'typed hex is lowercased immediately');
hexInputs[0].props.onBlur({ target: { value: '#ABC' } });
assert.equal(brandDrafts.at(-1).colors[0].hex, '#aabbcc', 'leaving the field expands the shorthand');
hexInputs[0].props.onBlur({ target: { value: '#12' } });
assert.equal(brandDrafts.at(-1).colors[0].hex, '#aabbcc', 'an unparseable value leaves the stored hex alone');

const addSwatch = findElement(brandView, (element) => element.type === 'button' && element.children.includes('Add a color'));
assert.equal(addSwatch.props.disabled, false, 'Add is available below the cap');
addSwatch.props.onClick();
assert.equal(brandDrafts.at(-1).colors.length, 3);
assert.equal(brandDrafts.at(-1).colors[2].role, 'primary', 'the first added colour becomes the primary');
const removeButtons = findElements(brandView, (element) => element.type === 'button' && element.children.includes('Remove'));
assert.equal(removeButtons.length, 2, 'one Remove per swatch');
removeButtons[1].props.onClick();
assert.deepEqual(brandDrafts.at(-1).colors.map((color) => color.role), ['text']);

const toneField = findElement(brandView, (element) => element.props?.id === 'stu-brand-tone');
assert.equal(toneField.type, 'textarea');
assert.equal(toneField.props.value, 'warm');
const logoField = findElement(brandView, (element) => element.props?.id === 'stu-brand-logo');
assert.equal(logoField.props.value, '');
const headingFontField = findElement(brandView, (element) => element.props?.id === 'stu-brand-font-heading');
const bodyFontField = findElement(brandView, (element) => element.props?.id === 'stu-brand-font-body');
assert.deepEqual([headingFontField.props.value, bodyFontField.props.value], ['Fraunces', 'Inter']);
const headingFontLabel = findElement(brandView, (element) => element.type === 'label' && element.props?.htmlFor === 'stu-brand-font-heading');
const bodyFontLabel = findElement(brandView, (element) => element.type === 'label' && element.props?.htmlFor === 'stu-brand-font-body');
assert.equal(headingFontLabel.children[0], 'Heading font', 'the font fields have visible labels');
assert.equal(bodyFontLabel.children[0], 'Body font');
assert.ok(hints.some((hint) => String(hint.children).includes('pinned font library')));
const logoLabel = findElement(brandView, (element) => element.type === 'label' && element.props?.htmlFor === 'stu-brand-logo');
assert.equal(logoLabel.children[0], 'Logo image (optional)');
assert.ok(hints.some((hint) => String(hint.children).includes('ask in chat')), 'the logo hint offers the chat route');

const saveKitButton = findElement(brandView, (element) => element.type === 'button' && element.children.includes('Save brand kit'));
assert.equal(saveKitButton.props.disabled, false, 'Save is available once the kit has a name');
assert.equal(saveKitButton.props['aria-busy'], false);
saveKitButton.props.onClick();
assert.equal(savedKit.name, 'Low', 'Save hands the page the current draft');

/* Save waits for a name: the starter kit has none, so the Host's
   "brand name is empty" refusal is never the first thing a person meets. */
const namelessView = L.BrandView({
  draft: L.starterKit(),
  onDraft: () => {},
  onSave: () => {},
  status: 'ready',
  error: null,
  errors: [],
  saving: false,
  saved: false,
  hasKit: false,
  onRetry: () => {},
  t: translate,
});
const namelessSave = findElement(namelessView, (element) => element.type === 'button' && element.children.includes('Save brand kit'));
assert.equal(namelessSave.props.disabled, true, 'Save stays off until the kit has a name');
const namelessName = findElement(namelessView, (element) => element.props?.id === 'stu-brand-name');
assert.equal(namelessName.props.required, true);
assert.equal(namelessName.props['aria-required'], 'true');
const whitespaceView = L.BrandView({
  draft: { ...L.starterKit(), name: '   ' },
  onDraft: () => {},
  onSave: () => {},
  status: 'ready',
  error: null,
  errors: [],
  saving: false,
  saved: false,
  hasKit: false,
  onRetry: () => {},
  t: translate,
});
assert.equal(
  findElement(whitespaceView, (element) => element.type === 'button' && element.children.includes('Save brand kit')).props.disabled,
  true,
  'whitespace is not a name',
);

const heading = findElement(brandView, (element) => element.type === 'h2' && element.props?.className === 'stu-brandtitle');
assert.ok(heading, 'the Brand view has a heading');
assert.equal(heading.children[0], 'Your brand kit');
assert.equal(heading.props.tabIndex, -1, 'the heading can take focus');
assert.equal(typeof heading.props.ref, 'object', 'the heading is the focus target');
assert.match(client, /heading\.current/, 'the heading is focused when the view is ready');

/* The cap: Add stops at eight, with the limit stated rather than discovered
   from a refused save. */
const fullDraft = {
  name: 'Full kit',
  colors: [
    { role: 'text', hex: '#1a1a1a' },
    { role: 'ground', hex: '#ffffff' },
    ...Array.from({ length: 6 }, () => ({ role: 'accent', hex: '#c9822b' })),
  ],
  fonts: { heading: '', body: '' },
  tone: '',
  logo: '',
};
const fullView = L.BrandView({
  draft: fullDraft,
  onDraft: () => {},
  onSave: () => {},
  status: 'ready',
  error: null,
  errors: [],
  saving: false,
  saved: false,
  hasKit: true,
  onRetry: () => {},
  t: translate,
});
const fullAdd = findElement(fullView, (element) => element.type === 'button' && element.children.includes('Add a color'));
assert.equal(fullAdd.props.disabled, true, 'Add stops at eight swatches');
assert.equal(fullAdd.props.title, 'Up to 8 colors.');

/* Primary/accent badges are advice, never a false failure: #3b6ef6 on white is
   under AA for text but is not gated, and must not paint red. */
const advisoryDraft = {
  name: 'Advisory',
  colors: [
    { role: 'text', hex: '#111111' },
    { role: 'ground', hex: '#ffffff' },
    { role: 'primary', hex: '#3b6ef6' },
  ],
  fonts: { heading: '', body: '' },
  tone: '',
  logo: '',
};
const advisoryView = L.BrandView({
  draft: advisoryDraft,
  onDraft: () => {},
  onSave: () => {},
  status: 'ready',
  error: null,
  errors: [],
  saving: false,
  saved: false,
  hasKit: true,
  onRetry: () => {},
  t: translate,
});
const advisoryBadges = findElements(
  advisoryView,
  (element) => element.type === 'li' && String(element.props?.className ?? '').includes('stu-pair-'),
);
const primaryBadge = advisoryBadges.find((element) => String(element.children).includes('Primary #3b6ef6'));
assert.ok(primaryBadge, 'the primary swatch gets a badge');
assert.ok(String(primaryBadge.props.className).includes('stu-pair-note'), 'primary is neutral, not red');
assert.ok(!String(primaryBadge.props.className).includes('stu-pair-fail'));
assert.match(String(primaryBadge.children), /fine for fills and large shapes/);
const passingTextBadge = advisoryBadges.find((element) => String(element.children).includes('Text #111111'));
assert.match(String(passingTextBadge.children), /easy to read/, 'the pass copy is plain');
assert.ok(String(passingTextBadge.props.className).includes('stu-pair-ok'));

/* The busy state is announced, not just a disabled button. */
const savingView = L.BrandView({
  draft: failingDraft,
  onDraft: () => {},
  onSave: () => {},
  status: 'ready',
  error: null,
  errors: [],
  saving: true,
  saved: false,
  hasKit: true,
  onRetry: () => {},
  t: translate,
});
const savingButton = findElement(savingView, (element) => element.type === 'button' && element.children.includes('Saving…'));
assert.equal(savingButton.props.disabled, true);
assert.equal(savingButton.props['aria-busy'], true);
assert.ok(
  findElements(savingView, (element) => element.props?.role === 'status').some((element) => String(element.children).includes('Saving…')),
  'the busy state is a live line as well',
);

const erroredBrand = L.BrandView({
  ...{
    draft: failingDraft,
    onDraft: () => {},
    onSave: () => {},
    status: 'ready',
    error: null,
    saving: false,
    saved: false,
    hasKit: true,
    onRetry: () => {},
    t: translate,
  },
  errors: ['Text #777777 on ground #999999 measures 1.6:1 — at least 4.5:1 is needed for text.'],
});
const alerts = findElements(erroredBrand, (element) => element.props?.role === 'alert');
assert.equal(alerts.length, 1, 'each refusal sentence gets its own alert line');
assert.match(String(alerts[0].children), /measures 1\.6:1/);
const savedBrandView = L.BrandView({
  draft: failingDraft,
  onDraft: () => {},
  onSave: () => {},
  status: 'ready',
  error: null,
  errors: [],
  saving: false,
  saved: true,
  hasKit: true,
  onRetry: () => {},
  t: translate,
});
assert.ok(
  findElements(savedBrandView, (element) => element.props?.role === 'status').some((element) =>
    String(element.children).includes('Brand kit saved'),
  ),
  'the saved confirmation is a status line',
);

/* The Home chip opens the Brand view and is absent without a kit. */
let chipClicks = 0;
const brandHome = L.HomeView({
  works: [],
  status: 'ready',
  error: null,
  brief: 'x',
  onBrief: () => {},
  onDraft: () => {},
  canDraft: true,
  onQuick: () => {},
  onRetry: () => {},
  onOpenWork: () => {},
  onSeeAll: () => {},
  brandName: 'Harvest Studio',
  onBrand: () => {
    chipClicks += 1;
  },
  t: translate,
});
const chip = findElement(brandHome, (element) => element.props?.className === 'stu-brandchip');
assert.ok(chip, 'Home shows the brand chip when a kit exists');
assert.equal(chip.type, 'button', 'the chip is a button, not an inert label');
assert.equal(chip.children[0], 'Brand: Harvest Studio');
assert.equal(chip.props.title, 'Every draft follows this kit');
chip.props.onClick();
assert.equal(chipClicks, 1, 'the chip opens the Brand view');
assert.equal(findElement(homeFor('x', () => {}), (element) => element.props?.className === 'stu-brandchip'), null, 'no chip without a kit');

/* The prompt line: present with a kit, absent — byte-identical — without one. */
const plainFree = L.freeBrief('a deck for the offsite');
assert.ok(!/brand kit|works tool/i.test(plainFree), 'no brand line without a kit');
assert.equal(L.freeBrief('a deck for the offsite', null), plainFree);
assert.equal(L.freeBrief('a deck for the offsite', '   '), plainFree);
const brandedFree = L.freeBrief('a deck for the offsite', 'Harvest Studio');
assert.match(brandedFree, /Follow my saved brand kit \(Harvest Studio\)\./);
assert.ok(!/works tool|read it/i.test(brandedFree), 'the line names no tool and no machinery');
assert.equal(brandedFree.split('\n').filter((line) => line.includes('brand kit')).length, 1, 'exactly one line');
assert.ok(!/studio_library|#[0-9a-f]{6}/i.test(brandedFree), 'no tool ids or hex values in the prompt');
assert.equal(
  brandedFree,
  plainFree.replace(
    '\n\nThis is a starting point',
    '\n\nFollow my saved brand kit (Harvest Studio).\n\nThis is a starting point',
  ),
  'the no-kit prompt is unchanged; a kit inserts one paragraph',
);
for (const module of ['deck', 'web', 'motion', 'infographic']) {
  const plain = L.quickStart(module);
  assert.ok(!/brand kit/i.test(plain), `${module} carries no brand line without a kit`);
  const branded = L.quickStart(module, 'Harvest Studio');
  assert.match(branded, /saved brand kit \(Harvest Studio\)/);
  assert.equal(branded.split('\n').filter((line) => line.includes('brand kit')).length, 1);
  assert.equal(
    branded,
    plain.replace('\n\nTopic: ', '\n\nFollow my saved brand kit (Harvest Studio).\n\nTopic: '),
    `${module} only gains the one paragraph`,
  );
}
const plainLikePrompt = L.makeLike(likeWork);
assert.ok(!/brand kit/i.test(plainLikePrompt));
const brandedLike = L.makeLike(likeWork, 'Harvest Studio');
assert.match(brandedLike, /saved brand kit \(Harvest Studio\)/);
assert.ok(!brandedLike.includes(likeWork.path), 'still no absolute path');
assert.equal(
  brandedLike,
  plainLikePrompt.replace(
    '\n\nNew content:',
    '\n\nFollow my saved brand kit (Harvest Studio).\n\nNew content:',
  ),
);

/* The kit's two request paths, with an injected fetch, so the success and
   refusal shapes are pinned without a server. */
const brandCalls = [];
const okBrandFetch = async (url, init) => {
  brandCalls.push({ url, init });
  return {
    ok: true,
    status: 200,
    json: async () => ({ ok: true, kit: { name: 'Harvest Studio' }, report: [{ role: 'text', aa: true }] }),
  };
};
const fetchedBrand = await L.fetchBrand(okBrandFetch);
assert.equal(fetchedBrand.ok, true);
assert.equal(fetchedBrand.kit.name, 'Harvest Studio');
assert.match(brandCalls[0].url, /api\/studio\/brand$/);
assert.equal(brandCalls[0].init.method, undefined, 'GET has no method override');
const postedBrand = await L.saveBrand(okBrandFetch, baseKit());
assert.equal(postedBrand.ok, true);
assert.equal(brandCalls[1].init.method, 'POST');
assert.equal(JSON.parse(brandCalls[1].init.body).kit.name, 'Kit', 'the draft travels as {kit}');
assert.equal(brandCalls[1].init.headers['content-type'], 'application/json');

const refusedBrandFetch = async () => ({
  ok: false,
  status: 400,
  json: async () => ({ ok: false, code: 'contrast_failed', error: 'Text #777777 on ground #999999 measures 1.6:1 — at least 4.5:1 is needed for text.' }),
});
const refusedSave = await L.saveBrand(refusedBrandFetch, failingKit);
assert.equal(refusedSave.ok, false);
assert.match(refusedSave.error, /measures 1\.6:1/, 'the Host sentence is what the form shows');
const offlineBrandFetch = async () => {
  throw new Error('offline');
};
assert.match((await L.fetchBrand(offlineBrandFetch)).error, /Could not reach the server/);

/* Locale: every new string exists in both dictionaries (the key/value parity
   above already holds the two in step), and the file stays English. */
for (const key of [
  'brand',
  'brandHeading',
  'brandName',
  'brandColors',
  'brandColorsHint',
  'brandColorPicker',
  'brandUpToColors',
  'brandContrast',
  'brandPair',
  'brandPairOk',
  'brandPairFail',
  'brandPairAdvisory',
  'brandPairAaTitle',
  'brandSave',
  'brandChip',
  'brandChipTitle',
  'rolePrimary',
  'roleAccent',
  'roleText',
  'roleGround',
]) {
  assert.ok(Object.prototype.hasOwnProperty.call(dictionary, key), `locale/en.json needs ui.${key}`);
}
assert.equal(dictionary.brandPairOk, 'easy to read', 'the pass copy is plain, not a standards code');
assert.match(dictionary.brandPairFail, /try a darker text or a lighter ground\.$/, 'the fail copy states the fix');
assert.equal(dictionary.roleGround, 'Background', 'the ground role is Background in the UI');
assert.ok(!cjk.test(read('locale', 'en.json')), 'locale/en.json is English');
assert.match(L.en.brandChip, /\{name\}/, 'the chip template carries its placeholder');
assert.equal(L.format(L.en.brandChip, { name: 'Harvest Studio' }), 'Brand: Harvest Studio');
assert.equal(L.format('{missing} stays', {}), '{missing} stays', 'an unknown placeholder is left alone');
pass('P3 client: contrast parity, Brand view form + live badge, Home chip, prompt line both ways, brand fetch/save, locale keys');

/* ── Phase 4: the template gallery and the multi-output workflows ─────────── */

/* The pins are the page's copy of the Host's allowlist. Equality is what keeps
   Try it from asking for an image the specimen route would refuse. */
assert.deepEqual(
  Object.values(L.specimens).sort(),
  [...SPECIMEN_FILES].sort(),
  'the client specimen map and the Host allowlist are the same sheets',
);
assert.deepEqual(
  [...L.templateCards].map((card) => card.id),
  ['poster', 'social', 'website', 'deck', 'motion', 'infographic'],
  'the six templates render in plan order',
);
assert.deepEqual(
  [...L.workflowCards].map((card) => card.id),
  ['threeOutputs', 'coverMatrix', 'deckArticle'],
  'the three workflows render in plan order',
);
for (const card of [...L.templateCards, ...L.workflowCards]) {
  const title = dictionary[card.title];
  const body = dictionary[card.body];
  assert.ok(title && body, `the ${card.id} card has a title and a one-line description`);
  assert.ok(!/\d+\s*:\s*\d+/.test(`${title} ${body}`), `the ${card.id} card copy has no aspect-ratio jargon`);
  assert.ok(
    !/\b(module|tool|studio_library|html|css|json|mp4)\b/i.test(`${title} ${body}`),
    `the ${card.id} card copy is plain nouns`,
  );
  assert.equal(card.specimen, L.specimens[card.id], `the ${card.id} card pins its own sheet`);
}

/* Each template prompt is read by a person before they send: the task in plain
   words, the studio process, the save line, a worked fill-in to overwrite, and
   the edit hint. No internal vocabulary, no angle-bracket placeholders. */
const EDIT_HINT_LINE = /^This is a starting point — edit it before sending\.$/;
const fillStarts = ['Topic:', 'Subject:', 'Explain:', 'Content:', 'Deck:', 'Key line:', 'Audience:', 'Length:'];
const startsWithFill = (prompt) => prompt.split('\n').some((line) => fillStarts.some((start) => line.startsWith(start)));
const templateFacts = {
  poster: { needles: [/one strong visual/, /Key line: /], fill: 'Topic: ' },
  social: { needles: [/feed card/, /share card/, /wide header/], fill: 'Topic: ' },
  website: { needles: [/one-page website/, /Audience: /], fill: 'Subject: ' },
  deck: { needles: [/a deck/, /Length: /, /slides/], fill: 'Topic: ' },
  motion: { needles: [/motion loop/, /video in this conversation/], fill: 'Topic: ' },
  infographic: { needles: [/infographic/, /Explain: /], fill: 'Explain: ' },
};
for (const [id, fact] of Object.entries(templateFacts)) {
  const prompt = L.templateBrief(id);
  assert.ok(prompt, `${id} builds a prompt`);
  assert.match(prompt, /^Use the studio skill to make /, `${id} names the task plainly`);
  assert.match(prompt, /three directions/i, `${id} keeps the studio process`);
  assert.ok(!/Topic: a poster/.test(prompt), `${id} fill-in does not repeat its noun`);
  assert.equal(
    prompt.split('\n').filter((line) => /save each piece to my works/i.test(line)).length,
    1,
    `${id} says each piece goes to my works, once`,
  );
  for (const needle of fact.needles) assert.match(prompt, needle, `${id} names the task's parts`);
  assert.ok(prompt.split('\n').some((line) => line.startsWith(fact.fill)), `${id} carries its worked fill-in line`);
  assert.ok(startsWithFill(prompt), `${id} has a fill-in line to overwrite`);
  assert.ok(!/studio_library|\bmodule\b|[<>]|\bhtml\b/i.test(prompt), `${id} has no internal vocabulary or placeholder`);
  assert.match(prompt.trim().split('\n').at(-1), EDIT_HINT_LINE, `${id} ends with the edit hint`);
  const plain = prompt;
  assert.ok(!/brand kit/i.test(plain), `${id} carries no brand line without a kit`);
  const branded = L.templateBrief(id, 'Harvest Studio');
  assert.match(branded, /saved brand kit \(Harvest Studio\)/, `${id} names the saved kit`);
  assert.equal(branded.split('\n').filter((line) => line.includes('brand kit')).length, 1, `${id} adds one brand line`);
  assert.equal(
    branded,
    plain.replace(
      /\n\n(Topic:|Subject:|Explain:)/,
      '\n\nFollow my saved brand kit (Harvest Studio).\n\n$1',
    ),
    `${id} only gains the one brand paragraph`,
  );
}
assert.match(L.templateBrief('poster'), /Topic: our harvest fair/, 'the poster example names the topic once');
assert.match(L.templateBrief('motion'), /video in this conversation/i, 'motion says the piece arrives as a video');
assert.ok(!/video in this conversation/i.test(L.templateBrief('poster')), 'the video note belongs to motion only');
assert.equal(L.templateBrief('wobble'), '', 'an unknown template builds nothing');
assert.equal(L.templateBrief('constructor'), '', 'a prototype name is not a template');

/* Workflows: one brief, several pieces, one theme stated plainly. The deck
   workflow asks which deck by title and never carries a path. */
const workflowFacts = {
  threeOutputs: { theme: /theme must be identical across the three pieces/, fill: 'Subject: ' },
  coverMatrix: { theme: /one theme and one set of key words/, fill: 'Content: ' },
  deckArticle: { theme: /works library/, fill: 'Deck: ' },
};
for (const [id, fact] of Object.entries(workflowFacts)) {
  const prompt = L.workflowBrief(id);
  assert.ok(prompt, `${id} builds a prompt`);
  assert.match(prompt, /^Use the studio skill to make /, `${id} names the task plainly`);
  assert.match(prompt, /three directions/i, `${id} keeps the studio process`);
  assert.match(prompt, /save each piece to my works/i, `${id} saves every piece`);
  assert.match(prompt, fact.theme, `${id} states its theme rule`);
  assert.ok(startsWithFill(prompt), `${id} has a fill-in line to overwrite`);
  assert.ok(!/studio_library|\bmodule\b|[<>]|\bhtml\b/i.test(prompt), `${id} has no internal vocabulary`);
  assert.match(prompt.trim().split('\n').at(-1), EDIT_HINT_LINE, `${id} ends with the edit hint`);
  const plain = prompt;
  assert.ok(!/brand kit/i.test(plain), `${id} carries no brand line without a kit`);
  const branded = L.workflowBrief(id, 'Harvest Studio');
  assert.equal(
    branded,
    plain.replace(
      /\n\n(Topic:|Subject:|Explain:|Content:|Deck:)/,
      '\n\nFollow my saved brand kit (Harvest Studio).\n\n$1',
    ),
    `${id} only gains the one brand paragraph`,
  );
}
assert.match(L.workflowBrief('threeOutputs'), /identical across the three pieces/, 'workflow 1: one theme');
assert.match(L.workflowBrief('coverMatrix'), /one theme and one set of key words/, 'workflow 2: one theme, one set of words');
const articlePrompt = L.workflowBrief('deckArticle');
assert.match(articlePrompt, /the title I name in my works library/i, 'the deck is found by title in the works library');
assert.match(articlePrompt, /If you can't find it, ask me which deck\./, 'an unedited send can ask which deck instead of dead-ending');
assert.ok(articlePrompt.indexOf("If you can't find it") < articlePrompt.indexOf('This is a starting point'), 'the fallback sits before the edit hint');
assert.ok(!/(?:\/home\/|\/Users\/|[A-Za-z]:\\|\.html\b)/.test(articlePrompt), 'no absolute path reaches a prompt');
assert.equal(L.workflowBrief('wobble'), '', 'an unknown workflow builds nothing');
assert.equal(dictionary.wfCoverMatrix, 'One message, three covers', 'the covers workflow is named without jargon');
assert.equal(dictionary.wfCoverMatrixBody, 'One set of key words re-cut to three shapes.', 'its body carries the difference');
assert.notEqual(dictionary.wfCoverMatrix, dictionary.tplSocial, 'the workflow and the social template are distinct');

/* The gallery view: nine cards, nine pinned images, and Try it wired to the
   card's own builder. Components are rendered directly, as the stub React only
   builds the tree one element at a time. */
const tryCalls = [];
const gallery = L.TemplatesView({
  canDraft: true,
  onTry: (id) => tryCalls.push(`template:${id}`),
  onWorkflow: (id) => tryCalls.push(`workflow:${id}`),
  t: (key) => dictionary[key] ?? key,
});
const galleryHints = findElements(gallery, (element) => element.props?.className === 'stu-hint').map(
  (element) => element.children[0],
);
assert.ok(galleryHints.includes(dictionary.draftNote), 'the gallery repeats the review-then-send note');
assert.ok(!galleryHints.includes(dictionary.draftUnavailable), 'a live service shows no disabled reason');
const gallerySections = findElements(gallery, (element) =>
  String(element.props?.className ?? '')
    .split(' ')
    .includes('stu-section'),
);
assert.equal(gallerySections.length, 2, 'templates and workflows are two sections');
assert.match(
  findElements(gallery, (element) => element.props?.className === 'stu-section stu-workflows')[0]?.props?.className,
  /stu-workflows/,
  'the workflows section is visually separated',
);
const cardElements = findElements(gallery, (element) => element.type === L.GalleryCard);
assert.equal(cardElements.length, 9, 'six template cards and three workflow cards');
assert.deepEqual(
  cardElements.map((element) => element.props.card.id),
  [...L.templateCards, ...L.workflowCards].map((card) => card.id),
  'the cards render in plan order',
);
for (const element of cardElements) {
  const { card, canDraft, onTry } = element.props;
  const rendered = L.GalleryCard({ card, canDraft, onTry, t: (key) => dictionary[key] ?? key });
  const shot = findElement(rendered, (node) => node.props?.className === 'stu-shot');
  assert.ok(shot, `${card.id} shows a specimen`);
  const image = L.Specimen({ name: card.specimen, t: (key) => dictionary[key] ?? key });
  assert.equal(image.type, 'img', `${card.id} renders an image`);
  const name = new URL(image.props.src).searchParams.get('name');
  assert.ok(SPECIMEN_FILES.includes(name), `${card.id} asks for a pinned sheet`);
  assert.equal(image.props.alt, '', `${card.id} treats the sheet as decorative`);
  const heading = findElement(rendered, (node) => node.type === 'h3');
  assert.equal(heading.children[0], dictionary[card.title], `${card.id} shows its title`);
  const article = findElement(rendered, (node) => node.type === 'article');
  assert.equal(article.props['aria-labelledby'], heading.props.id, `${card.id} card is labelled by its title`);
  assert.equal(heading.props.id, `stu-tpl-title-${card.id}`, `${card.id} title carries a stable id`);
  const body = findElement(rendered, (node) => node.type === 'p');
  assert.equal(body.children[0], dictionary[card.body], `${card.id} shows its one-line description`);
  const button = findElement(rendered, (node) => node.type === 'button');
  assert.equal(button.props.className, 'stu-btn stu-primary stu-try', `${card.id} has a primary Try it`);
  assert.equal(button.children[0], dictionary.tryIt);
  assert.equal(
    button.props['aria-label'],
    `${dictionary.tryIt}: ${dictionary[card.title]}`,
    `${card.id} Try it names its card`,
  );
  button.props.onClick();
}
assert.deepEqual(
  tryCalls,
  [...L.templateCards.map((card) => `template:${card.id}`), ...L.workflowCards.map((card) => `workflow:${card.id}`)],
  'each Try it asks through its own builder',
);
assert.equal(L.Specimen({ name: '', t: (key) => key }).props['aria-label'], 'specimenFallback', 'a missing sheet degrades to the placeholder');
const noServiceGallery = L.TemplatesView({ canDraft: false, onTry: () => {}, onWorkflow: () => {}, t: (key) => key });
const disabledCards = findElements(noServiceGallery, (element) => element.type === L.GalleryCard);
assert.equal(disabledCards.length, 9, 'the gallery still renders without the service');
assert.ok(disabledCards.every((element) => element.props.canDraft === false), 'Try it is off without the Workspace service');
const disabledHints = findElements(noServiceGallery, (element) => element.props?.className === 'stu-hint').map(
  (element) => element.children[0],
);
assert.ok(disabledHints.includes('draftUnavailable'), 'the gallery says why Try it is off');
const disabledCard = L.GalleryCard({
  card: L.templateCards[0],
  canDraft: false,
  onTry: () => {},
  t: (key) => dictionary[key] ?? key,
});
const disabledButton = findElement(disabledCard, (element) => element.type === 'button');
assert.equal(disabledButton.props.disabled, true, 'the disabled Try it is not a live control');
assert.equal(disabledButton.props.title, dictionary.draftUnavailable, 'and it says why');

/* Every key the gallery adds exists in both dictionaries. The parity check
   above already compares the whole dictionary; this names Phase 4's keys so a
   half-added card fails with the card's name in the sentence. */
const galleryKeys = [
  'seeTemplates',
  'templates',
  'templatesIntro',
  'workflows',
  'workflowsIntro',
  'tryIt',
  'specimenFallback',
  ...[...L.templateCards].flatMap((card) => [card.title, card.body]),
  ...[...L.workflowCards].flatMap((card) => [card.title, card.body]),
];
for (const key of galleryKeys) {
  assert.ok(Object.prototype.hasOwnProperty.call(dictionary, key), `locale/en.json needs ui.${key}`);
  assert.equal(L.en[key], dictionary[key], `ui.${key} matches the page dictionary`);
}
assert.ok(!cjk.test(galleryKeys.map((key) => dictionary[key]).join(' ')), 'the gallery copy is English');

let seeTemplates = 0;
const homeWithGallery = L.HomeView({
  works: [],
  status: 'ready',
  error: null,
  brief: '',
  onBrief: () => {},
  onDraft: () => {},
  canDraft: true,
  onQuick: () => {},
  onRetry: () => {},
  onOpenWork: () => {},
  onSeeAll: () => {},
  onSeeTemplates: () => {
    seeTemplates += 1;
  },
  brandName: null,
  onBrand: () => {},
  t: (key) => key,
});
const seeAllTemplates = findElement(homeWithGallery, (element) => element.type === 'button' && element.children.includes('seeTemplates'));
assert.ok(seeAllTemplates, 'Home has a See all templates affordance');
seeAllTemplates.props.onClick();
assert.equal(seeTemplates, 1, 'See all templates opens the gallery');
assert.equal(findElements(homeWithGallery, (element) => element.type === L.QuickCard).length, 4, 'the four quick-start cards stay');
const failedGallery = L.TemplatesView({
  canDraft: true,
  draftError: { error: 'draftFailed', detail: 'boom' },
  onTry: () => {},
  onWorkflow: () => {},
  t: (key) => key,
});
const galleryError = findElement(failedGallery, (element) => element.type === L.ErrorRow);
assert.ok(galleryError, 'a Try it failure renders under the gallery');
assert.equal(galleryError.props.message, 'draftFailed');
assert.equal(galleryError.props.detail, 'boom');
assert.ok(!/fetch\(specimenUrl/.test(client), 'the gallery loads images through img src, not a fetch effect');

/* Every string Home adds lives in both dictionaries. The parity check above
   compares the whole dictionary; this names Home's keys so a half-added line
   fails with the key in the sentence. The retired question keys must not
   linger in either half. */
for (const key of [
  'composerLabel',
  'createMeLead',
  'createMeMid',
  'kindLabel',
  'optionAuto',
  'kindPoster',
  'kindSocial',
  'kindWebsite',
  'kindDeck',
  'kindMotion',
  'kindInfographic',
  'aboutPlaceholder',
  'aboutHint',
  'quickIntro',
  'sampleTag',
  'wallNoteTitle',
  'wallNoteBody',
]) {
  assert.ok(Object.prototype.hasOwnProperty.call(dictionary, key), `locale/en.json needs ui.${key}`);
  assert.equal(L.en[key], dictionary[key], `ui.${key} matches the page dictionary`);
}
for (const retired of ['briefQuestion', 'briefExample', 'briefPlaceholder']) {
  assert.ok(!Object.prototype.hasOwnProperty.call(dictionary, retired), `ui.${retired} is retired`);
  assert.ok(!Object.prototype.hasOwnProperty.call(L.en, retired), `the page dictionary drops ${retired}`);
}
assert.ok(
  !cjk.test(
    [L.en.createMeLead, L.en.createMeMid, L.en.aboutPlaceholder, L.en.kindInfographic, L.en.wallNoteBody].join(' '),
  ),
  'Home copy is English',
);
assert.equal(dictionary.sampleTag, 'Sample', 'a sheet is labelled with a sentence-case word, not a code');
assert.equal(dictionary.brief, "Brief — what it's about", 'the field names the about as well as the brief');
assert.equal(dictionary.composerLabel, 'the composer', 'the desk group has a plain name');
assert.equal(dictionary.aboutHint, "Type what it's about — a few words is enough.", 'the empty desk says what to do');
assert.match(dictionary.aboutPlaceholder, /paste in\.$/, 'the example invites a paste');
assert.ok(!/file/i.test(dictionary.aboutPlaceholder), 'no attach affordance is promised');
assert.equal(dictionary.quickWeb, 'A one-page website', 'the quick start, the gallery and the dropdown share one noun');
const noun = (text) => String(text).replace(/^(a|an|the)\s+/i, '').toLowerCase();
assert.equal(noun(dictionary.quickWeb), noun(dictionary.tplWebsite), 'the chip and the gallery title are the same noun');
assert.equal(noun(dictionary.kindWebsite), noun(dictionary.tplWebsite), 'the sentence uses the same noun with its article');
pass('P4 client: specimen map parity, template + workflow prompts both brand shapes, gallery render, Home affordance, locale');

/* ── the page's effects: a living closure, not a dead one ─────────────────── */

/*
 * The shared harness stubs React, so it can render element trees but cannot run
 * effects or apply state updates. The brand load is an effect, and it had a bug
 * the stub could not see: the effect depended on the status it set itself, so
 * its own first update re-ran it, cleaned up the in-flight fetch, and discarded
 * an answer the route had already sent. This small runtime is enough to
 * reproduce that shape: state, dependency-checked effects with cleanups, and a
 * re-render after every update.
 */
function createHookRuntime() {
  const slots = [];
  let index = 0;
  let rendering = false;
  let dirty = false;
  let lastTree = null;
  const runtime = {
    component: null,
    props: null,
    fetchHandler: () => Promise.reject(new Error('fetch was not stubbed')),
    react: null,
    render: null,
    tree: () => lastTree,
  };

  const schedule = () => {
    if (rendering) {
      dirty = true;
      return;
    }
    runtime.render(runtime.component, runtime.props);
  };

  const sameDeps = (left, right) =>
    left.length === right.length && left.every((value, at) => Object.is(value, right[at]));

  const react = {
    Fragment: Symbol.for('react.fragment'),
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
    useState(initial) {
      const at = index++;
      slots[at] ??= { kind: 'state', value: typeof initial === 'function' ? initial() : initial };
      const slot = slots[at];
      return [
        slot.value,
        (next) => {
          const value = typeof next === 'function' ? next(slot.value) : next;
          if (Object.is(value, slot.value)) return;
          slot.value = value;
          schedule();
        },
      ];
    },
    useReducer(reducer, initial) {
      const at = index++;
      slots[at] ??= { kind: 'state', value: initial };
      const slot = slots[at];
      return [
        slot.value,
        (action) => {
          const value = reducer(slot.value, action);
          if (Object.is(value, slot.value)) return;
          slot.value = value;
          schedule();
        },
      ];
    },
    useEffect(fn, deps) {
      const at = index++;
      slots[at] ??= { kind: 'effect', started: false, deps: undefined, cleanup: undefined, next: undefined };
      slots[at].next = { fn, deps };
    },
    useLayoutEffect(fn, deps) {
      react.useEffect(fn, deps);
    },
    useMemo(factory) {
      return factory();
    },
    useCallback(fn) {
      return fn;
    },
    useRef(value) {
      const at = index++;
      slots[at] ??= { kind: 'ref', ref: { current: value } };
      return slots[at].ref;
    },
    useContext: () => ({}),
    memo: (component) => component,
    forwardRef: (component) => component,
    createContext: (value) => ({ Provider: null, Consumer: null, _value: value }),
    startTransition: (fn) => fn(),
  };
  runtime.react = react;

  runtime.render = (component, props) => {
    runtime.component = component;
    runtime.props = props;
    rendering = true;
    let guard = 0;
    try {
      do {
        dirty = false;
        index = 0;
        lastTree = component(props);
        const toRun = [];
        for (const slot of slots) {
          if (slot?.kind !== 'effect' || !slot.next) continue;
          const changed =
            slot.started !== true || slot.next.deps === undefined || !sameDeps(slot.deps, slot.next.deps);
          if (!changed) continue;
          slot.started = true;
          slot.deps = slot.next.deps;
          toRun.push({ slot, fn: slot.next.fn });
        }
        for (const slot of slots) if (slot?.kind === 'effect') slot.next = undefined;
        for (const { slot, fn } of toRun) {
          if (slot.cleanup) {
            const cleanup = slot.cleanup;
            slot.cleanup = undefined;
            cleanup();
          }
          const cleanup = fn();
          slot.cleanup = typeof cleanup === 'function' ? cleanup : undefined;
        }
      } while (dirty && ++guard < 100);
    } finally {
      rendering = false;
    }
    return lastTree;
  };

  return runtime;
}

/** Load client.js again, this time with the hook runtime as its React. */
function loadClientWithHooks(source, fetchHandler) {
  const runtime = createHookRuntime();
  runtime.fetchHandler = fetchHandler;
  const registrations = [];
  const noop = () => {};
  const sandbox = {
    window: {
      __ModuleLoader__: { load: (registration) => registrations.push(registration) },
      addEventListener: noop,
      removeEventListener: noop,
    },
    document: {
      baseURI: 'http://localhost/',
      visibilityState: 'visible',
      addEventListener: noop,
      removeEventListener: noop,
    },
    fetch: (...args) => runtime.fetchHandler(...args),
    URL,
    console,
    setTimeout,
    clearTimeout,
  };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: 'plugins/studio/client.js' });
  const registration = registrations[0];
  assert.ok(registration, 'the client bundle registers itself');
  const api = registration.factory((name) => {
    if (name === 'react') return runtime.react;
    throw new Error(`unexpected module ${name}`);
  });
  return { api, runtime };
}

/* The resolved-after-re-render case: switch to Brand, let the effect's own
   status update re-render the page, then answer the request. If the effect
   depended on that status, its cleanup would have killed the closure and this
   page would stay on "Reading the brand kit…" for ever. */
const brandResponse = { resolve: null };
const pendingBrand = new Promise((resolve) => {
  brandResponse.resolve = resolve;
});
const fetchedUrls = [];
const listPayload = {
  ok: true,
  status: 200,
  text: async () => JSON.stringify({ ok: true, works: [], brandName: 'Harvest Studio' }),
};
const { api: hookedClient, runtime: hookedRuntime } = loadClientWithHooks(client, (url) => {
  fetchedUrls.push(String(url));
  return String(url).includes('/api/studio/brand') ? pendingBrand : Promise.resolve(listPayload);
});
const hookedSlots = [];
hookedClient.apply({
  effect: () => {},
  locale: { register: () => () => {}, bind: () => (key) => key },
  slots: {
    inject: (_name, callback) => callback(),
    register: (spec, component) => {
      hookedSlots.push({ spec, component });
      return () => {};
    },
  },
});
assert.equal(hookedSlots.length, 2, 'the page registers its panel and main entries');
const hookedPage = hookedSlots[1].component;
const pageTree = hookedRuntime.render(hookedPage, { t: (key) => hookedClient.__logic.en[key] ?? key, workspace: null });
const brandTab = findElement(
  pageTree,
  (element) => element.type === 'button' && element.children.includes('Brand'),
);
assert.ok(brandTab, 'the page has a Brand tab');
brandTab.props.onClick();

const brandElement = (tree) => findElement(tree, (element) => element.type === hookedClient.__logic.BrandView);
let liveBrand = brandElement(hookedRuntime.tree());
assert.ok(liveBrand, 'the Brand view is rendered after the tab is chosen');
assert.equal(liveBrand.props.status, 'loading', 'the view waits while the request is in flight');
assert.ok(
  fetchedUrls.some((url) => /\/api\/studio\/brand$/.test(url)),
  'the brand route was actually requested',
);

brandResponse.resolve({
  ok: true,
  status: 200,
  json: async () => ({
    ok: true,
    kit: {
      name: 'Harvest Studio',
      colors: [
        { role: 'text', hex: '#1a1a1a' },
        { role: 'ground', hex: '#ffffff' },
      ],
      fonts: { heading: 'Fraunces', body: 'Inter' },
      tone: 'warm',
      logo: '',
    },
    report: [],
  }),
});
await pendingBrand;
await new Promise((resolve) => setTimeout(resolve, 0));
liveBrand = brandElement(hookedRuntime.tree());
assert.equal(liveBrand.props.status, 'ready', 'the answer is adopted by the live effect closure');
assert.equal(liveBrand.props.hasKit, true);
assert.equal(liveBrand.props.draft?.name, 'Harvest Studio');
assert.deepEqual(
  liveBrand.props.draft?.colors?.map((color) => color.role),
  ['text', 'ground'],
);

/* The form itself, rendered with the adopted props, is the finished state. */
const adoptedForm = L.BrandView(liveBrand.props);
assert.ok(findElement(adoptedForm, (element) => element.props?.id === 'stu-brand-name'), 'the form replaces the loading line');
assert.equal(
  findElements(
    adoptedForm,
    (element) => element.type === 'li' && String(element.props?.className ?? '').includes('stu-pair-'),
  ).length,
  1,
  'the saved kit is already checked against its own contrast gate',
);

/* The static shape is pinned too, so a future edit cannot quietly put the
   self-invalidating status back into the dependency list. */
assert.match(client, /\}, \[view, brandReloadKey\]\);/);
assert.ok(!/\[view, brandStatus\]/.test(client), 'the brand effect does not depend on the status it sets');
assert.match(client, /setBrandReloadKey\(\(key\) => key \+ 1\)/, 'Retry bumps the reload key');
pass('page: the brand fetch is adopted after its own status re-render (living closure)');

/* The Templates tab reaches the same prefilled conversation as Draft it: the
   gallery's Try it carries the exact built prompt, brand line included, and
   replaces any existing draft rather than sending. */
const galleryWorkspace = {
  calls: [],
  startSession(workspaceId, options) {
    this.calls.push({ workspaceId, options });
  },
};
hookedRuntime.render(hookedPage, {
  t: (key) => hookedClient.__logic.en[key] ?? key,
  workspace: galleryWorkspace,
});
const templatesTab = findElement(
  hookedRuntime.tree(),
  (element) => element.type === 'button' && element.children.includes('Templates'),
);
assert.ok(templatesTab, 'the page has a Templates tab');
templatesTab.props.onClick();
const liveGallery = findElement(
  hookedRuntime.tree(),
  (element) => element.type === hookedClient.__logic.TemplatesView,
);
assert.ok(liveGallery, 'the gallery is rendered after its tab is chosen');
assert.equal(liveGallery.props.canDraft, true, 'the Workspace service enables Try it');
liveGallery.props.onTry('poster');
assert.equal(galleryWorkspace.calls.length, 1, 'Try it asks for one conversation');
assert.equal(
  galleryWorkspace.calls[0].options.prompt,
  hookedClient.__logic.templateBrief('poster', 'Harvest Studio'),
  'Try it sends the exact built prompt, brand line included',
);
assert.equal(galleryWorkspace.calls[0].options.whenDraftExists, 'replace');
galleryWorkspace.calls.length = 0;
liveGallery.props.onWorkflow('deckArticle');
assert.equal(
  galleryWorkspace.calls[0].options.prompt,
  hookedClient.__logic.workflowBrief('deckArticle', 'Harvest Studio'),
  'a workflow card sends its own prompt',
);
assert.equal(galleryWorkspace.calls[0].options.whenDraftExists, 'replace');

/* Home's four specimen cards reach the same prefilled conversation as Draft
   it: each sends its own built prompt — brand line included, because the kit
   is saved — replaces any existing draft and never sends. */
const homeTab = findElement(
  hookedRuntime.tree(),
  (element) => element.type === 'button' && element.children.includes('Home'),
);
assert.ok(homeTab, 'the page has a Home tab');
homeTab.props.onClick();
const liveHome = findElement(
  hookedRuntime.tree(),
  (element) => element.type === hookedClient.__logic.HomeView,
);
assert.ok(liveHome, 'Home is rendered when its tab is chosen');
assert.equal(liveHome.props.brandName, 'Harvest Studio', 'the saved kit reaches Home');
const homeTree = hookedClient.__logic.HomeView({ ...liveHome.props });
const homeCards = findElements(homeTree, (element) => element.type === hookedClient.__logic.QuickCard);
assert.equal(homeCards.length, 4, 'Home shows four quick-start cards');
galleryWorkspace.calls.length = 0;
for (const element of homeCards) {
  hookedClient.__logic.QuickCard({ ...element.props }).props.onClick();
}
assert.deepEqual(
  galleryWorkspace.calls.map((call) => call.options.prompt),
  ['deck', 'web', 'motion', 'infographic'].map((module) =>
    hookedClient.__logic.quickStart(module, 'Harvest Studio'),
  ),
  'each quick start opens its own prefilled conversation, brand line included',
);
assert.ok(
  galleryWorkspace.calls.every((call) => call.options.whenDraftExists === 'replace'),
  'a quick start replaces the draft and never sends',
);

/* The sentence composer, end to end through the live page: choosing a kind and
   typing the topic drafts exactly the built prompt, brand line included, and
   still only asks for a conversation. */
const composerHome = findElement(hookedRuntime.tree(), (element) => element.type === hookedClient.__logic.HomeView);
assert.ok(composerHome, 'Home is still on screen');
composerHome.props.onKind('deck');
const homeAfterKind = findElement(hookedRuntime.tree(), (element) => element.type === hookedClient.__logic.HomeView);
assert.equal(homeAfterKind.props.kind, 'deck', 'the choice lives in the page');
const composerField = findElement(
  hookedClient.__logic.HomeView({ ...homeAfterKind.props }),
  (element) => element.type === 'textarea',
);
composerField.props.onChange({ target: { value: 'the team offsite' } });
const homeAfterTopic = findElement(hookedRuntime.tree(), (element) => element.type === hookedClient.__logic.HomeView);
assert.equal(homeAfterTopic.props.brief, 'the team offsite', 'the topic lives in the page');
const composerDraft = findElement(
  hookedClient.__logic.HomeView({ ...homeAfterTopic.props }),
  (element) => element.type === 'button' && element.props?.className === 'stu-primary',
);
assert.equal(composerDraft.props.disabled, false, 'a typed topic enables Draft it');
galleryWorkspace.calls.length = 0;
composerDraft.props.onClick();
assert.equal(galleryWorkspace.calls.length, 1, 'Draft it asks for one conversation');
assert.equal(
  galleryWorkspace.calls[0].options.prompt,
  hookedClient.__logic.briefFrom('deck', 'the team offsite', 'Harvest Studio'),
  'Draft it sends the concrete-kind prompt with the brand line',
);
assert.equal(galleryWorkspace.calls[0].options.whenDraftExists, 'replace');

/* Leave the page on the gallery for the no-service case below. */
findElement(
  hookedRuntime.tree(),
  (element) => element.type === 'button' && element.children.includes('Templates'),
).props.onClick();

/* A failure while the gallery is open is handed to the gallery, not only to
   the page top: the person is looking at the cards when Try it refuses. */
hookedRuntime.render(hookedPage, {
  t: (key) => hookedClient.__logic.en[key] ?? key,
  workspace: null,
});
const noServiceTemplate = findElement(
  hookedRuntime.tree(),
  (element) => element.type === hookedClient.__logic.TemplatesView,
);
assert.ok(noServiceTemplate, 'the gallery stays open without the service');
assert.equal(noServiceTemplate.props.draftError, null, 'a fresh gallery has no error to show');
noServiceTemplate.props.onTry('poster');
const failedTemplate = findElement(
  hookedRuntime.tree(),
  (element) => element.type === hookedClient.__logic.TemplatesView,
);
assert.ok(failedTemplate?.props.draftError, 'Try it hands its failure to the gallery');
assert.equal(failedTemplate.props.draftError.error, hookedClient.__logic.en.draftUnavailable);
assert.equal(
  findElements(hookedRuntime.tree(), (element) => element.type === hookedClient.__logic.ErrorRow).length,
  0,
  'the page top does not repeat the error the gallery now owns',
);

/* Every effect's dependency array is checked against the state that effect
   sets. The brand load's original bug was exactly a deps array naming the
   status it set itself, which cleaned up the fetch it had just started and
   discarded the answer; this static pin makes the next new effect prove it
   does not repeat that. */
const effectBlocks = [
  ...client.matchAll(/useEffect\(\s*\(\)\s*=>\s*\{([\s\S]*?)\n\s*\},\s*(\[[^\]]*\])\s*\)/g),
];
assert.equal(
  effectBlocks.length,
  (client.match(/\buseEffect\(/g) ?? []).length,
  'every effect is matched by the dependency scan (keep the call shape)',
);
const stateSetters = new Map();
for (const match of client.matchAll(
  /const\s*\[\s*([A-Za-z_$][\w$]*)\s*,\s*(set[A-Za-z0-9_$]+)\s*\]\s*=\s*useState/g,
)) {
  stateSetters.set(match[2], match[1]);
}
assert.ok(stateSetters.size >= 15, `the scan sees the page's state (${stateSetters.size} setters)`);
for (const [, body, depsText] of effectBlocks) {
  const deps = depsText
    .replace(/[[\]]/g, '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
  for (const [setter, state] of stateSetters) {
    if (!new RegExp(`\\b${setter}\\(`).test(body)) continue;
    assert.ok(!deps.includes(state), `an effect sets ${state}, so ${depsText} must not depend on it`);
  }
}
pass('P4 page: gallery Try it sends the built prompt; no effect depends on state it sets');

process.stdout.write('studio selftest: ok\n');

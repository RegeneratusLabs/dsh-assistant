/**
 * The specimen images the Templates gallery shows, and the route that serves
 * them.
 *
 * The gallery shows finished output from the skill's curated specimen library
 * (`skill/assets/style-specimens/`), not a second theme catalog. Each card pins
 * one representative English edition of a sheet; the translations and their
 * 1200x750 renders live in `en/`, and the original Chinese sheets are kept
 * untouched beside them. This list is the allowlist: the route refuses a name
 * that is not pinned even when the file exists, so a draft, a note or an
 * unrelated image left in the skill tree cannot become public through the page.
 *
 * A pinned name is `en/file.jpg`. Every segment is a bare file name — no `.`,
 * no `..`, no separator inside a segment — and the resolved path must stay
 * inside the specimen directory. That is the same discipline the thumbnail
 * route uses, with one extra segment for the edition folder.
 *
 * The browser half cannot import this module (the page bundle only has React),
 * so `client.js` carries its own copy of the pins. The selftest asserts the two
 * maps are equal, which is what keeps the page from asking for a name this
 * route would refuse.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** One pinned sheet per gallery card, relative to `SPECIMEN_DIR`. */
export const SPECIMEN_FILES = Object.freeze([
  'en/09-tanaka-geometric-poster.jpg',
  'en/06-trading-cards.jpg',
  'en/12-warm-editorial.jpg',
  'en/01-neo-swiss-billboard.jpg',
  'en/09-pixel-side-scroller.jpg',
  'en/02-explanation-graphics.jpg',
  'en/07-feed-waterfall.jpg',
  'en/18-humanist-rounded-cards.jpg',
  'en/17-editorial-longform.jpg',
]);

/** The skill's curated sheet directory; read-only, shipped with the package. */
export const SPECIMEN_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'skill',
  'assets',
  'style-specimens',
);

/**
 * The largest sheet this route will hand out. The curated sheets are all well
 * under 250 KB; 4 MB leaves room for a taller sheet without making the route a
 * way to stream an arbitrary file if the directory is ever replaced.
 */
export const MAX_SPECIMEN_BYTES = 4 * 1024 * 1024;

const PINNED = new Set(SPECIMEN_FILES);

/** A specimen sheet is a still image; SVG is markup, so it is not served here. */
const RASTER_TYPES = new Map([
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
]);

const NAME_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** A miss is quiet: the page only ever shows a pinned image. */
function notFound() {
  return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });
}

/**
 * The segments of a pinned name, or null.
 *
 * Validation happens before a path is built: the name must be one of the
 * pinned strings, and every segment must be a bare file name. Checking the
 * pin first means traversal strings are refused even if a future edit ever
 * broadened the segment test.
 * @param {string} name - the route's `name` query value.
 * @returns {string[]|null} safe path segments.
 */
function pinnedSegments(name) {
  if (typeof name !== 'string' || name.length === 0 || name.length > 200) return null;
  if (!PINNED.has(name)) return null;
  if (name.includes('\\') || name.startsWith('/') || name.includes('\0')) return null;
  const parts = name.split('/');
  if (parts.length > 2) return null;
  if (!parts.every((part) => part !== '.' && part !== '..' && NAME_SEGMENT.test(part))) return null;
  return parts;
}

/**
 * One pinned sheet from the specimen directory.
 * @param {Request} request - carries `?name=`.
 * @param {string} [dir] - the directory to read; tests point this at a
 *   throwaway copy so the shipped sheets are never touched.
 * @returns {Response} the image bytes, or a quiet 404.
 */
export function specimenResponse(request, dir = SPECIMEN_DIR) {
  const name = new URL(request.url, 'http://localhost').searchParams.get('name') ?? '';
  const segments = pinnedSegments(name);
  if (!segments) return notFound();
  const root = path.resolve(dir);
  const file = path.join(root, ...segments);
  if (!file.startsWith(`${root}${path.sep}`)) return notFound();
  let info;
  try {
    // `lstat`, not `stat`: a symlink planted in the library is not a sheet, and
    // following it would let the route read a file outside the directory.
    info = fs.lstatSync(file);
  } catch {
    return notFound();
  }
  if (!info.isFile()) return notFound();
  const type = RASTER_TYPES.get(path.extname(file).toLowerCase());
  if (!type) return notFound();
  if (info.size > MAX_SPECIMEN_BYTES) return notFound();
  let bytes;
  try {
    bytes = fs.readFileSync(file);
  } catch {
    return notFound();
  }
  // A file that grew between `lstat` and the read still cannot exceed the cap.
  if (bytes.length > MAX_SPECIMEN_BYTES) return notFound();
  return new Response(bytes, {
    status: 200,
    headers: {
      'content-type': type,
      'cache-control': 'no-store',
      'content-length': String(bytes.length),
      'x-content-type-options': 'nosniff',
    },
  });
}

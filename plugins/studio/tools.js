/**
 * The one tool: `studio_library`, the model's way into the same list the Studio
 * page shows.
 *
 * The skill registers a delivered file here at delivery time, so the page is a
 * record of what exists rather than a place the user has to file things by hand.
 * Every write goes through the store's validation; a refused write comes back as
 * one plain sentence the model can act on, never as a thrown shape it cannot
 * read.
 *
 * The brand kit lives here too: the page saves it, the model reads it at
 * kickoff. A save passes the same store gate the page does, so a refused kit
 * comes back as the sentences naming each failing text/ground pair.
 *
 * The tool does not touch the artifact: registering a work records its path, and
 * removing one forgets it. Nothing on disk outside `$DSH_HOME/studio` is read;
 * the one exception is a brand logo, whose existence is checked at save and
 * whose contents are never opened.
 */
import { StudioError } from './store.js';

function textResult(text) {
  return [{ type: 'text', text }];
}

const output = {
  schema: {
    type: 'object',
    additionalProperties: false,
    properties: { message: { type: 'string' } },
    required: ['message'],
  },
  render: (_args, value) => textResult(value.message),
};

/** A list must stay readable in a tool result; the page has no such limit. */
const MAX_LISTED = 50;
const MAX_SHOWN_PATH = 220;

/** One work as a line: its id, title, module and path — enough to act on next. */
export function workLine(work) {
  const path = work.path.length > MAX_SHOWN_PATH ? `${work.path.slice(0, MAX_SHOWN_PATH - 1)}…` : work.path;
  const theme = work.theme ? `, ${work.theme}` : '';
  return `${work.id}  ${work.title}  [${work.module}${theme}]  ${path}`;
}

/**
 * A saved kit as the model reads it: the palette, the type, the tone, and the
 * AA verdict per pair. The names here are the ones a delivery can follow; no
 * tool ids and no markup.
 * @param {{kit: object|null, report: object[]}} brand - what the store returned.
 * @returns {string} the summary, or the "none" sentence.
 */
export function brandSummary({ kit, report }) {
  if (!kit) return 'No brand kit saved yet.';
  const colors = kit.colors.map((color) => `${color.role} ${color.hex}`).join(', ');
  const fonts =
    kit.fonts.heading || kit.fonts.body
      ? `heading ${kit.fonts.heading || 'not set'}, body ${kit.fonts.body || 'not set'}`
      : 'not set';
  const lines = [
    `Brand: ${kit.name}`,
    `Colors: ${colors}`,
    `Fonts: ${fonts}`,
    `Tone: ${kit.tone || 'not set'}`,
    `Logo: ${kit.logo || 'none'}`,
  ];
  if (report.length) {
    lines.push('Contrast:');
    for (const row of report) {
      lines.push(
        `  ${row.role} ${row.hex} on ground ${row.groundHex} — ${row.ratio.toFixed(1)}:1, ${row.aa ? 'passes AA' : 'fails AA'}`,
      );
    }
  }
  return lines.join('\n');
}

/**
 * Build the tool.
 * @param {{ store: object }} context - the open library.
 * @returns the tool definitions.
 */
export function buildTools({ store }) {
  const library = {
    name: 'studio_library',
    description:
      "Keep the Studio's works library and the saved brand kit. At delivery time register the delivered file with action 'add': give its path, a title, and the module it belongs to (web, deck, infographic, motion or xiaohongshu). Adding the same path again updates that work instead of duplicating it. Use 'list' to see what is registered, and 'remove' with an id to withdraw a work. Use action 'brand' with op 'get' at the start of a design task to read the user's saved brand kit (colors, fonts, tone) and let it steer the work; op 'save' stores a kit, refusing one whose text colors do not reach AA contrast on its ground colors. This only records paths inside the studio's own library directory; it never opens, moves or changes the delivered file, and it does not read anything outside that directory. Record only what was actually delivered.",
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: { type: 'string', enum: ['add', 'list', 'remove', 'brand'], description: 'What to do: the works library, or the brand kit.' },
        id: { type: 'string', description: 'The work id, for remove.' },
        path: { type: 'string', description: 'For add: the delivered file, absolute or starting with ~/.' },
        title: { type: 'string', description: 'For add: what the work is, in a few words.' },
        module: { type: 'string', description: 'For add: the studio module it came from — web, deck, infographic, motion or xiaohongshu.' },
        theme: { type: 'string', description: 'For add: an optional theme or direction it explored. An empty string clears it on update.' },
        op: { type: 'string', enum: ['get', 'save'], description: "For brand: 'get' reads the saved kit, 'save' stores one." },
        kit: {
          type: 'object',
          description:
            'For brand save: {name, colors: [{role: primary|accent|text|ground, hex: "#rrggbb"}], fonts: {heading, body}, tone, logo}.',
        },
      },
      required: ['action'],
    },
    output,
    async execute(args) {
      const raw = args && typeof args === 'object' ? args : {};
      const verb = raw.action === 'list' || (raw.action === 'brand' && raw.op !== 'save') ? 'read' : 'saved';
      try {
        if (raw.action === 'add') {
          // The row minus the action is exactly the caller's fields, so an
          // unexpected field is refused by the store with its real name.
          const fields = { ...raw };
          delete fields.action;
          const { work, created } = store.addWork(fields);
          return { message: `${created ? 'Registered' : 'Updated'} ${work.id}: ${work.title} [${work.module}] — ${work.path}` };
        }
        if (raw.action === 'list') {
          const works = store.listWorks();
          if (!works.length) return { message: 'Works: none registered yet. Register a delivered file with action "add".' };
          const shown = works.slice(0, MAX_LISTED);
          const lines = [`Works (${works.length})`, ...shown.map(workLine)];
          if (works.length > shown.length) lines.push(`+${works.length - shown.length} more — remove one to keep the list short.`);
          return { message: lines.join('\n') };
        }
        if (raw.action === 'remove') {
          const removed = store.removeWork(raw.id);
          return { message: `Removed ${removed.id}: ${removed.title}` };
        }
        if (raw.action === 'brand') {
          if (raw.op === 'save') {
            const saved = store.saveBrand(raw.kit);
            return {
              message: `Saved the brand kit "${saved.kit.name}": ${saved.kit.colors.length} colors; text on ground passes AA.`,
            };
          }
          if (raw.op === undefined || raw.op === 'get') return { message: brandSummary(store.getBrand()) };
          return { message: `Not saved: "${String(raw.op)}" is not get or save.` };
        }
        return { message: `Not saved: "${String(raw.action)}" is not add, list, remove or brand.` };
      } catch (error) {
        if (error instanceof StudioError) return { message: `Not ${verb}: ${error.message}` };
        return { message: `Not ${verb}: ${String(error?.message ?? error)}` };
      }
    },
  };

  return [library];
}

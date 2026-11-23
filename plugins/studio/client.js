/**
 * Browser half of the Studio.
 *
 * One left-sidebar entry (`sidebar.panellist`, id `studio`) and the page it
 * selects (`main`, key `studio`). Four views over one studio:
 *
 *  - **Home** — the studio's front room: nine pinned sample sheets as a wall,
 *    the brief composer standing in it as the one raised white card, the
 *    honesty note pinned beside it, four specimen-backed quick starts, and the
 *    most recent works. Draft it asks the Workspace service for a new
 *    conversation whose composer already holds the brief; it never sends, so
 *    the user still reads and edits before the studio skill runs in chat. A
 *    saved brand kit gets a chip on the desk, and the drafted prompt asks the
 *    studio to follow it.
 *  - **Works** — the library the Host keeps, as a thumbnail grid. A tile with no
 *    thumbnail gets a placeholder; selecting one shows its details with the
 *    artifact path, an in-page preview, PNG/PDF export buttons, and "make one
 *    like this" — another prefilled conversation that reuses the work's visual
 *    language. There is no file-open channel here: the page shows the path and
 *    stops, rather than inventing an opener.
 *  - **Templates** — the gallery: six kinds of finished work, each with one
 *    pinned specimen sheet and a Try it button that opens a prefilled
 *    conversation, plus three multi-output workflows where one brief ends in
 *    several pieces that share a theme. This is the preview Home's quick starts
 *    point at.
 *  - **Brand** — the saved kit: name, role-tagged colours, fonts, tone and an
 *    optional logo. Contrast is checked live against WCAG AA while the form is
 *    edited, and the Host refuses a save whose text/ground pairs fail, so a kit
 *    that exists is always readable.
 *
 * The list comes from the Host over the same `/api` channel the other pages use
 * (`GET /api/studio` and `GET /api/studio/brand`), never from the filesystem.
 * The client therefore never needs to know where `$DSH_HOME` is, and the
 * plugin's data has one owner. A focus re-read keeps the list current when a
 * work is delivered while the page is open, and a delivered work's preview is
 * served by the same library row.
 *
 * Styling is one injected stylesheet, host theme tokens with per-token
 * fallbacks, so a renamed token degrades instead of going black and light/dark
 * follows without a second palette. All copy goes through the Client locale
 * service; `locale/en.json` mirrors this dictionary for the Plugin Manager
 * entry, and the selftest keeps the two in step. The prompt text the composer
 * carries is model-facing content rather than UI copy, so it lives beside the
 * builders that compose it.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-studio',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useRef, useState } = React;

    const PANEL_ID = 'studio';
    const NS = 'dsh-studio';
    const STYLE_ATTR = 'data-dsh-studio-styles';
    /** The Home strip is a glance, not the library; four tiles is the glance. */
    const RECENT_LIMIT = 4;

    const en = {
      panel: 'Studio',
      home: 'Home',
      works: 'Works',
      views: 'Studio views',
      subtitle: 'Delivered designs, in one place.',
      brief: "Brief — what it's about",
      /*
       * Home's display line is the sentence the person is writing, so its words
       * are copy too: the lead, the mid word, the group's name, the field's
       * accessible name, the default choice and the six nouns. The nouns carry
       * their own article ("a poster" / "an infographic") because the lead no
       * longer supplies one; otherwise the sentence reads "Create me a an
       * infographic". The options use the same plain nouns the template cards
       * are titled with.
       */
      composerLabel: 'the composer',
      createMeLead: 'Create me',
      createMeMid: 'about',
      kindLabel: 'what to make',
      optionAuto: 'whatever fits best',
      kindPoster: 'a poster',
      kindSocial: 'a social set',
      kindWebsite: 'a one-page website',
      kindDeck: 'a deck',
      kindMotion: 'a motion loop',
      kindInfographic: 'an infographic',
      aboutPlaceholder: 'the team offsite — or a few lines you paste in.',
      /* Shown under the desk only while the topic is empty, so a disabled
         Draft it has a reason on screen; the promise line returns with words. */
      aboutHint: "Type what it's about — a few words is enough.",
      draft: 'Draft it',
      draftNote: 'Opens a new conversation with the words written out — review, then send.',
      quickStarts: 'Quick starts',
      quickIntro: 'Each one opens a prefilled conversation.',
      quickDeck: 'A deck',
      quickWeb: 'A one-page website',
      quickMotion: 'A motion loop',
      quickInfographic: 'An infographic',
      seeTemplates: 'See all templates',
      /* The wall is a wall of samples: the four front sheets wear this tag and
         the note beside the composer captions the rest in one sentence. */
      sampleTag: 'Sample',
      wallNoteTitle: 'Nine sheets, one library.',
      wallNoteBody: "Samples from the studio's style library — not your works.",
      templates: 'Templates',
      templatesIntro: 'Start from a finished kind of work, or a workflow that makes several pieces in one theme.',
      workflows: 'Workflows',
      workflowsIntro: 'One brief that ends in more than one piece, all in the same design language.',
      tryIt: 'Try it',
      tplPoster: 'Poster',
      tplPosterBody: 'One strong visual, with a short line of content.',
      tplSocial: 'Social set',
      tplSocialBody: 'A feed card, a share card and a wide header in one theme.',
      tplWebsite: 'One-page website',
      tplWebsiteBody: 'A single page that tells one story.',
      tplDeck: 'Deck',
      tplDeckBody: 'Slides for a talk, a pitch or a review.',
      tplMotion: 'Motion loop',
      tplMotionBody: 'A short animation that loops, delivered as a video.',
      tplInfographic: 'Infographic',
      tplInfographicBody: 'One long image that explains something clearly.',
      wfThreeOutputs: 'One brief, three outputs',
      wfThreeOutputsBody: 'A poster, a social set and a one-page website, all in one design language.',
      wfCoverMatrix: 'One message, three covers',
      wfCoverMatrixBody: 'One set of key words re-cut to three shapes.',
      wfDeckArticle: 'From a deck to an article',
      wfDeckArticleBody: 'Turn a deck you already have into a written article page.',
      specimenFallback: 'Specimen image unavailable',
      recent: 'Recent works',
      seeAll: 'See all works',
      loading: 'Reading the works library…',
      loadFailed: 'Could not read the works library',
      retry: 'Retry',
      emptyTitle: 'No works yet',
      emptyBody: "Designs you ask for in chat show up here when they're ready.",
      emptyRecent: 'Nothing delivered yet.',
      askInChat: 'Or ask in chat: “design a deck for the offsite”.',
      module: 'Type',
      theme: 'Theme',
      registered: 'Delivered',
      untitled: 'Untitled work',
      path: 'Path',
      copyPath: 'Copy path',
      copied: 'Copied',
      copyFailed: 'Select the path and copy it.',
      preview: 'Preview',
      previewLoading: 'Loading the preview…',
      previewFailed: 'The preview could not load. The file may be missing, or too large to show here.',
      nonHtmlNote: 'Video and other non-page works open in chat — copy the path to find the file.',
      makeLike: 'Make one like this',
      exportPng: 'Export PNG',
      exportPdf: 'Export PDF',
      exportPreparing: 'Preparing…',
      exportFailed: 'Could not export this work. Try again.',
      draftFailed: 'Could not open a new conversation. Your brief is still here.',
      draftUnavailable: "Drafting isn't available here — you can still ask in chat.",
      close: 'Close',
      selectHint: 'Choose a work to see its details.',
      brand: "Brand",
      brandHeading: "Your brand kit",
      brandIntro: "One kit the studio follows in every draft: colors, type and tone.",
      brandName: "Brand name",
      brandNamePlaceholder: "e.g. Your Studio",
      brandColors: "Colors",
      brandColorsHint: "Text is your writing; the background is the page behind it; primary and accent are your brand colors.",
      brandRole: "Role",
      brandHex: "Hex",
      brandColorPicker: "{role} color",
      brandAddColor: "Add a color",
      brandUpToColors: "Up to 8 colors.",
      brandRemove: "Remove",
      brandContrast: "Contrast",
      brandPair: "{role} {hex} on {ground} {groundHex}: {ratio}:1",
      brandPairOk: "easy to read",
      brandPairFail: "not enough contrast — try a darker text or a lighter ground.",
      brandPairAdvisory: "fine for fills and large shapes; use a passing text color for small text",
      brandPairAdvisoryOk: "also easy to read as text",
      brandPairAaTitle: "WCAG AA needs 4.5:1 for normal text.",
      brandNeedPair: "Keep a text and a background color to check contrast.",
      brandFonts: "Fonts",
      brandHeadingFont: "Heading font",
      brandBodyFont: "Body font",
      brandFontHint: "Name a family the studio's pinned font library already has.",
      brandTone: "Tone",
      brandTonePlaceholder: "e.g. warm, plain-spoken, no exclamation marks",
      brandLogo: "Logo image (optional)",
      brandLogoHint: "An existing image file. Leave it empty for none — or ask in chat to add one for you.",
      brandSave: "Save brand kit",
      brandSaving: "Saving…",
      brandSaveFailed: "Could not save the brand kit. Try again.",
      brandSaved: "Brand kit saved. New drafts will follow it.",
      brandLoading: "Reading the brand kit…",
      brandLoadFailed: "Could not read the brand kit",
      brandStarter: "No brand kit saved yet — start from these colors.",
      brandChip: "Brand: {name}",
      brandChipTitle: "Every draft follows this kit",
      rolePrimary: "Primary",
      roleAccent: "Accent",
      roleText: "Text",
      roleGround: "Background",
    };

    const CSS = `
.stu-page {
  height: 100%; overflow: auto; display: flex; flex-direction: column;
  color: var(--dsw-alias-label-primary, #111827); font-family: inherit;
  /*
   * The two local tokens Home needs. The host has no elevation token and no
   * dot-grid colour, so both are derived from the ink token rather than
   * painted with a literal: a renamed or dark-mode token moves them with the
   * palette instead of going stale. --stu-link is the host link colour mixed
   * one step toward the ink, because the token alone is 4.2:1 at 14px.
   */
  --stu-wall-dot: color-mix(in srgb, var(--dsw-alias-label-primary, #111827) 9%, transparent);
  --stu-sheet-shadow: 0 10px 22px -10px color-mix(in srgb, var(--dsw-alias-label-primary, #111827) 34%, transparent), 0 2px 5px color-mix(in srgb, var(--dsw-alias-label-primary, #111827) 10%, transparent);
  --stu-desk-shadow: 0 34px 70px -30px color-mix(in srgb, var(--dsw-alias-label-primary, #111827) 50%, transparent), 0 8px 20px -12px color-mix(in srgb, var(--dsw-alias-label-primary, #111827) 16%, transparent), 0 0 0 6px color-mix(in srgb, var(--dsw-alias-bg-base, #fff) 55%, transparent);
  --stu-card-shadow: 0 6px 14px -10px color-mix(in srgb, var(--dsw-alias-label-primary, #111827) 30%, transparent);
  --stu-link: color-mix(in srgb, var(--dsw-alias-link, #3b6ef6) 75%, var(--dsw-alias-label-primary, #111827));
}
.stu-head {
  position: sticky; top: 0; z-index: 2;
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 11px 22px; border-bottom: 1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.42));
  background: var(--dsw-alias-bg-base, #fff);
}
.stu-head h1 { margin: 0; font-size: 16px; font-weight: 600; letter-spacing: .01em; }
.stu-sub { margin: 2px 0 0; font-size: 14px; color: var(--dsw-alias-label-secondary, #6b7280); }
.stu-seg {
  display: flex; padding: 2px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.24)); border-radius: 7px;
  background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,.04));
}
.stu-seg button {
  height: 24px; padding: 0 12px; border: 1px solid transparent; border-radius: 5px;
  background: transparent; color: var(--dsw-alias-label-secondary, #6b7280);
  font: inherit; font-size: 13px; cursor: pointer;
}
.stu-seg button[aria-pressed="true"] {
  background: var(--dsw-alias-bg-base, #fff); border-color: var(--dsw-alias-border-l1, rgba(127,127,127,.24));
  color: var(--dsw-alias-label-primary, #111827); font-weight: 600;
}
.stu-count {
  margin-left: 5px; font-size: 12px; font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-secondary, #6b7280); font-weight: 400;
}
.stu-body {
  width: 100%; max-width: 1080px; margin: 0 auto; padding: 18px 22px 30px;
  box-sizing: border-box; display: flex; flex-direction: column; gap: 18px;
}
.stu-section { display: flex; flex-direction: column; gap: 10px; }
.stu-sechead { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.stu-section h2, .stu-sechead h2 {
  margin: 0; font-size: 10.5px; font-weight: 700; letter-spacing: .1em;
  text-transform: uppercase; color: var(--dsw-alias-label-tertiary, #9ca3af);
}
.stu-card {
  display: flex; flex-direction: column; gap: 8px;
  padding: 12px 14px; border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.24)); border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,.04));
}
.stu-label {
  font-size: 10.5px; font-weight: 700; letter-spacing: .09em;
  text-transform: uppercase; color: var(--dsw-alias-label-tertiary, #9ca3af);
}
.stu-brief {
  width: 100%; min-height: 92px; resize: vertical; box-sizing: border-box;
  margin: 12px 0 0; padding: 0; border: 0; background: transparent;
  color: var(--dsw-alias-label-primary, #111827);
  font: inherit; font-size: 15px; line-height: 1.55;
}
.stu-brief::placeholder { color: var(--dsw-alias-label-secondary, #6b7280); }
.stu-page button:focus-visible, .stu-page a:focus-visible, .stu-page textarea:focus-visible,
.stu-page input:focus-visible, .stu-page select:focus-visible,
.stu-page iframe:focus-visible, .stu-detail:focus-visible, .stu-dialog:focus-visible,
.stu-brandtitle:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary, #3b6ef6); outline-offset: 2px;
}
.stu-composerfoot {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding-top: 8px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.24));
}
.stu-hint { margin: 0; font-size: 12.5px; line-height: 1.5; color: var(--dsw-alias-label-secondary, #6b7280); }
.stu-note { margin: 0; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-label-secondary, #6b7280); }
.stu-primary {
  height: 30px; padding: 0 14px; border: 0; border-radius: 7px; cursor: pointer;
  background: var(--dsw-alias-brand-primary, #3b6ef6); color: var(--dsw-alias-label-primary-foreground, #fff);
  font: inherit; font-size: 12.5px; font-weight: 600;
}
.stu-primary:disabled { opacity: .5; cursor: default; }
.stu-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.stu-chip {
  height: 28px; padding: 0 12px; border: 1px dashed var(--dsw-alias-border-l2, rgba(127,127,127,.42));
  border-radius: 999px; background: transparent; color: var(--dsw-alias-label-secondary, #6b7280);
  font: inherit; font-size: 12px; cursor: pointer;
}
.stu-chip:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.08)); }
.stu-chip:disabled { opacity: .7; cursor: default; }
.stu-link {
  padding: 0; border: 0; background: none; color: var(--stu-link);
  font: inherit; font-size: 14px; font-weight: 500; cursor: pointer;
}
.stu-link:hover { text-decoration: underline; }
.stu-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 14px; }
.stu-recents { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; }
.stu-gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(228px, 1fr)); gap: 14px; }
.stu-tpl { padding: 0; overflow: hidden; gap: 0; }
.stu-shot {
  display: block; width: 100%; aspect-ratio: 16 / 10; overflow: hidden;
  background: var(--dsw-alias-bg-layer-2, rgba(127,127,127,.10));
}
.stu-shot img { display: block; width: 100%; height: 100%; object-fit: cover; }
.stu-tplbody { display: flex; flex-direction: column; gap: 5px; padding: 10px 12px 12px; }
.stu-tplbody h3 { margin: 0; font-size: 13px; font-weight: 600; letter-spacing: -.01em; }
.stu-tplbody p {
  margin: 0; font-size: 11.5px; line-height: 1.5;
  color: var(--dsw-alias-label-secondary, #6b7280);
}
.stu-tplbody .stu-btn { align-self: flex-start; margin-top: 3px; }
.stu-workflows { padding-top: 16px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.24)); }
.stu-workflows h2 {
  font-size: 13px; letter-spacing: .08em;
  color: var(--dsw-alias-label-secondary, #6b7280);
}
.stu-tile {
  display: flex; flex-direction: column; gap: 0; padding: 0; overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.24)); border-radius: 9px;
  background: var(--dsw-alias-card-fill, rgba(127,127,127,.04)); color: inherit; font: inherit;
  text-align: left; cursor: pointer;
}
.stu-tile:hover { background: var(--dsw-alias-card-fill-hover, rgba(127,127,127,.08)); }
.stu-tile[aria-pressed="true"] {
  border-color: var(--dsw-alias-brand-primary, #3b6ef6);
  box-shadow: 0 0 0 1px var(--dsw-alias-brand-primary, #3b6ef6);
}
.stu-thumb {
  display: block; width: 100%; aspect-ratio: 16 / 10; overflow: hidden;
  background: var(--dsw-alias-bg-layer-2, rgba(127,127,127,.10));
}
.stu-recents .stu-thumb { aspect-ratio: 16 / 9; }
.stu-thumb img { display: block; width: 100%; height: 100%; object-fit: cover; }
.stu-thumbph {
  display: grid; place-items: center; width: 100%; height: 100%;
  color: var(--dsw-alias-label-quaternary, #9ca3af);
}
.stu-tilebody { display: flex; flex-direction: column; gap: 3px; padding: 8px 10px 10px; }
.stu-tiletitle {
  font-size: 12.5px; font-weight: 500;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.stu-tilemeta {
  font-size: 10.5px; color: var(--dsw-alias-label-tertiary, #9ca3af);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.stu-detail {
  display: flex; flex-direction: column; gap: 10px;
  padding: 12px 14px; border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.24)); border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,.04));
}
.stu-detailhead { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.stu-detailhead h2 { margin: 0; font-size: 14.5px; font-weight: 600; letter-spacing: -.01em; }
.stu-facts {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 8px 16px; margin: 0;
}
.stu-fact { display: flex; flex-direction: column; gap: 1px; }
.stu-fact dt {
  font-size: 9.5px; font-weight: 700; letter-spacing: .08em;
  text-transform: uppercase; color: var(--dsw-alias-label-tertiary, #9ca3af);
}
.stu-fact dd { margin: 0; font-size: 12.5px; }
.stu-pathrow {
  display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
  padding-top: 2px;
}
.stu-path {
  flex: 1 1 260px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px; color: var(--dsw-alias-label-tertiary, #9ca3af);
  word-break: break-all; user-select: text;
}
.stu-btn {
  height: 26px; padding: 0 10px; border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.24));
  border-radius: 7px; background: transparent; color: var(--dsw-alias-label-primary, #111827);
  font: inherit; font-size: 11.5px; cursor: pointer;
}
.stu-btn:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.08)); }
.stu-btn:disabled { opacity: .5; cursor: default; }
.stu-btn:disabled:hover { background: transparent; }
.stu-actions { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 9px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.24)); }
.stu-actions .stu-primary { height: 26px; padding: 0 12px; font-size: 11.5px; }
.stu-tplbody .stu-try {
  background: var(--dsw-alias-brand-primary, #3b6ef6);
  border-color: transparent; color: var(--dsw-alias-label-primary-foreground, #fff);
}
.stu-tplbody .stu-try:hover:not(:disabled) { filter: brightness(1.06); }
.stu-download {
  display: inline-flex; align-items: center; box-sizing: border-box;
  text-decoration: none; line-height: 1;
}
.stu-overlay {
  position: fixed; inset: 0; z-index: 60; display: grid; place-items: center;
  padding: 24px; box-sizing: border-box;
  background: var(--dsw-alias-bg-mask-1, rgba(0,0,0,.45));
}
.stu-dialog {
  display: flex; flex-direction: column; gap: 10px;
  width: min(1040px, 100%); height: min(92vh, 900px); max-height: 100%;
  padding: 12px 14px 14px; box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.24)); border-radius: 12px;
  background: var(--dsw-alias-bg-base, #fff);
  box-shadow: 0 18px 60px var(--dsw-alias-bg-mask-drop, rgba(0,0,0,.28));
}
.stu-dialoghead { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.stu-dialoghead h2 {
  margin: 0; font-size: 14.5px; font-weight: 600; letter-spacing: -.01em;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.stu-dialogbody { display: flex; flex-direction: column; gap: 8px; flex: 1 1 auto; min-height: 0; }
.stu-dialogbody > .stu-hint { margin: 0; padding: 4px 2px; }
.stu-frame {
  flex: 1 1 auto; width: 100%; min-height: 0; border: 0; border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,.04));
}
.stu-empty { margin: 0; padding: 26px 2px; font-size: 13px; line-height: 1.6; color: var(--dsw-alias-label-tertiary, #9ca3af); }
.stu-empty h2 { margin: 0 0 6px; font-size: 14px; font-weight: 600; color: var(--dsw-alias-label-secondary, #6b7280); }
.stu-empty p { margin: 0 0 6px; }
.stu-error {
  display: flex; align-items: center; gap: 10px; padding: 9px 12px;
  border: 1px solid var(--dsw-alias-state-error-primary, #c62828); border-radius: 8px;
  color: var(--dsw-alias-state-error-primary, #c62828); font-size: 12px;
}
.stu-error button {
  margin-left: auto; padding: 2px 9px; border: 1px solid currentColor;
  border-radius: 6px; background: transparent; color: inherit;
  font: inherit; font-size: 12px; cursor: pointer;
}
.stu-muted { margin: 0; font-size: 12px; color: var(--dsw-alias-label-tertiary, #9ca3af); }
.stu-brandform { display: flex; flex-direction: column; gap: 14px; }
.stu-brandtitle { margin: 0; font-size: 15px; font-weight: 600; letter-spacing: -.01em; }
.stu-field { display: flex; flex-direction: column; gap: 4px; }
.stu-fontrow { display: flex; gap: 10px; flex-wrap: wrap; }
.stu-fontrow .stu-field { flex: 1 1 180px; }
.stu-input, .stu-select, .stu-area {
  height: 28px; padding: 0 8px; box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.24)); border-radius: 7px;
  background: var(--dsw-alias-bg-base, #fff); color: var(--dsw-alias-label-primary, #111827);
  font: inherit; font-size: 12.5px;
}
.stu-area { height: auto; min-height: 60px; padding: 6px 8px; resize: vertical; line-height: 1.5; }
.stu-swatches { display: flex; flex-direction: column; gap: 6px; }
.stu-swatch { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.stu-swatch input[type="color"] {
  width: 36px; height: 28px; padding: 0; cursor: pointer;
  border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.24)); border-radius: 6px;
  background: var(--dsw-alias-bg-base, #fff);
}
.stu-swatchlabel {
  font-size: 9.5px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase;
  color: var(--dsw-alias-label-tertiary, #9ca3af);
}
.stu-swatchhex {
  width: 84px; min-width: 84px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px; color: var(--dsw-alias-label-tertiary, #9ca3af); user-select: text;
}
.stu-pairs { display: flex; flex-direction: column; gap: 3px; margin: 0; padding: 0; list-style: none; }
.stu-pair { margin: 0; font-size: 11.5px; line-height: 1.5; }
.stu-pair-ok { color: var(--dsw-alias-state-success-primary, #2e7d32); }
.stu-pair-fail { color: var(--dsw-alias-state-error-primary, #c62828); }
.stu-pair-note { color: var(--dsw-alias-label-secondary, #6b7280); }
.stu-alert { margin: 0; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-state-error-primary, #c62828); }
.stu-success { margin: 0; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-state-success-primary, #2e7d32); }
.stu-brandchip {
  display: inline-flex; align-items: center; height: 22px; padding: 0 9px; margin-right: auto;
  border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.24)); border-radius: 999px;
  background: transparent; color: var(--dsw-alias-label-secondary, #6b7280);
  font: inherit; font-size: 12px; cursor: pointer;
  max-width: 60%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.stu-brandchip:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.08)); }

/*
 * Home — the idea wall.
 *
 * The nine pinned sheets run past both edges of the band under a fade; the
 * composer is a white desk card standing in the middle of them, and the note
 * is pinned on the wall beside it. Everything is positioned from percentages
 * so the composition keeps its proportions in a wider panel, and the two
 * media queries below unwind it deliberately: the wall becomes a tidy tile
 * grid with the composer full-width on top, never an overlap.
 */
.stu-wall {
  position: relative; height: 628px; overflow: hidden; margin: 8px -22px 0;
  background-image: radial-gradient(var(--stu-wall-dot) 1px, transparent 1px);
  background-size: 16px 16px; background-position: 8px 8px;
}
.stu-wall::after {
  content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 58px; z-index: 3;
  pointer-events: none;
  background: linear-gradient(transparent, var(--dsw-alias-bg-base, #fff));
}
.stu-sheets { position: absolute; inset: 0; }
.stu-sheet {
  position: absolute; margin: 0; overflow: hidden; border-radius: 7px;
  aspect-ratio: 8 / 5; background: var(--dsw-alias-bg-base, #fff);
  border: 1px solid var(--dsw-alias-bg-base, #fff);
  box-shadow: var(--stu-sheet-shadow);
}
.stu-sheet img { display: block; width: 100%; height: 100%; object-fit: cover; }
.stu-sample {
  position: absolute; left: 8px; bottom: 8px; z-index: 2;
  display: inline-flex; align-items: center; height: 21px; padding: 0 8px;
  border-radius: 4px; background: var(--dsw-alias-toast-bg, #353636);
  color: var(--dsw-alias-toast-label, #fff);
  font-size: 12px; font-weight: 500; line-height: 1;
}
/* The nine places, measured from the approved composition on its 1048px band;
   lefts and widths are shares of the band so a wider panel widens the wall
   instead of leaving a gap. Every sheet carries a Sample tag: the wide query
   below hides the five whose tag would be clipped or buried, and the note
   beside the desk captions them. */
.stu-w1 { left: -0.38%; top: 10px; width: 28.82%; transform: rotate(-2.4deg); z-index: 2; }
.stu-w2 { left: 26.53%; top: -34px; width: 23.09%; transform: rotate(1.5deg); z-index: 1; }
.stu-w3 { left: 71.95%; top: -36px; width: 27.67%; transform: rotate(2.2deg); z-index: 2; }
.stu-w4 { left: 99.24%; top: 52px; width: 27.67%; transform: rotate(-1.7deg); z-index: 1; }
.stu-w5 { left: -1.72%; top: 230px; width: 27.86%; transform: rotate(2deg); z-index: 1; }
.stu-w6 { left: 84.35%; top: 236px; width: 28.44%; transform: rotate(-2deg); z-index: 2; }
.stu-w7 { left: 0.95%; top: 468px; width: 25.19%; transform: rotate(-1.2deg); z-index: 2; }
.stu-w8 { left: 25.19%; top: 440px; width: 25.57%; transform: rotate(1.4deg); z-index: 2; }
.stu-w9 { left: 50.19%; top: 456px; width: 26.34%; transform: rotate(-1.6deg); z-index: 2; }
/* The fixed composition's exceptions live here so the collapsed grid starts
   from one rule for every sheet: w5's tag is nudged in rather than clipped,
   and the five sheets that run off an edge or sit under a neighbour hand
   their label to the note beside the desk. */
@media (min-width: 1181px) {
  .stu-wall .stu-w5 .stu-sample { left: 26px; }
  .stu-sample-back { display: none; }
}
.stu-desk {
  position: absolute; left: 50%; top: 96px; transform: translateX(-50%); z-index: 6;
  display: flex; flex-direction: column; box-sizing: border-box;
  width: min(452px, calc(100% - 48px)); padding: 22px 22px 18px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.24)); border-radius: 16px;
  background: var(--dsw-alias-bg-base, #fff);
  box-shadow: var(--stu-desk-shadow);
}
.stu-desk .stu-brandchip { align-self: flex-start; margin: 0 0 14px; max-width: 100%; font-size: 12px; }
/* The sentence is the display line: its words and the select share one type
   size and weight, and the select wears an underline and a chevron so it reads
   as a choice inside a sentence rather than as a form control. */
.stu-create {
  display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 8px; row-gap: 2px;
  margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -.024em; line-height: 1.12;
  color: var(--dsw-alias-label-primary, #111827);
}
.stu-create-word { display: inline; }
.stu-kind { position: relative; display: inline-flex; align-items: baseline; max-width: 100%; }
/*
 * The words are a span; the control is the same select, transparent, laid over
 * them. A select's own box is as wide as its longest option, which breaks an
 * inline sentence for a short choice; drawing the chosen noun and covering it
 * with the control sizes the sentence to the words in every engine, while the
 * dropdown stays a real select with a name, a value and a keyboard.
 */
.stu-kindlabel {
  display: inline-block; padding: 0 1.05em 2px 0;
  border-bottom: 2px solid color-mix(in srgb, var(--dsw-alias-label-primary, #111827) 22%, transparent);
}
.stu-kind:hover .stu-kindlabel,
.stu-kind:focus-within .stu-kindlabel {
  border-bottom-color: color-mix(in srgb, var(--dsw-alias-label-primary, #111827) 60%, transparent);
}
.stu-kind:focus-within .stu-kindlabel {
  outline: 2px solid var(--dsw-alias-brand-primary, #3b6ef6); outline-offset: 2px;
}
.stu-kindselect {
  position: absolute; inset: 0; width: 100%; height: 100%;
  margin: 0; padding: 0; border: 0; border-radius: 0; background: transparent;
  color: transparent; opacity: 0; font: inherit; cursor: pointer;
}
/* The caret sits on the underline tail, right of the noun, not past the box. */
.stu-kind::after {
  content: ""; position: absolute; right: 0.6em; bottom: 0.46em; pointer-events: none;
  border-left: 0.18em solid transparent; border-right: 0.18em solid transparent;
  border-top: 0.24em solid currentColor;
}
.stu-kindselect option {
  font-size: 16px; font-weight: 500;
  color: var(--dsw-alias-label-primary, #111827);
  background: var(--dsw-alias-bg-base, #fff);
}
.stu-deskrule { height: 1px; margin: 2px 0 0; background: var(--dsw-alias-border-l2, rgba(127,127,127,.42)); }
.stu-deskfoot {
  display: flex; align-items: flex-end; justify-content: space-between; gap: 14px;
  margin-top: 13px;
}
.stu-desk .stu-note {
  margin: 0; max-width: 298px; font-size: 14px; line-height: 1.45;
  color: var(--dsw-alias-label-secondary, #6b7280);
}
.stu-desk .stu-primary {
  flex: none; height: 40px; padding: 0 20px; border-radius: 9px; font-size: 14px;
}
/* The desk's action stays legible while it waits for something to draft; the
   page-wide disabled rule keeps the rest of the page quieter. */
.stu-desk .stu-primary:disabled { opacity: .7; }
.stu-wallnote {
  position: absolute; right: 2%; top: 452px; z-index: 4; width: 246px;
  padding: 13px 14px 14px; box-sizing: border-box; transform: rotate(1.6deg);
  border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.24)); border-radius: 8px;
  background: var(--dsw-alias-bg-base, #fff);
  box-shadow: var(--stu-sheet-shadow);
}
.stu-wallnote b {
  display: block; font-size: 15px; font-weight: 700; letter-spacing: -.015em;
  color: var(--dsw-alias-label-primary, #111827);
}
.stu-wallnote span {
  display: block; margin-top: 6px; font-size: 14px; line-height: 1.45;
  color: var(--dsw-alias-label-secondary, #6b7280);
}
.stu-quick, .stu-recent { display: flex; flex-direction: column; }
.stu-quick .stu-sechead, .stu-recent .stu-sechead { flex-wrap: wrap; row-gap: 4px; }
.stu-quick h2, .stu-recent h2 {
  margin: 0; font-size: 15px; font-weight: 600; letter-spacing: -.005em;
  text-transform: none; color: var(--dsw-alias-label-primary, #111827);
}
.stu-qhint {
  margin: 4px 0 0; font-size: 14px; line-height: 1.45;
  color: var(--dsw-alias-label-secondary, #6b7280);
}
.stu-qcards {
  display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin-top: 12px;
}
.stu-qcard {
  margin: 0; display: flex; flex-direction: column; gap: 0; padding: 0;
  border: 0; background: transparent; color: inherit; font: inherit;
  text-align: left; cursor: pointer;
}
.stu-qcard:disabled { opacity: .6; cursor: default; }
.stu-qshot {
  position: relative; display: block; width: 100%; aspect-ratio: 16 / 10; overflow: hidden;
  border-radius: 10px; background: var(--dsw-alias-bg-layer-2, rgba(127,127,127,.10));
  border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.24));
  box-shadow: var(--stu-card-shadow);
}
.stu-qcard:hover .stu-qshot { border-color: var(--dsw-alias-border-l3, rgba(127,127,127,.5)); }
.stu-qcard:hover .stu-qtitle, .stu-qcard:focus-visible .stu-qtitle { text-decoration: underline; }
.stu-qshot img { display: block; width: 100%; height: 100%; object-fit: cover; }
.stu-qbody { display: flex; flex-direction: column; gap: 4px; padding: 9px 2px 0; }
.stu-qtitle { font-size: 15px; font-weight: 600; letter-spacing: -.01em; }
.stu-qtext { font-size: 14px; line-height: 1.45; color: var(--dsw-alias-label-secondary, #6b7280); }
.stu-rail {
  display: flex; align-items: center; justify-content: center; gap: 22px; flex-wrap: wrap;
  margin-top: 12px; padding: 24px 26px;
  border: 1px dashed var(--dsw-alias-border-l3, rgba(127,127,127,.5)); border-radius: 14px;
  background: var(--dsw-alias-card-fill, rgba(127,127,127,.04));
}
.stu-rail-full {
  display: block; padding: 14px; border-style: solid;
  border-color: var(--dsw-alias-border-l1, rgba(127,127,127,.24));
}
.stu-railwait {
  margin: 0; font-size: 14px; color: var(--dsw-alias-label-secondary, #6b7280);
}
.stu-railsheets { position: relative; flex: none; width: 88px; height: 56px; }
.stu-railsheets i {
  position: absolute; inset: 0; display: block; border-radius: 5px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(127,127,127,.5));
  background: var(--dsw-alias-bg-base, #fff);
}
.stu-railsheets i:nth-child(1) { transform: rotate(-7deg) translate(-5px, 3px); }
.stu-railsheets i:nth-child(2) { transform: rotate(0deg); }
.stu-railsheets i:nth-child(3) { transform: rotate(7deg) translate(5px, 3px); }
.stu-railsheets i::after {
  content: ""; position: absolute; left: 8px; right: 8px; top: 9px; height: 1px;
  background: var(--dsw-alias-border-l2, rgba(127,127,127,.42));
}
.stu-railcopy b {
  display: block; font-size: 16px; font-weight: 600; letter-spacing: -.01em;
  color: var(--dsw-alias-label-primary, #111827);
}
.stu-railcopy span {
  display: block; margin-top: 5px; font-size: 14px;
  color: var(--dsw-alias-label-secondary, #6b7280);
}
/* A narrower panel: the wall unwinds into a tidy grid, the desk goes on top. */
@media (max-width: 1180px) {
  .stu-wall {
    height: auto; overflow: visible; padding: 0 22px 4px;
    display: flex; flex-direction: column; gap: 16px;
  }
  .stu-wall::after { display: none; }
  .stu-sheets { position: static; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  /* A sheet stays its tag's containing block in the grid, or the labels
     escape to the band and pile up in its corner. */
  .stu-sheet {
    position: relative; left: auto; top: auto; width: auto; height: auto; transform: none;
  }
  .stu-desk { position: static; width: auto; transform: none; }
  .stu-wallnote {
    position: static; width: auto; max-width: 420px; transform: rotate(1.6deg);
    justify-self: start; align-self: center; margin: 0 0 0 4px;
  }
  .stu-qcards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 760px) {
  /* The room's door stacks: the title and its line, then the view tabs. */
  .stu-head { flex-direction: column; align-items: stretch; gap: 8px; }
  .stu-seg { align-self: flex-start; }
  .stu-sheets { grid-template-columns: minmax(0, 1fr); }
  /* On a phone-width panel nine full-width sheets push the composer's own
     quick starts two screens down; the five front sheets and the note are the
     glance, and the library is one click away. */
  .stu-sheets > .stu-sheet:nth-child(n+6) { display: none; }
  .stu-qcards { grid-template-columns: minmax(0, 1fr); }
  .stu-deskfoot { flex-direction: column; align-items: stretch; gap: 12px; }
  .stu-desk .stu-note { max-width: none; }
  .stu-desk .stu-primary { width: 100%; }
  .stu-wallnote { margin-left: 0; }
}
`;

    /** One stylesheet for the page, removed when the plugin unloads. */
    function injectStyles() {
      if (typeof document === 'undefined') return () => {};
      if (typeof document.querySelector === 'function' && document.querySelector(`style[${STYLE_ATTR}]`) !== null) {
        return () => {};
      }
      const tag = document.createElement('style');
      tag.setAttribute(STYLE_ATTR, '');
      tag.dataset.plugin = '@local/dsh-studio';
      tag.textContent = CSS;
      document.head.appendChild(tag);
      return () => {
        if (typeof tag.remove === 'function') tag.remove();
      };
    }

    /* ── the Host route ───────────────────────────────────────────────────── */

    async function call(relative) {
      const response = await fetch(new URL(relative, document.baseURI).toString(), {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const text = await response.text();
      let payload = null;
      try {
        payload = text ? JSON.parse(text) : null;
      } catch {
        /* non-JSON body */
      }
      if (!response.ok || payload?.ok === false) {
        throw new Error(payload?.error ?? `HTTP ${response.status}`);
      }
      return payload;
    }

    /* ── the brand kit ────────────────────────────────────────────────────── */

    /** Fill `{name}`-style placeholders in one locale string. */
    function format(template, values) {
      return String(template ?? '').replace(/\{(\w+)\}/g, (match, key) =>
        values && Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match,
      );
    }

    /*
     * WCAG contrast, mirrored from `store.js`'s `color.js`.
     *
     * The page bundle cannot import the Host half's module, so the ~15 lines are
     * repeated here on purpose. The selftest asserts both halves return the same
     * ratio for fixed pairs; if the maths drifts, that test fails.
     */
    function linearChannel(value) {
      const channel = value / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    }

    function contrastRatio(first, second) {
      const luminance = (hex) => {
        const match = /^#([0-9a-f]{6})$/i.exec(typeof hex === 'string' ? hex.trim() : '');
        if (!match) return null;
        const [r, g, b] = [0, 2, 4].map((at) => linearChannel(Number.parseInt(match[1].slice(at, at + 2), 16)));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const a = luminance(first);
      const b = luminance(second);
      if (a === null || b === null) return null;
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    }

    /** The AA threshold for normal text; the Host refuses a save below it. */
    const AA_NORMAL = 4.5;
    /** The Host's cap on swatches; the form disables Add rather than let Save refuse. */
    const MAX_SWATCHES = 8;

    /**
     * A typed hex colour, normalised: lowercase, a leading `#`, and the
     * three-digit shorthand expanded so `#abc` and `#AABBCC` both become
     * `#aabbcc`. Anything else is null, and the caller keeps the user's text
     * until it parses.
     * @param {string} text - what the person typed.
     * @returns {string|null} the six-digit hex, or null.
     */
    function normaliseHex(text) {
      const raw = String(text ?? '')
        .trim()
        .toLowerCase();
      if (!raw) return null;
      const withHash = raw.startsWith('#') ? raw : `#${raw}`;
      const short = /^#([0-9a-f]{3})$/.exec(withHash);
      if (short) return `#${[...short[1]].map((digit) => digit + digit).join('')}`;
      return /^#[0-9a-f]{6}$/.test(withHash) ? withHash : null;
    }

    /**
     * Every non-ground colour against every ground, for the live badges.
     * Same shape as the Host's report, so the form's badges and a saved kit's
     * report cannot mean different things.
     */
    function contrastReport(colors) {
      const list = Array.isArray(colors) ? colors.filter((color) => color && typeof color === 'object') : [];
      const grounds = list.filter((color) => color.role === 'ground');
      const rows = [];
      for (const color of list) {
        if (color.role === 'ground') continue;
        for (const ground of grounds) {
          const ratio = contrastRatio(color.hex, ground.hex);
          if (ratio === null) continue;
          rows.push({
            role: color.role,
            hex: color.hex,
            groundHex: ground.hex,
            ratio: Math.round(ratio * 100) / 100,
            aa: ratio >= AA_NORMAL,
          });
        }
      }
      return rows;
    }

    /* swatch data: the hex values a person edits, never CSS paints */
    const STARTER_SWATCHES = [
      { role: 'text', hex: '#1a1a1a' },
      { role: 'ground', hex: '#ffffff' },
    ];
    const NEW_SWATCH = { role: 'primary', hex: '#3b6ef6' };
    /* The native picker needs a valid value while a typed hex is incomplete. */
    const UNSET_SWATCH = '#000000';
    /* end swatch data */

    /**
     * A starter kit the form can open with when none is saved: readable body
     * text on white, so the first thing the person sees already passes the gate.
     */
    function starterKit() {
      return {
        name: '',
        colors: STARTER_SWATCHES.map((swatch) => ({ ...swatch })),
        fonts: { heading: '', body: '' },
        tone: '',
        logo: '',
      };
    }

    /** The one route, for both verbs. */
    function brandUrl() {
      const base = typeof document !== 'undefined' && document.baseURI ? document.baseURI : 'http://localhost/';
      return new URL('api/studio/brand', base).toString();
    }

    /** Ask for JSON and describe a failure as the sentence the Host wrote. */
    async function requestBrand(fetchImpl, init) {
      let response;
      try {
        response = await fetchImpl(brandUrl(), init);
      } catch {
        return { ok: false, error: 'Could not reach the server for the brand kit. Try again.' };
      }
      let payload = null;
      try {
        payload = await response.json();
      } catch {
        /* A non-JSON body keeps the HTTP sentence. */
      }
      if (!response.ok || payload?.ok === false) {
        return { ok: false, error: payload?.error ?? `The brand kit request failed (HTTP ${response.status}).` };
      }
      return { ok: true, payload };
    }

    /**
     * Read the saved kit.
     * @param {Function} fetchImpl - `fetch`, injected so the flow is testable.
     * @returns {Promise<{ok: boolean, kit?: object|null, report?: object[], error?: string}>} the outcome.
     */
    async function fetchBrand(fetchImpl = fetch) {
      const result = await requestBrand(fetchImpl, { credentials: 'same-origin', cache: 'no-store' });
      if (!result.ok) return result;
      return {
        ok: true,
        kit: result.payload?.kit ?? null,
        report: Array.isArray(result.payload?.report) ? result.payload.report : [],
      };
    }

    /**
     * Save the form's kit. The Host validates and gates it; a refusal is the
     * bare sentences naming each failing pair, ready to show one per line.
     * @param {Function} fetchImpl - `fetch`, injected so the flow is testable.
     * @param {object} kit - the form's draft.
     * @returns {Promise<{ok: boolean, kit?: object, report?: object[], error?: string}>} the outcome.
     */
    async function saveBrand(fetchImpl = fetch, kit) {
      const result = await requestBrand(fetchImpl, {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kit }),
      });
      if (!result.ok) return result;
      return {
        ok: true,
        kit: result.payload?.kit ?? null,
        report: Array.isArray(result.payload?.report) ? result.payload.report : [],
      };
    }

    /* ── drafting a new conversation ──────────────────────────────────────── */

    /*
     * These prompts are read by the person in the composer before they send, so
     * they are written the way a colleague would brief the studio: plain nouns,
     * no tool ids, no module tokens, and a worked example the person can
     * overwrite. They stay short enough to edit; the page fills the composer
     * and never sends.
     */

    /** The last line of every prompt: the draft is editable, nothing is sent yet. */
    const EDIT_HINT = 'This is a starting point — edit it before sending.';

    /** The gate, in one line: every prompt carries it, so the process never drifts. */
    const STUDIO_PROCESS =
      'Follow the studio process: offer three directions first, wait for me to pick one, then execute that direction.';

    /** A worked example, not a placeholder: the reader overwrites the words. */
    const TOPIC_EXAMPLE = {
      deck: 'Topic: a deck for our quarterly offsite',
      web: 'Topic: a landing page for our farmers market',
      motion: 'Topic: a short loop announcing our spring sale',
      infographic: 'Topic: an infographic about where our water goes',
    };

    /**
     * A plain noun for each kind of work, used to describe the task in the
     * prompt. The stored module token is never shown to the person reading it.
     */
    const MODULE_TASK = {
      deck: 'a deck',
      web: 'a landing page',
      motion: 'a motion loop',
      infographic: 'an infographic',
    };

    /**
     * The plain noun for each kind the sentence composer offers, used as the
     * task in the prompt. It is the same vocabulary as the options, kept beside
     * the other prompt text because the model reads it, not the person.
     */
    const KIND_TASK = {
      poster: 'a poster',
      social: 'a social set',
      website: 'a one-page website',
      deck: 'a deck',
      motion: 'a motion loop',
      infographic: 'an infographic',
    };

    /**
     * The one line a draft carries when a brand kit is saved, or '' when none is.
     *
     * It names the kit the way the person saved it and never a tool id or a hex
     * value: the model reads the kit at kickoff through the works tool, and the
     * person reading the composer sees an ordinary instruction.
     * @param {string} name - the saved kit's name, if any.
     * @returns {string} the line, or ''.
     */
    function brandPromptLine(name) {
      const kit = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim() : '';
      if (!kit) return '';
      return `Follow my saved brand kit (${kit}).`;
    }

    /**
     * The brief's paragraphs, the way the person wrote them.
     *
     * A blank line is a paragraph boundary; everything else — wrapped lines,
     * runs of spaces, trailing whitespace — collapses to one space inside its
     * paragraph, so pasted prose keeps its shape instead of becoming one wall
     * of text. A paragraph with no terminal punctuation is given a full stop
     * in the prompt, so an unedited send never runs into the next sentence.
     * @param {string} text - what the person typed or pasted.
     * @returns {string[]} the paragraphs, ready to join with a blank line.
     */
    function briefParagraphs(text) {
      const paragraphs = String(text ?? '')
        .split(/\r?\n[ \t]*\r?\n/)
        .map((part) => part.replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      // Each paragraph is a complete line in the prompt, so each gets a full
      // stop when the person left one off; one that has one is untouched.
      return paragraphs.map((part) => (/[.!?]$/.test(part) ? part : `${part}.`));
    }

    /**
     * A delivered brief as a prompt that reaches the studio skill.
     *
     * The user's words sit on their own line with a full stop, so a brief that
     * does not end in punctuation cannot run into the next sentence. The rest
     * says what to do and where the result goes in ordinary language.
     * @param {string} text - what the user typed.
     * @param {string} [brandName] - the saved kit's name, when one exists.
     * @returns {string} the prompt for the new conversation's composer.
     */
    function freeBrief(text, brandName) {
      const paragraphs = briefParagraphs(text);
      // The page only calls this with text, but an empty brief is refused here
      // too: a prompt with an empty task sentence is worse than no prompt.
      if (!paragraphs.length) return '';
      const sentence = paragraphs.join('\n\n');
      const brand = brandPromptLine(brandName);
      return [
        'Use the studio skill for this.',
        '',
        `The design task is: ${sentence}`,
        '',
        STUDIO_PROCESS,
        'When the design is ready, save it to my works.',
        ...(brand ? ['', brand] : []),
        '',
        EDIT_HINT,
      ].join('\n');
    }

    /**
     * The brief the sentence composer writes: the person names a kind of work
     * (or lets the studio choose) and says what it is about.
     *
     * `auto` is the free brief above, byte for byte, so a person who leaves the
     * choice alone gets exactly the prompt they got before. A named kind says
     * the noun up front and is otherwise the same shape: what to make, the
     * topic on its own line with a full stop, the process, where it goes, the
     * brand line when a kit is saved, and the edit hint. An empty topic builds
     * nothing, so this and the disabled Draft it agree about what a brief is.
     * @param {string} kind - 'auto' or one of the six template nouns.
     * @param {string} text - the topic the person wrote.
     * @param {string} [brandName] - the saved kit's name, when one exists.
     * @returns {string} the prompt for the new conversation's composer.
     */
    function briefFrom(kind, text, brandName) {
      const paragraphs = briefParagraphs(text);
      if (!paragraphs.length) return '';
      const picked = String(kind ?? '')
        .trim()
        .toLowerCase();
      const task = Object.prototype.hasOwnProperty.call(KIND_TASK, picked) ? KIND_TASK[picked] : '';
      // An unknown value is not a choice a person can make; the studio chooses
      // rather than dead-ending a brief that is otherwise ready to send.
      if (!task) return freeBrief(text, brandName);
      const sentence = paragraphs.join('\n\n');
      const brand = brandPromptLine(brandName);
      return [
        `Use the studio skill to make ${task}.`,
        '',
        `The design task is: ${sentence}`,
        '',
        STUDIO_PROCESS,
        'When the design is ready, save it to my works.',
        // A motion piece is a video, not a page the Studio can preview; say so
        // where the person is about to ask for one.
        ...(picked === 'motion' ? ['The finished piece arrives as a video in this conversation.'] : []),
        ...(brand ? ['', brand] : []),
        '',
        EDIT_HINT,
      ].join('\n');
    }

    /**
     * A quick start: the kind of work, the process, and a worked topic line.
     * @param {string} moduleId - deck, web, motion or infographic.
     * @param {string} [brandName] - the saved kit's name, when one exists.
     * @returns {string} the prompt, or '' for an unknown module.
     */
    function quickStart(moduleId, brandName) {
      const id = String(moduleId ?? '')
        .trim()
        .toLowerCase();
      const task = MODULE_TASK[id];
      if (!task) return '';
      const process = [
        STUDIO_PROCESS,
        'When the design is ready, save it to my works.',
      ];
      if (id === 'motion') {
        // A motion piece is a video, not a page the Studio can preview; say so
        // where the person is about to ask for one.
        process.push('The finished piece arrives as a video in this conversation.');
      }
      const brand = brandPromptLine(brandName);
      return [
        `Use the studio skill to make ${task}.`,
        '',
        process.join(' '),
        ...(brand ? ['', brand] : []),
        '',
        TOPIC_EXAMPLE[id],
        '',
        EDIT_HINT,
      ].join('\n');
    }

    /**
     * A new work in the visual language of an existing one. The reference is
     * named by title and theme rather than by path: the person reading it knows
     * the work by name, and the new conversation can find it in the library.
     * @param {object} work - the row the user selected.
     * @param {string} [brandName] - the saved kit's name, when one exists.
     * @returns {string} the prompt.
     */
    function makeLike(work, brandName) {
      const title = typeof work?.title === 'string' && work.title.trim() ? work.title.trim() : 'Untitled work';
      const theme =
        typeof work?.theme === 'string' && work.theme.trim() ? `'${work.theme.trim()}'` : 'not recorded';
      const task = MODULE_TASK[typeof work?.module === 'string' ? work.module.trim() : ''] ?? 'a design';
      const brand = brandPromptLine(brandName);
      return [
        'Use the studio skill.',
        '',
        `Find the work titled '${title}' in my works library (theme: ${theme}), read its file, and reuse its visual language.`,
        '',
        STUDIO_PROCESS,
        `When the design is ready, save it to my works as ${task}.`,
        ...(brand ? ['', brand] : []),
        '',
        'New content: a launch page for our autumn workshops',
        '',
        EDIT_HINT,
      ].join('\n');
    }

    /* ── the template gallery ─────────────────────────────────────────────── */

    /*
     * Six kinds of finished work and three multi-output workflows. Each card
     * pins one specimen sheet from the skill's curated library and one prompt
     * builder; Try it opens the built prompt through the same `startSession`
     * path as Draft it and never sends.
     *
     * The Host's allowlist lives in `specimens.js`. The page bundle cannot
     * import the Host's module, so the pins below are the browser half's copy;
     * the selftest asserts the two lists are equal, which keeps the page from
     * asking for a name the route would refuse.
     */
    const SPECIMENS = {
      poster: 'en/09-tanaka-geometric-poster.jpg',
      social: 'en/06-trading-cards.jpg',
      website: 'en/12-warm-editorial.jpg',
      deck: 'en/01-neo-swiss-billboard.jpg',
      motion: 'en/09-pixel-side-scroller.jpg',
      infographic: 'en/02-explanation-graphics.jpg',
      threeOutputs: 'en/07-feed-waterfall.jpg',
      coverMatrix: 'en/18-humanist-rounded-cards.jpg',
      deckArticle: 'en/17-editorial-longform.jpg',
    };

    /** The six template cards, in the order the page shows them. */
    const TEMPLATE_CARDS = [
      { id: 'poster', title: 'tplPoster', body: 'tplPosterBody', specimen: SPECIMENS.poster },
      { id: 'social', title: 'tplSocial', body: 'tplSocialBody', specimen: SPECIMENS.social },
      { id: 'website', title: 'tplWebsite', body: 'tplWebsiteBody', specimen: SPECIMENS.website },
      { id: 'deck', title: 'tplDeck', body: 'tplDeckBody', specimen: SPECIMENS.deck },
      { id: 'motion', title: 'tplMotion', body: 'tplMotionBody', specimen: SPECIMENS.motion },
      { id: 'infographic', title: 'tplInfographic', body: 'tplInfographicBody', specimen: SPECIMENS.infographic },
    ];

    /** The three workflows, shown in their own section below the templates. */
    const WORKFLOW_CARDS = [
      { id: 'threeOutputs', title: 'wfThreeOutputs', body: 'wfThreeOutputsBody', specimen: SPECIMENS.threeOutputs },
      { id: 'coverMatrix', title: 'wfCoverMatrix', body: 'wfCoverMatrixBody', specimen: SPECIMENS.coverMatrix },
      { id: 'deckArticle', title: 'wfDeckArticle', body: 'wfDeckArticleBody', specimen: SPECIMENS.deckArticle },
    ];

    /*
     * Home's four quick starts, in the order the page shows them: the module
     * each names, the one-line description the gallery already uses for that
     * kind of work, and the pinned sheet that card shows. They are the same
     * prefilled conversations the text chips opened; the sheet is the card.
     */
    const QUICK_STARTS = [
      { key: 'quickDeck', module: 'deck', body: 'tplDeckBody', specimen: SPECIMENS.deck },
      { key: 'quickWeb', module: 'web', body: 'tplWebsiteBody', specimen: SPECIMENS.website },
      { key: 'quickMotion', module: 'motion', body: 'tplMotionBody', specimen: SPECIMENS.motion },
      { key: 'quickInfographic', module: 'infographic', body: 'tplInfographicBody', specimen: SPECIMENS.infographic },
    ];

    /**
     * The nine sheets the wall hangs, in reading order, each with the class
     * that places it in the collage. The pins are the ones the gallery already
     * asks the Host for, so the wall adds no asset and no route.
     *
     * `tag` marks the four sheets the approved composition labels in its fixed
     * collage: the other five run off an edge, sit under a neighbour, or stand
     * behind the desk, where a tag would be clipped — the note beside the desk
     * captions the whole wall there. Every sheet renders its tag, and the
     * collapsed grid shows all of them.
     */
    const WALL_SHEETS = [
      { place: 'w1', specimen: SPECIMENS.social, tag: true },
      { place: 'w2', specimen: SPECIMENS.deck },
      { place: 'w3', specimen: SPECIMENS.motion, tag: true },
      { place: 'w4', specimen: SPECIMENS.coverMatrix },
      { place: 'w5', specimen: SPECIMENS.website, tag: true },
      { place: 'w6', specimen: SPECIMENS.infographic },
      { place: 'w7', specimen: SPECIMENS.threeOutputs },
      { place: 'w8', specimen: SPECIMENS.deckArticle, tag: true },
      { place: 'w9', specimen: SPECIMENS.poster },
    ];

    /**
     * The sentence composer's choices, in reading order: the studio's own
     * judgement first (so nothing has to be chosen), then the six kinds the
     * template gallery already names. The value is the stored kind; the label
     * is the noun with its article, because the sentence's lead supplies none
     * — "Create me a poster" and "Create me an infographic" are both right.
     */
    const KIND_OPTIONS = [
      { value: 'auto', label: 'optionAuto' },
      { value: 'poster', label: 'kindPoster' },
      { value: 'social', label: 'kindSocial' },
      { value: 'website', label: 'kindWebsite' },
      { value: 'deck', label: 'kindDeck' },
      { value: 'motion', label: 'kindMotion' },
      { value: 'infographic', label: 'kindInfographic' },
    ];

    /** What each template makes, and the worked example the person overwrites. */
    const TEMPLATE_PROMPTS = {
      poster: {
        task: 'a poster built around one strong visual',
        fill: ['Topic: our harvest fair', 'Key line: Saturday 9am to 2pm, at the community hall'],
      },
      social: {
        task: 'a social set in one theme: a tall feed card, a square share card and a wide header',
        fill: ['Topic: our autumn workshop series'],
      },
      website: {
        task: 'a one-page website that tells one story',
        fill: ['Subject: our community garden', 'Audience: neighbours who might join'],
      },
      deck: {
        task: 'a deck',
        fill: ['Topic: our quarterly offsite', 'Length: around 10 slides'],
      },
      motion: {
        task: 'a motion loop',
        fill: ['Topic: a short loop announcing our spring sale'],
        note: 'The finished piece arrives as a video in this conversation.',
      },
      infographic: {
        task: 'an infographic that explains one thing clearly',
        fill: ['Explain: where our water goes'],
      },
    };

    /** What each workflow makes, the one-theme rule, and its worked example. */
    const WORKFLOW_PROMPTS = {
      threeOutputs: {
        task: 'three pieces from one brief: a poster, a social set and a one-page website',
        rules: ['The theme must be identical across the three pieces.'],
        fill: ['Subject: our harvest festival'],
      },
      coverMatrix: {
        task: 'a set of covers in one theme: a wide header, a square share card and a feed cover',
        rules: ['Keep one theme and one set of key words across all three pieces.'],
        fill: ['Content: our winter programme'],
      },
      deckArticle: {
        task: 'a written article page from one of my decks',
        rules: ['Find the deck by the title I name in my works library, read it, and turn it into a written article page.'],
        fill: ['Deck: our offsite deck'],
        note: "If you can't find it, ask me which deck.",
      },
    };

    /** A result may be several pieces; the save line says so in the person's words. */
    const SAVE_EACH = 'Save each piece to my works when it is ready.';

    const hasKey = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

    /**
     * A template prompt: what to make, the process, where it goes, a worked
     * example the person overwrites, and the edit hint. A saved kit adds one
     * paragraph and nothing else.
     * @param {string} id - one of the six template ids.
     * @param {string} [brandName] - the saved kit's name, when one exists.
     * @returns {string} the prompt, or '' for an unknown id.
     */
    function templateBrief(id, brandName) {
      const key = String(id ?? '').trim();
      const entry = hasKey(TEMPLATE_PROMPTS, key) ? TEMPLATE_PROMPTS[key] : null;
      if (!entry) return '';
      const brand = brandPromptLine(brandName);
      const process = [STUDIO_PROCESS, SAVE_EACH];
      if (entry.note) process.push(entry.note);
      return [
        `Use the studio skill to make ${entry.task}.`,
        '',
        process.join(' '),
        ...(brand ? ['', brand] : []),
        '',
        ...entry.fill,
        '',
        EDIT_HINT,
      ].join('\n');
    }

    /**
     * A workflow prompt: several pieces from one brief, the shared-theme rule
     * stated plainly, a worked example, and the edit hint.
     * @param {string} id - one of the three workflow ids.
     * @param {string} [brandName] - the saved kit's name, when one exists.
     * @returns {string} the prompt, or '' for an unknown id.
     */
    function workflowBrief(id, brandName) {
      const key = String(id ?? '').trim();
      const entry = hasKey(WORKFLOW_PROMPTS, key) ? WORKFLOW_PROMPTS[key] : null;
      if (!entry) return '';
      const brand = brandPromptLine(brandName);
      return [
        `Use the studio skill to make ${entry.task}.`,
        '',
        [STUDIO_PROCESS, ...entry.rules, SAVE_EACH].join(' '),
        ...(brand ? ['', brand] : []),
        '',
        ...entry.fill,
        ...(entry.note ? ['', entry.note] : []),
        '',
        EDIT_HINT,
      ].join('\n');
    }

    /**
     * The Workspace service, or null.
     *
     * `uiWorkspace` is in this plugin's `inject`, so a profile without the
     * workspace client row parks the whole panel instead of reaching this
     * guard. The guard is belt-and-braces for a context whose service is
     * missing at apply time: the page then renders with drafting disabled and
     * says why, rather than throwing during registration.
     * @param {object} ctx - the plugin context.
     * @returns {object|null} the service.
     */
    function workspaceService(ctx) {
      if (!ctx) return null;
      let service = null;
      try {
        service = typeof ctx.get === 'function' ? ctx.get('uiWorkspace') : ctx.uiWorkspace;
      } catch {
        service = null;
      }
      return service && typeof service.startSession === 'function' ? service : null;
    }

    /**
     * Ask for a new conversation carrying `prompt`. Never sends: the composer
     * holds the text and the user presses send after reading it.
     * @param {object|null} service - the Workspace service.
     * @param {string} prompt - the built prompt.
     * @returns {boolean} whether a conversation was requested.
     */
    function startSessionFor(service, prompt) {
      const text = typeof prompt === 'string' ? prompt.trim() : '';
      if (!text) return false;
      if (!service || typeof service.startSession !== 'function') return false;
      service.startSession(undefined, { prompt: text, whenDraftExists: 'replace' });
      return true;
    }

    /**
     * Draft a free brief into a new conversation.
     * @param {object|null} service - the Workspace service.
     * @param {string} brief - what the user typed.
     * @param {string} [brandName] - the saved kit's name, when one exists.
     * @returns {boolean} whether a conversation was requested.
     */
    function draftBrief(service, brief, brandName) {
      const text = typeof brief === 'string' ? brief.trim() : '';
      if (!text) return false;
      return startSessionFor(service, freeBrief(text, brandName));
    }

    /**
     * Ask for a conversation and describe the outcome for the page.
     *
     * The message is friendly copy; a thrown exception's text goes into the
     * error row's title only, so the visible line stays readable.
     * @param {object|null} service - the Workspace service.
     * @param {string} prompt - the built prompt.
     * @param {(key: string) => string} t - the page translator.
     * @returns {{ok: boolean, error?: string, detail?: string}} the outcome.
     */
    function draftFrom(service, prompt, t) {
      if (!service) return { ok: false, error: t('draftUnavailable') };
      try {
        return startSessionFor(service, prompt) ? { ok: true } : { ok: false, error: t('draftUnavailable') };
      } catch (cause) {
        return { ok: false, error: t('draftFailed'), detail: String(cause?.message ?? cause) };
      }
    }

    /** The file name a download response asked for, or a safe fallback. */
    function filenameFromDisposition(header, fallback) {
      const match = /filename="([^"]+)"/.exec(typeof header === 'string' ? header : '');
      return match ? match[1] : fallback;
    }

    /**
     * Ask the export route for one file and hand back what to save.
     *
     * Failure is a sentence: the Host's JSON error is already written for the
     * person reading it, so it becomes the message rather than a stack. Pure
     * enough to test with a stub fetch — no DOM and no object URLs here.
     * @param {Function} fetchImpl - `fetch`.
     * @param {object} work - the row being exported.
     * @param {string} format - png or pdf.
     * @returns {Promise<{ok: boolean, blob?: Blob, filename?: string, error?: string}>} the outcome.
     */
    async function downloadExport(fetchImpl, work, format) {
      let response;
      try {
        response = await fetchImpl(exportUrl(work, format), { credentials: 'same-origin', cache: 'no-store' });
      } catch {
        return { ok: false, error: 'Could not reach the server for this export. Try again.' };
      }
      if (!response.ok) {
        let sentence = `Could not export this work (HTTP ${response.status}).`;
        try {
          const payload = await response.json();
          if (payload && typeof payload.error === 'string' && payload.error) sentence = payload.error;
        } catch {
          // A non-JSON body keeps the HTTP sentence.
        }
        return { ok: false, error: sentence };
      }
      try {
        const blob = await response.blob();
        const header = typeof response.headers?.get === 'function' ? response.headers.get('content-disposition') : '';
        return { ok: true, blob, filename: filenameFromDisposition(header, `studio-work.${format}`) };
      } catch {
        return { ok: false, error: 'The export arrived unreadable. Try again.' };
      }
    }

    /**
     * Check that the preview will load before the frame asks for it. An iframe
     * fires no error event for a 404 or 413, so the status has to come from a
     * request the page can read.
     * @param {Function} fetchImpl - `fetch`.
     * @param {object} work - the row being previewed.
     * @returns {Promise<{ok: boolean, error?: string|null}>} the outcome.
     */
    async function probePreview(fetchImpl, work) {
      try {
        const response = await fetchImpl(previewUrl(work), { credentials: 'same-origin', cache: 'no-store' });
        if (response.ok) return { ok: true };
        let error = null;
        try {
          const payload = await response.json();
          if (payload && typeof payload.error === 'string' && payload.error) error = payload.error;
        } catch {
          // The failed state still reads; the detail is optional.
        }
        return { ok: false, error };
      } catch {
        return { ok: false, error: null };
      }
    }

    /* ── small pieces ─────────────────────────────────────────────────────── */

    /** The newest few, for the Home strip; the Host already sorted them. */
    function recentWorks(works, limit = RECENT_LIMIT) {
      return (Array.isArray(works) ? works : []).slice(0, limit);
    }

    /** The Host's thumbnail route, or null when the work has no thumbnail. */
    function thumbUrl(work) {
      const name = typeof work?.thumb === 'string' ? work.thumb : '';
      if (!name) return null;
      const base = typeof document !== 'undefined' && document.baseURI ? document.baseURI : 'http://localhost/';
      return new URL(`api/studio/thumb?name=${encodeURIComponent(name)}`, base).toString();
    }

    /** The Host's specimen route for one pinned sheet, or null for no name. */
    function specimenUrl(name) {
      const file = typeof name === 'string' ? name.trim() : '';
      if (!file) return null;
      const base = typeof document !== 'undefined' && document.baseURI ? document.baseURI : 'http://localhost/';
      return new URL(`api/studio/specimen?name=${encodeURIComponent(file)}`, base).toString();
    }

    /** Whether this work's artifact is the kind the preview and export routes serve. */
    function isHtmlPath(value) {
      return typeof value === 'string' && value.toLowerCase().endsWith('.html');
    }

    /** The route that serves one work's HTML for the in-page overlay. */
    function previewUrl(work) {
      const id = typeof work?.id === 'string' ? work.id : '';
      const base = typeof document !== 'undefined' && document.baseURI ? document.baseURI : 'http://localhost/';
      return new URL(`api/studio/preview?id=${encodeURIComponent(id)}`, base).toString();
    }

    /**
     * The download route for one work. Only png and pdf exist; an unknown format
     * asks for png rather than building a URL the Host would refuse.
     */
    function exportUrl(work, format) {
      const id = typeof work?.id === 'string' ? work.id : '';
      const kind = format === 'pdf' ? 'pdf' : 'png';
      const base = typeof document !== 'undefined' && document.baseURI ? document.baseURI : 'http://localhost/';
      return new URL(`api/studio/export?id=${encodeURIComponent(id)}&format=${kind}`, base).toString();
    }

    /** `deck` reads as `Deck` in a tile caption. */
    function moduleName(value) {
      const text = typeof value === 'string' ? value : '';
      return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
    }

    /** A date the page can show, or nothing when the row is malformed. */
    function formatDay(iso) {
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) return '';
      return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
    }

    function StudioGlyph() {
      return h(
        'svg',
        { width: 18, height: 18, viewBox: '0 0 18 18', fill: 'none', 'aria-hidden': 'true' },
        h('rect', { x: 2.4, y: 2.4, width: 13.2, height: 13.2, rx: 3, stroke: 'currentColor', strokeWidth: 1.4 }),
        h('path', {
          d: 'M5.7 12.3 8.9 5.6l3.4 6.7',
          stroke: 'currentColor',
          strokeWidth: 1.4,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
      );
    }

    /** The picture placeholder a work without a thumbnail, or a missing specimen, shows. */
    function PictureGlyph() {
      return h(
        'svg',
        { width: 26, height: 26, viewBox: '0 0 24 24', fill: 'none' },
        h('rect', { x: 3, y: 4.5, width: 18, height: 15, rx: 2.5, stroke: 'currentColor', strokeWidth: 1.2 }),
        h('path', {
          d: 'M3.4 16.2 9 10.8l4.2 4.1 2.7-2.6 4.7 4.5',
          stroke: 'currentColor',
          strokeWidth: 1.2,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
        h('circle', { cx: 8.2, cy: 8.6, r: 1.3, stroke: 'currentColor', strokeWidth: 1.2 }),
      );
    }

    function Thumb({ work }) {
      const src = thumbUrl(work);
      return h(
        'span',
        { className: 'stu-thumb' },
        src
          ? h('img', { src, alt: '', loading: 'lazy' })
          : h('span', { className: 'stu-thumbph', 'aria-hidden': 'true' }, h(PictureGlyph)),
      );
    }

    /**
     * One specimen sheet from the Host's allowlisted route.
     *
     * If the image cannot load — the plugin was installed without the skill
     * assets, or the pinned file was removed — the card falls back to the same
     * placeholder a work without a thumbnail uses, rather than a broken-image
     * icon. The wall's sheets are above the fold and load eagerly; everything
     * below it waits, so opening Home does not pull thirteen images at once.
     */
    function Specimen({ name, t, loading = 'lazy' }) {
      const [failed, setFailed] = useState(false);
      const src = specimenUrl(name);
      if (!src || failed) {
        return h(
          'span',
          { className: 'stu-thumbph', role: 'img', 'aria-label': t('specimenFallback') },
          h(PictureGlyph),
        );
      }
      return h('img', { src, alt: '', loading, onError: () => setFailed(true) });
    }

    /**
     * One gallery card: a specimen, a plain title and description, and Try it.
     * Try it only opens a prefilled conversation; the page fills the composer
     * and the person still reads and sends.
     */
    function GalleryCard({ card, canDraft, onTry, t }) {
      const titleId = `stu-tpl-title-${card.id}`;
      return h(
        'article',
        { className: 'stu-card stu-tpl', 'aria-labelledby': titleId },
        h('span', { className: 'stu-shot' }, h(Specimen, { name: card.specimen, t })),
        h(
          'div',
          { className: 'stu-tplbody' },
          h('h3', { id: titleId }, t(card.title)),
          h('p', null, t(card.body)),
          h(
            'button',
            {
              type: 'button',
              className: 'stu-btn stu-primary stu-try',
              'aria-label': `${t('tryIt')}: ${t(card.title)}`,
              disabled: !canDraft,
              title: canDraft ? undefined : t('draftUnavailable'),
              onClick: () => onTry(card.id),
            },
            t('tryIt'),
          ),
        ),
      );
    }

    /**
     * The Templates view: the six single-piece kinds, then the three
     * multi-output workflows in their own bordered section. Everything here is
     * a prompt builder and a pinned image; the Host serves the images, and the
     * conversation is the same prefilled draft the rest of the page opens.
     */
    function TemplatesView({ canDraft, draftError, onTry, onWorkflow, t }) {
      return h(
        React.Fragment,
        null,
        h(
          'section',
          { className: 'stu-section', 'aria-labelledby': 'stu-templates-title' },
          h('h2', { id: 'stu-templates-title' }, t('templates')),
          h('p', { className: 'stu-hint' }, t('templatesIntro')),
          h('p', { className: 'stu-hint' }, t('draftNote')),
          canDraft ? null : h('p', { className: 'stu-hint' }, t('draftUnavailable')),
          h(
            'div',
            { className: 'stu-gallery' },
            ...TEMPLATE_CARDS.map((card) => h(GalleryCard, { key: card.id, card, canDraft, onTry, t })),
          ),
        ),
        h(
          'section',
          { className: 'stu-section stu-workflows', 'aria-labelledby': 'stu-workflows-title' },
          h('h2', { id: 'stu-workflows-title' }, t('workflows')),
          h('p', { className: 'stu-hint' }, t('workflowsIntro')),
          h(
            'div',
            { className: 'stu-gallery' },
            ...WORKFLOW_CARDS.map((card) => h(GalleryCard, { key: card.id, card, canDraft, onTry: onWorkflow, t })),
          ),
        ),
        draftError ? h(ErrorRow, { message: draftError.error, detail: draftError.detail, t }) : null,
      );
    }

    function WorkTile({ work, selected, onSelect, t }) {
      const meta = [moduleName(work.module), work.theme].filter(Boolean).join(' · ');
      return h(
        'button',
        {
          type: 'button',
          className: 'stu-tile',
          'aria-pressed': selected,
          onClick: () => onSelect(work),
        },
        h(Thumb, { work }),
        h(
          'span',
          { className: 'stu-tilebody' },
          h('span', { className: 'stu-tiletitle' }, work.title || t('untitled')),
          meta ? h('span', { className: 'stu-tilemeta' }, meta) : null,
        ),
      );
    }

    /**
     * The framed document, separated from the dialog so its three states are
     * plain data: checking the route, ready to frame, or failed with the Host's
     * sentence. An iframe reports no error for a 404/413, which is why the
     * overlay asks first.
     */
    function PreviewBody({ work, state, failure, onFailed, t }) {
      if (state === 'failed') {
        return h('p', { className: 'stu-hint', role: 'alert', title: failure ?? undefined }, t('previewFailed'));
      }
      if (state === 'checking') {
        return h('p', { className: 'stu-hint', role: 'status', 'aria-busy': true }, t('previewLoading'));
      }
      return h('iframe', {
        className: 'stu-frame',
        title: t('preview'),
        sandbox: 'allow-scripts',
        src: previewUrl(work),
        onError: onFailed,
      });
    }

    /**
     * The in-page preview: one dialog over the page, not a second window and not
     * a body-level portal. Escape closes it, focus moves in on open and back to
     * whatever opened it on close, Tab stays inside the dialog, and the framed
     * document is sandboxed to scripts so a delivered page cannot reach the Host
     * page around it.
     */
    function PreviewOverlay({ work, onClose, t }) {
      const dialog = useRef(null);
      const [state, setState] = useState('checking');
      const [failure, setFailure] = useState(null);

      /* The route is checked before the frame is pointed at it, so a missing,
         oversized or non-HTML work shows the failed state instead of a blank
         frame that never reports anything. */
      useEffect(() => {
        let alive = true;
        probePreview(fetch, work).then((result) => {
          if (!alive) return;
          if (result.ok) {
            setState('ready');
          } else {
            setFailure(result.error ?? null);
            setState('failed');
          }
        });
        return () => {
          alive = false;
        };
      }, [work]);

      useEffect(() => {
        const restore = typeof document !== 'undefined' ? document.activeElement : null;
        const node = dialog.current;
        if (node && typeof node.focus === 'function') node.focus();
        const onKey = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            onClose();
            return;
          }
          if (event.key !== 'Tab') return;
          const scope = dialog.current;
          if (!scope || typeof scope.querySelectorAll !== 'function') return;
          const focusables = [
            ...scope.querySelectorAll(
              'a[href], button:not([disabled]), textarea, input, select, iframe, [tabindex]:not([tabindex="-1"])',
            ),
          ];
          if (!focusables.length) return;
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          const active = typeof document !== 'undefined' ? document.activeElement : null;
          if (event.shiftKey && (active === first || active === scope)) {
            event.preventDefault();
            if (typeof last.focus === 'function') last.focus();
          } else if (!event.shiftKey && active === last) {
            event.preventDefault();
            if (typeof first.focus === 'function') first.focus();
          }
        };
        document.addEventListener('keydown', onKey);
        return () => {
          document.removeEventListener('keydown', onKey);
          if (restore && typeof restore.focus === 'function') restore.focus();
        };
      }, [onClose]);

      const title = work.title || t('untitled');
      return h(
        'div',
        { className: 'stu-overlay', role: 'presentation' },
        h(
          'div',
          {
            className: 'stu-dialog',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-label': `${t('preview')}: ${title}`,
            tabIndex: -1,
            ref: dialog,
          },
          h(
            'div',
            { className: 'stu-dialoghead' },
            h('h2', null, title),
            h('button', { type: 'button', className: 'stu-btn', onClick: onClose }, t('close')),
          ),
          h(
            'div',
            { className: 'stu-dialogbody' },
            h(PreviewBody, { work, state, failure, onFailed: () => setState('failed'), t }),
          ),
        ),
      );
    }

    /**
     * The selected work's details: preview, a new work in the same language,
     * exports, and the path. Errors from these actions render inside the panel,
     * where the buttons are, rather than at the top of the page.
     */
    function WorkDetail({ work, onClose, onPreview, workspace, canDraft, brandName, t }) {
      const [copyState, setCopyState] = useState('idle');
      const [exporting, setExporting] = useState(null);
      const [actionError, setActionError] = useState(null);
      const [exportError, setExportError] = useState(null);
      const panel = useRef(null);
      const downloadAnchor = useRef(null);
      /* Selecting a tile replaces the hint with this panel; focus it so a
         keyboard user hears what appeared instead of being left behind. */
      useEffect(() => {
        const node = panel.current;
        if (node && typeof node.focus === 'function') node.focus();
      }, []);
      const copyPath = useCallback(() => {
        const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : null;
        if (!clipboard || typeof clipboard.writeText !== 'function') {
          setCopyState('failed');
          return;
        }
        clipboard.writeText(work.path).then(
          () => setCopyState('copied'),
          () => setCopyState('failed'),
        );
      }, [work.path]);

      const makeLikeNow = useCallback(() => {
        if (!canDraft) return;
        const result = draftFrom(workspace, makeLike(work, brandName), t);
        setActionError(result.ok ? null : result);
      }, [canDraft, workspace, work, brandName, t]);

      /** Save a fetched blob through a hidden anchor that lives in this tree. */
      const saveDownload = useCallback((blob, filename) => {
        const anchor = downloadAnchor.current;
        if (!anchor || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return false;
        const href = URL.createObjectURL(blob);
        anchor.href = href;
        anchor.download = filename;
        if (typeof anchor.click === 'function') anchor.click();
        setTimeout(() => URL.revokeObjectURL(href), 1000);
        return true;
      }, []);

      const runExport = useCallback(
        async (format) => {
          if (exporting) return;
          setExportError(null);
          setActionError(null);
          setExporting(format);
          try {
            const result = await downloadExport(fetch, work, format);
            if (!result.ok) {
              setExportError({ error: result.error });
              return;
            }
            if (!saveDownload(result.blob, result.filename)) setExportError({ error: t('exportFailed') });
          } catch {
            setExportError({ error: t('exportFailed') });
          } finally {
            setExporting(null);
          }
        },
        [exporting, work, t, saveDownload],
      );

      const fact = (label, value) =>
        value ? h('div', { className: 'stu-fact', key: label }, h('dt', null, label), h('dd', null, value)) : null;

      /* The preview and export routes only serve HTML. A motion piece is a
         video, so those controls are absent rather than a row of dead buttons;
         the panel says where the file lives instead. */
      const canRender = isHtmlPath(work.path);

      return h(
        'section',
        { className: 'stu-detail', tabIndex: -1, ref: panel, 'aria-label': work.title || t('untitled') },
        h(
          'div',
          { className: 'stu-detailhead' },
          h('h2', null, work.title || t('untitled')),
          h('button', { type: 'button', className: 'stu-btn', onClick: onClose }, t('close')),
        ),
        h(
          'dl',
          { className: 'stu-facts' },
          fact(t('module'), moduleName(work.module)),
          fact(t('registered'), formatDay(work.createdAt)),
          fact(t('theme'), work.theme),
        ),
        h(
          'div',
          { className: 'stu-actions' },
          canRender
            ? h('button', { type: 'button', className: 'stu-btn stu-primary', onClick: () => onPreview(work) }, t('preview'))
            : null,
          h(
            'button',
            {
              type: 'button',
              className: 'stu-btn',
              disabled: !canDraft,
              title: canDraft ? undefined : t('draftUnavailable'),
              onClick: makeLikeNow,
            },
            t('makeLike'),
          ),
          canRender
            ? h(
                'button',
                { type: 'button', className: 'stu-btn', disabled: Boolean(exporting), onClick: () => runExport('png') },
                t('exportPng'),
              )
            : null,
          canRender
            ? h(
                'button',
                { type: 'button', className: 'stu-btn', disabled: Boolean(exporting), onClick: () => runExport('pdf') },
                t('exportPdf'),
              )
            : null,
        ),
        h('p', { className: 'stu-note' }, t('draftNote')),
        canRender ? null : h('p', { className: 'stu-note' }, t('nonHtmlNote')),
        exporting ? h('p', { className: 'stu-note', role: 'status', 'aria-busy': true }, t('exportPreparing')) : null,
        actionError ? h(ErrorRow, { message: actionError.error, detail: actionError.detail, t }) : null,
        exportError ? h(ErrorRow, { message: exportError.error, detail: exportError.detail, t }) : null,
        h(
          'div',
          { className: 'stu-pathrow' },
          h('span', { className: 'stu-label' }, t('path')),
          h('code', { className: 'stu-path' }, work.path),
          h('button', { type: 'button', className: 'stu-btn', onClick: copyPath }, copyState === 'copied' ? t('copied') : t('copyPath')),
        ),
        copyState === 'failed' ? h('p', { className: 'stu-hint' }, t('copyFailed')) : null,
        h('a', { ref: downloadAnchor, hidden: true, 'aria-hidden': 'true', tabIndex: -1 }),
      );
    }

    /** One inline error, as a sentence; `detail` is the technical text in the tooltip. */
    function ErrorRow({ message, detail, onRetry, t }) {
      return h(
        'div',
        { className: 'stu-error', role: 'alert', title: detail ?? undefined },
        h('span', null, message ?? t('loadFailed')),
        onRetry ? h('button', { type: 'button', onClick: onRetry }, t('retry')) : null,
      );
    }

    /* ── Brand ────────────────────────────────────────────────────────────── */

    /**
     * The saved kit as a form: name, role-tagged swatches, fonts, tone, logo.
     *
     * The draft is controlled by the page, so a save can update it with exactly
     * what the Host stored and a kit that arrives late still fills the form. The
     * live badges use the same contrast maths as the Host gate, which is the
     * point: the person sees the failing pair before they press Save, and the
     * Host still refuses it if they do.
     */
    function BrandView({ draft, onDraft, onSave, status, error, errors, saving, saved, hasKit, onRetry, t }) {
      const heading = useRef(null);
      /* This view replaces the page body when its tab is chosen; focusing the
         heading tells a keyboard or screen-reader user what just appeared. */
      useEffect(() => {
        if (status !== 'ready') return;
        const node = heading.current;
        if (node && typeof node.focus === 'function') node.focus();
      }, [status]);

      if (status === 'loading') return h('p', { className: 'stu-empty', role: 'status', 'aria-busy': true }, t('brandLoading'));
      if (status === 'error') return h(ErrorRow, { message: t('brandLoadFailed'), detail: error, onRetry, t });
      if (!draft) return h('p', { className: 'stu-empty' }, t('brandLoading'));

      const colors = Array.isArray(draft.colors) ? draft.colors : [];
      const pairs = contrastReport(colors);
      const name = String(draft.name ?? '');
      /* Design review blocked the machine sentence: the starter kit has no name,
         so Save stays off until the person writes one. */
      const canSave = !saving && name.trim().length > 0;
      const atLimit = colors.length >= MAX_SWATCHES;
      const update = (patch) => onDraft({ ...draft, ...patch });
      const setColor = (index, patch) =>
        onDraft({ ...draft, colors: colors.map((color, at) => (at === index ? { ...color, ...patch } : color)) });
      const removeColor = (index) => onDraft({ ...draft, colors: colors.filter((_, at) => at !== index) });
      const addColor = () => {
        const hasPrimary = colors.some((color) => color.role === 'primary');
        onDraft({ ...draft, colors: [...colors, { ...NEW_SWATCH, role: hasPrimary ? 'accent' : NEW_SWATCH.role }] });
      };
      const roleLabel = (role) => t({ primary: 'rolePrimary', accent: 'roleAccent', text: 'roleText', ground: 'roleGround' }[role] ?? 'roleText');
      const groundName = String(roleLabel('ground') ?? 'ground').toLowerCase();
      /* Text is gated, so its badge is a verdict. Primary and accent are not:
         they are usually fills, so their badge is advice and never red. */
      const pairClass = (pair) => {
        if (pair.role !== 'text') return 'stu-pair stu-pair-note';
        return pair.aa ? 'stu-pair stu-pair-ok' : 'stu-pair stu-pair-fail';
      };
      const pairVerdict = (pair) => {
        if (pair.role !== 'text') return pair.aa ? t('brandPairAdvisoryOk') : t('brandPairAdvisory');
        return pair.aa ? t('brandPairOk') : t('brandPairFail');
      };
      const alertLines = Array.isArray(errors) ? errors.filter(Boolean) : [];

      return h(
        'div',
        { className: 'stu-brandform' },
        h('h2', { className: 'stu-brandtitle', tabIndex: -1, ref: heading }, t('brandHeading')),
        h('p', { className: 'stu-hint' }, t('brandIntro')),
        hasKit ? null : h('p', { className: 'stu-hint' }, t('brandStarter')),
        h(
          'div',
          { className: 'stu-field' },
          h('label', { className: 'stu-label', htmlFor: 'stu-brand-name' }, t('brandName')),
          h('input', {
            id: 'stu-brand-name',
            className: 'stu-input',
            type: 'text',
            maxLength: 80,
            required: true,
            'aria-required': 'true',
            value: name,
            placeholder: t('brandNamePlaceholder'),
            onChange: (event) => update({ name: event.target.value }),
          }),
        ),
        h(
          'div',
          { className: 'stu-field' },
          h('span', { className: 'stu-label' }, t('brandColors')),
          h('p', { className: 'stu-hint' }, t('brandColorsHint')),
          h(
            'div',
            { className: 'stu-swatches' },
            ...colors.map((color, index) =>
              h(
                'div',
                { className: 'stu-swatch', key: `swatch-${index}` },
                h('input', {
                  type: 'color',
                  value: normaliseHex(color.hex) ?? UNSET_SWATCH,
                  'aria-label': format(t('brandColorPicker'), { role: roleLabel(color.role) }),
                  onChange: (event) => setColor(index, { hex: event.target.value }),
                }),
                h('input', {
                  type: 'text',
                  className: 'stu-input stu-swatchhex',
                  maxLength: 7,
                  spellCheck: false,
                  value: color.hex,
                  'aria-label': `${t('brandHex')} ${index + 1}`,
                  onChange: (event) => setColor(index, { hex: String(event.target.value).toLowerCase() }),
                  onBlur: (event) => {
                    /* A typed value is normalised when the field is left, so
                       `#abc` becomes the six digits the Host stores. */
                    const normalised = normaliseHex(event.target.value);
                    if (normalised) setColor(index, { hex: normalised });
                  },
                }),
                h('label', { className: 'stu-swatchlabel', htmlFor: `stu-brand-role-${index}` }, t('brandRole')),
                h(
                  'select',
                  {
                    id: `stu-brand-role-${index}`,
                    className: 'stu-select',
                    value: color.role,
                    onChange: (event) => setColor(index, { role: event.target.value }),
                  },
                  ...['primary', 'accent', 'text', 'ground'].map((role) =>
                    h('option', { value: role, key: role }, roleLabel(role)),
                  ),
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'stu-btn',
                    'aria-label': `${t('brandRemove')} ${index + 1}`,
                    onClick: () => removeColor(index),
                  },
                  t('brandRemove'),
                ),
              ),
            ),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'stu-chip',
              disabled: atLimit,
              title: atLimit ? t('brandUpToColors') : undefined,
              onClick: addColor,
            },
            t('brandAddColor'),
          ),
          h('p', { className: 'stu-hint' }, t('brandUpToColors')),
        ),
        h(
          'div',
          { className: 'stu-field' },
          h('span', { className: 'stu-label' }, t('brandContrast')),
          pairs.length
            ? h(
                'ul',
                { className: 'stu-pairs', role: 'status', 'aria-live': 'polite' },
                ...pairs.map((pair, index) =>
                  h(
                    'li',
                    { className: pairClass(pair), key: `pair-${index}`, title: t('brandPairAaTitle') },
                    `${format(t('brandPair'), {
                      role: roleLabel(pair.role),
                      hex: pair.hex,
                      ground: groundName,
                      groundHex: pair.groundHex,
                      ratio: pair.ratio.toFixed(1),
                    })} — ${pairVerdict(pair)}`,
                  ),
                ),
              )
            : h('p', { className: 'stu-hint', role: 'status', 'aria-live': 'polite' }, t('brandNeedPair')),
        ),
        h(
          'div',
          { className: 'stu-field' },
          h('span', { className: 'stu-label' }, t('brandFonts')),
          h(
            'div',
            { className: 'stu-fontrow' },
            h(
              'div',
              { className: 'stu-field' },
              h('label', { className: 'stu-label', htmlFor: 'stu-brand-font-heading' }, t('brandHeadingFont')),
              h('input', {
                id: 'stu-brand-font-heading',
                className: 'stu-input',
                type: 'text',
                maxLength: 60,
                value: draft.fonts?.heading ?? '',
                onChange: (event) => update({ fonts: { ...draft.fonts, heading: event.target.value } }),
              }),
            ),
            h(
              'div',
              { className: 'stu-field' },
              h('label', { className: 'stu-label', htmlFor: 'stu-brand-font-body' }, t('brandBodyFont')),
              h('input', {
                id: 'stu-brand-font-body',
                className: 'stu-input',
                type: 'text',
                maxLength: 60,
                value: draft.fonts?.body ?? '',
                onChange: (event) => update({ fonts: { ...draft.fonts, body: event.target.value } }),
              }),
            ),
          ),
          h('p', { className: 'stu-hint' }, t('brandFontHint')),
        ),
        h(
          'div',
          { className: 'stu-field' },
          h('label', { className: 'stu-label', htmlFor: 'stu-brand-tone' }, t('brandTone')),
          h('textarea', {
            id: 'stu-brand-tone',
            className: 'stu-area',
            rows: 3,
            maxLength: 400,
            placeholder: t('brandTonePlaceholder'),
            value: draft.tone ?? '',
            onChange: (event) => update({ tone: event.target.value }),
          }),
        ),
        h(
          'div',
          { className: 'stu-field' },
          h('label', { className: 'stu-label', htmlFor: 'stu-brand-logo' }, t('brandLogo')),
          h('input', {
            id: 'stu-brand-logo',
            className: 'stu-input',
            type: 'text',
            value: draft.logo ?? '',
            onChange: (event) => update({ logo: event.target.value }),
          }),
          h('p', { className: 'stu-hint' }, t('brandLogoHint')),
        ),
        ...alertLines.map((line, index) => h('p', { className: 'stu-alert', role: 'alert', key: `alert-${index}` }, line)),
        saved ? h('p', { className: 'stu-success', role: 'status' }, t('brandSaved')) : null,
        saving ? h('p', { className: 'stu-note', role: 'status', 'aria-live': 'polite' }, t('brandSaving')) : null,
        h(
          'div',
          { className: 'stu-composerfoot' },
          h(
            'button',
            {
              type: 'button',
              className: 'stu-primary',
              disabled: !canSave,
              'aria-busy': Boolean(saving),
              onClick: () => onSave(draft),
            },
            saving ? t('brandSaving') : t('brandSave'),
          ),
        ),
      );
    }

    /* ── Home ─────────────────────────────────────────────────────────────── */

    /*
     * Home is the studio's front room: the nine pinned sheets as a wall, the
     * brief composer standing in it as the one raised white plane, and the
     * honesty note pinned beside the desk. Nothing here invents an image or a
     * number — every sheet is a pinned sample from the style library, which is
     * what the note and the Sample tags say.
     */

    /**
     * One sheet on the wall: its pinned image, its place in the collage and its
     * Sample tag. The tag is rendered on every sheet; in the fixed wide
     * collage the five back sheets run past an edge or under a neighbour, so
     * CSS hides their tag there and the note beside the desk captions them
     * instead. In the collapsed grid every visible sheet keeps its own tag.
     */
    function WallSheet({ sheet, t }) {
      return h(
        'figure',
        { className: `stu-sheet stu-${sheet.place}` },
        h(Specimen, { name: sheet.specimen, t, loading: 'eager' }),
        h(
          'span',
          { className: sheet.tag ? 'stu-sample' : 'stu-sample stu-sample-back', 'aria-hidden': 'true' },
          t('sampleTag'),
        ),
      );
    }

    /**
     * One quick start as a specimen-backed card. It opens the same prefilled
     * conversation the old text chip did — the sheet is the card, not a
     * decorative thumbnail — and it still never sends.
     */
    function QuickCard({ item, canDraft, onQuick, t }) {
      return h(
        'button',
        {
          type: 'button',
          className: 'stu-qcard',
          disabled: !canDraft,
          title: canDraft ? undefined : t('draftUnavailable'),
          onClick: () => onQuick(item.module),
        },
        h(
          'span',
          { className: 'stu-qshot' },
          h(Specimen, { name: item.specimen, t, loading: 'lazy' }),
          h('span', { className: 'stu-sample', 'aria-hidden': 'true' }, t('sampleTag')),
        ),
        h(
          'span',
          { className: 'stu-qbody' },
          h('span', { className: 'stu-qtitle' }, t(item.key)),
          h('span', { className: 'stu-qtext' }, t(item.body)),
        ),
      );
    }

    /**
     * The composer is controlled by the page and never sends: `onDraft` asks for
     * a prefilled conversation, and the button says why it is off rather than
     * pretending to work when the Workspace service is missing.
     *
     * The display line is the sentence being written — "Create me [kind]
     * about", then the topic — so the person sees what the studio will be
     * asked for before they type. The select and the field carry their own
     * accessible names; the promise line keeps the id `stu-draft-note` so
     * Draft it stays described by it.
     */
    function HomeView({
      works,
      status,
      error,
      brief,
      onBrief,
      kind = 'auto',
      onKind = () => {},
      onDraft,
      canDraft,
      onQuick,
      onRetry,
      onOpenWork,
      onSeeAll,
      onSeeTemplates,
      brandName,
      onBrand,
      t,
    }) {
      const recents = recentWorks(works);
      const hasTopic = typeof brief === 'string' && brief.trim().length > 0;
      const ready = canDraft && hasTopic;
      const hasWorks = recents.length > 0;
      /* A choice the page cannot have made (a stale value) shows the studio's
         own option rather than an empty control or a wrong label. */
      const activeKind = KIND_OPTIONS.some((option) => option.value === kind) ? kind : 'auto';
      const activeKindLabel = KIND_OPTIONS.find((option) => option.value === activeKind).label;
      /*
       * The disabled state has to say why it is disabled: while the topic is
       * empty the note explains what to do, and the promise line returns as
       * soon as there are words to review. A page without the Workspace
       * service keeps its own reason, which is not about the topic at all.
       */
      const note = !canDraft ? t('draftUnavailable') : hasTopic ? t('draftNote') : t('aboutHint');
      return h(
        React.Fragment,
        null,
        h(
          'section',
          { className: 'stu-wall' },
          h(
            'div',
            { className: 'stu-desk', role: 'group', 'aria-label': t('composerLabel') },
            brandName
              ? h(
                  'button',
                  { type: 'button', className: 'stu-brandchip', title: t('brandChipTitle'), onClick: onBrand },
                  format(t('brandChip'), { name: brandName }),
                )
              : null,
            /*
             * The display line is the sentence the person is writing, not a
             * question about the page: "Create me [a deck] about", with the
             * field underneath continuing it. The chosen noun is drawn as
             * text and the real select lies transparent over it, so the
             * sentence is laid out at the width of the words rather than at
             * the width of the longest option. The select keeps the name, the
             * value and the keyboard; the visible words are its label.
             */
            h(
              'div',
              { className: 'stu-create' },
              h('span', { className: 'stu-create-word' }, t('createMeLead')),
              h(
                'span',
                { className: 'stu-kind' },
                h('span', { className: 'stu-kindlabel', 'aria-hidden': 'true' }, t(activeKindLabel)),
                h(
                  'select',
                  {
                    className: 'stu-kindselect',
                    'aria-label': t('kindLabel'),
                    value: activeKind,
                    onChange: (event) => onKind(event.target.value),
                  },
                  ...KIND_OPTIONS.map((option) =>
                    h('option', { key: option.value, value: option.value }, t(option.label)),
                  ),
                ),
              ),
              h('span', { className: 'stu-create-word' }, t('createMeMid')),
            ),
            h('textarea', {
              id: 'stu-brief',
              className: 'stu-brief',
              rows: 4,
              'aria-label': t('brief'),
              value: typeof brief === 'string' ? brief : '',
              placeholder: t('aboutPlaceholder'),
              onChange: (event) => onBrief(event.target.value),
            }),
            h('div', { className: 'stu-deskrule' }),
            h(
              'div',
              { className: 'stu-deskfoot' },
              h('p', { className: 'stu-note', id: 'stu-draft-note' }, note),
              h(
                'button',
                {
                  type: 'button',
                  className: 'stu-primary',
                  disabled: !ready,
                  'aria-describedby': 'stu-draft-note',
                  onClick: onDraft,
                },
                t('draft'),
              ),
            ),
          ),
          h(
            'div',
            { className: 'stu-sheets' },
            ...WALL_SHEETS.map((sheet) => h(WallSheet, { key: sheet.place, sheet, t })),
            /* The note lives in the wall's own container so the collapsed
               grid can pin it beside the last sheet instead of leaving a
               half-width hole and stranding the caption under the wall. */
            h(
              'aside',
              { className: 'stu-wallnote' },
              h('b', null, t('wallNoteTitle')),
              h('span', null, t('wallNoteBody')),
            ),
          ),
        ),
        h(
          'section',
          { className: 'stu-quick', 'aria-labelledby': 'stu-quick-title' },
          h(
            'div',
            { className: 'stu-sechead' },
            h(
              'div',
              null,
              h('h2', { id: 'stu-quick-title' }, t('quickStarts')),
              h('p', { className: 'stu-qhint' }, t('quickIntro')),
            ),
            h('button', { type: 'button', className: 'stu-link', onClick: onSeeTemplates }, t('seeTemplates')),
          ),
          h(
            'div',
            { className: 'stu-qcards' },
            ...QUICK_STARTS.map((item) => h(QuickCard, { key: item.key, item, canDraft, onQuick, t })),
          ),
        ),
        h(
          'section',
          { className: 'stu-recent', 'aria-labelledby': 'stu-recent-title' },
          h(
            'div',
            { className: 'stu-sechead' },
            h('h2', { id: 'stu-recent-title' }, t('recent')),
            hasWorks ? h('button', { type: 'button', className: 'stu-link', onClick: onSeeAll }, t('seeAll')) : null,
          ),
          status === 'error'
            ? h(ErrorRow, { message: t('loadFailed'), detail: error, onRetry, t })
            : h(
                'div',
                { className: hasWorks ? 'stu-rail stu-rail-full' : 'stu-rail' },
                status === 'loading'
                  ? h('p', { className: 'stu-railwait', role: 'status', 'aria-busy': true }, t('loading'))
                  : hasWorks
                    ? h(
                        'div',
                        { className: 'stu-recents' },
                        ...recents.map((work) => h(WorkTile, { key: work.id, work, selected: false, onSelect: onOpenWork, t })),
                      )
                    : h(
                        React.Fragment,
                        null,
                        h(
                          'div',
                          { className: 'stu-railsheets', 'aria-hidden': 'true' },
                          h('i'),
                          h('i'),
                          h('i'),
                        ),
                        h(
                          'div',
                          { className: 'stu-railcopy' },
                          h('b', null, t('emptyRecent')),
                          h('span', null, t('askInChat')),
                        ),
                      ),
              ),
        ),
      );
    }

    /* ── Works ────────────────────────────────────────────────────────────── */

    function WorksView({ works, status, error, selected, onSelect, onClose, onPreview, workspace, canDraft, brandName, onRetry, t }) {
      const current = works.find((work) => work.id === selected) ?? null;
      if (status === 'error') return h(ErrorRow, { message: t('loadFailed'), detail: error, onRetry, t });
      if (status === 'loading') return h('p', { className: 'stu-empty', role: 'status', 'aria-busy': true }, t('loading'));
      if (!works.length) {
        return h(
          'div',
          { className: 'stu-empty' },
          h('h2', null, t('emptyTitle')),
          h('p', null, t('emptyBody')),
          h('p', { className: 'stu-hint' }, t('askInChat')),
        );
      }
      return h(
        React.Fragment,
        null,
        /* The selected work leads: the panel is where focus lands, so it sits
           above the grid rather than below a wall of tiles. */
        current
          ? h(WorkDetail, { key: current.id, work: current, onClose, onPreview, workspace, canDraft, brandName, t })
          : h('p', { className: 'stu-hint' }, t('selectHint')),
        h(
          'div',
          { className: 'stu-grid' },
          ...works.map((work) =>
            h(WorkTile, {
              key: work.id,
              work,
              selected: work.id === selected,
              onSelect: (picked) => (picked.id === selected ? onClose() : onSelect(picked)),
              t,
            }),
          ),
        ),
      );
    }

    /* ── the page ─────────────────────────────────────────────────────────── */

    function StudioPage({ t, workspace }) {
      const [view, setView] = useState('home');
      const [works, setWorks] = useState([]);
      const [status, setStatus] = useState('loading');
      const [error, setError] = useState(null);
      const [reloadKey, setReloadKey] = useState(0);
      const [selected, setSelected] = useState(null);
      const [brief, setBrief] = useState('');
      /* The sentence composer's chosen kind; 'auto' lets the studio choose. */
      const [kind, setKind] = useState('auto');
      const [draftError, setDraftError] = useState(null);
      const [previewing, setPreviewing] = useState(null);
      const [brandName, setBrandName] = useState(null);
      const [brand, setBrand] = useState(null);
      const [brandStatus, setBrandStatus] = useState('idle');
      const [brandReloadKey, setBrandReloadKey] = useState(0);
      const [brandError, setBrandError] = useState(null);
      const [brandDraft, setBrandDraft] = useState(null);
      const [brandSaving, setBrandSaving] = useState(false);
      const [brandSaveError, setBrandSaveError] = useState(null);
      const [brandSaved, setBrandSaved] = useState(false);

      /* One read of the library, then a quiet re-read when the window comes
         back: a work delivered in chat while this page sits open appears
         without a remount. The quiet path never shows the list as loading and
         never replaces what is already on screen with an error. The payload's
         brandName is enough for Home's chip and the draft prompts; the full kit
         is read only when the Brand view opens. */
      useEffect(() => {
        let alive = true;
        const read = () => call('api/studio');
        const adopt = (payload) => {
          if (!alive) return;
          setWorks(Array.isArray(payload?.works) ? payload.works : []);
          setBrandName(typeof payload?.brandName === 'string' && payload.brandName ? payload.brandName : null);
          setError(null);
          setStatus('ready');
        };
        setStatus('loading');
        read()
          .then(adopt)
          .catch((cause) => {
            if (!alive) return;
            setError(String(cause?.message ?? cause));
            setStatus('error');
          });
        const refresh = () => {
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
          read().then(adopt, () => {
            /* A focus re-read that fails leaves the list that is already shown. */
          });
        };
        const listen = typeof window !== 'undefined' && typeof window.addEventListener === 'function';
        if (listen) {
          window.addEventListener('focus', refresh);
          document.addEventListener('visibilitychange', refresh);
        }
        return () => {
          alive = false;
          if (listen) {
            window.removeEventListener('focus', refresh);
            document.removeEventListener('visibilitychange', refresh);
          }
        };
      }, [reloadKey]);

      /* The kit is read every time Brand is opened (cheap, one small JSON) and
         again when Retry bumps the key. The deps deliberately leave out
         `brandStatus`: the effect sets that status itself, and depending on it
         would re-run the effect — cleaning up the fetch it just started — as
         soon as the status changed, so the answer would be discarded and the
         view would sit on "Reading…" for ever. This mirrors the works list's
         reload-key pattern. */
      useEffect(() => {
        if (view !== 'brand') return undefined;
        let alive = true;
        setBrandStatus('loading');
        fetchBrand(fetch).then(
          (result) => {
            if (!alive) return;
            if (!result.ok) {
              setBrandError(result.error ?? null);
              setBrandStatus('error');
              return;
            }
            setBrand({ kit: result.kit, report: result.report });
            setBrandDraft(result.kit ?? starterKit());
            setBrandError(null);
            setBrandStatus('ready');
          },
          (cause) => {
            if (!alive) return;
            setBrandError(String(cause?.message ?? cause));
            setBrandStatus('error');
          },
        );
        return () => {
          alive = false;
        };
      }, [view, brandReloadKey]);

      const retry = useCallback(() => setReloadKey((key) => key + 1), []);
      const retryBrand = useCallback(() => {
        setBrandError(null);
        setBrandReloadKey((key) => key + 1);
      }, []);
      const openWork = useCallback((work) => {
        setSelected(work.id);
        setView('works');
      }, []);
      const closeWork = useCallback(() => setSelected(null), []);

      /* Every "draft" here asks the Workspace service for a prefilled
         conversation. Nothing is sent, and a refusal is shown where the user
         is looking rather than replacing the page. A saved brand kit adds one
         plain line to each prompt, naming the kit and nothing technical. The
         work detail runs its own copy of this for Make one like this, so that
         error stays in the panel with the button. */
      const report = useCallback((result) => setDraftError(result.ok ? null : result), []);
      const draftNow = useCallback(() => {
        if (typeof brief !== 'string' || !brief.trim()) return;
        report(draftFrom(workspace, briefFrom(kind, brief, brandName), t));
      }, [workspace, brief, kind, brandName, t, report]);
      const quick = useCallback(
        (module) => report(draftFrom(workspace, quickStart(module, brandName), t)),
        [workspace, brandName, t, report],
      );
      /* A gallery card opens the same kind of prefilled conversation as the
         chips; the template and workflow builders differ only in what they ask
         the studio for. */
      const tryTemplate = useCallback(
        (id) => report(draftFrom(workspace, templateBrief(id, brandName), t)),
        [workspace, brandName, t, report],
      );
      const tryWorkflow = useCallback(
        (id) => report(draftFrom(workspace, workflowBrief(id, brandName), t)),
        [workspace, brandName, t, report],
      );
      const editBrand = useCallback((next) => {
        setBrandDraft(next);
        setBrandSaved(false);
        setBrandSaveError(null);
      }, []);
      const saveKit = useCallback(() => {
        if (!brandDraft || brandSaving) return;
        setBrandSaving(true);
        setBrandSaved(false);
        setBrandSaveError(null);
        saveBrand(fetch, brandDraft).then(
          (result) => {
            setBrandSaving(false);
            if (!result.ok) {
              setBrandSaveError(result.error ?? t('brandSaveFailed'));
              return;
            }
            setBrand({ kit: result.kit, report: result.report });
            if (result.kit) {
              setBrandDraft(result.kit);
              setBrandName(result.kit.name);
            }
            setBrandSaved(true);
          },
          (cause) => {
            setBrandSaving(false);
            setBrandSaveError(String(cause?.message ?? cause));
          },
        );
      }, [brandDraft, brandSaving, t]);
      const openPreview = useCallback((work) => setPreviewing(work.id), []);
      const closePreview = useCallback(() => setPreviewing(null), []);

      const current = works.find((work) => work.id === previewing) ?? null;
      const header = h(
        'header',
        { className: 'stu-head' },
        h(
          'div',
          null,
          h('h1', null, t('panel')),
          h('p', { className: 'stu-sub' }, t('subtitle')),
        ),
        h(
          'nav',
          { className: 'stu-seg', role: 'group', 'aria-label': t('views') },
          h('button', { type: 'button', 'aria-pressed': view === 'home', onClick: () => setView('home') }, t('home')),
          h(
            'button',
            { type: 'button', 'aria-pressed': view === 'works', onClick: () => setView('works') },
            t('works'),
            works.length ? h('span', { className: 'stu-count' }, String(works.length)) : null,
          ),
          h(
            'button',
            { type: 'button', 'aria-pressed': view === 'templates', onClick: () => setView('templates') },
            t('templates'),
          ),
          h('button', { type: 'button', 'aria-pressed': view === 'brand', onClick: () => setView('brand') }, t('brand')),
        ),
      );
      const body = h(
        'main',
        { className: 'stu-body' },
        view === 'home'
          ? h(HomeView, {
              works,
              status,
              error,
              brief,
              onBrief: setBrief,
              kind,
              onKind: setKind,
              onDraft: draftNow,
              canDraft: Boolean(workspace),
              onQuick: quick,
              onRetry: retry,
              onOpenWork: openWork,
              onSeeAll: () => setView('works'),
              onSeeTemplates: () => setView('templates'),
              brandName,
              onBrand: () => setView('brand'),
              t,
            })
          : view === 'templates'
            ? h(TemplatesView, {
                canDraft: Boolean(workspace),
                draftError,
                onTry: tryTemplate,
                onWorkflow: tryWorkflow,
                t,
              })
            : view === 'brand'
              ? h(BrandView, {
                  draft: brandDraft,
                  onDraft: editBrand,
                  onSave: saveKit,
                  status: brandStatus,
                  error: brandError,
                  errors: brandSaveError ? String(brandSaveError).split('\n').filter(Boolean) : [],
                  saving: brandSaving,
                  saved: brandSaved,
                  hasKit: Boolean(brand?.kit),
                  onRetry: retryBrand,
                  t,
                })
              : h(WorksView, {
                  works,
                  status,
                  error,
                  selected,
                  onSelect: openWork,
                  onClose: closeWork,
                  onPreview: openPreview,
                  workspace,
                  canDraft: Boolean(workspace),
                  brandName,
                  onRetry: retry,
                  t,
                }),
      );

      return h(
        'div',
        { className: 'stu-page' },
        ...[
          header,
          draftError && view !== 'templates'
            ? h(ErrorRow, { message: draftError.error, detail: draftError.detail, t })
            : null,
          body,
          current ? h(PreviewOverlay, { work: current, onClose: closePreview, t }) : null,
        ].filter(Boolean),
      );
    }

    /* ── registration ─────────────────────────────────────────────────────── */

    /** Register the panel entry, the page it selects, and the resources they need. */
    function apply(ctx) {
      ctx.effect(injectStyles, 'dsh-studio: styles');
      ctx.effect(() => ctx.locale.register(NS, { en }), 'dsh-studio: dictionaries');
      const t = ctx.locale.bind(NS);
      /* Declared in `inject`, so the loader parks this panel until the
         Workspace service exists. Reading it through the optional guard keeps
         registration from throwing in a context where it is absent anyway;
         the page then disables drafting and says so. */
      const workspace = workspaceService(ctx);

      ctx.slots.inject('sidebar.panellist', () =>
        ctx.slots.register(
          {
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 9,
            locale: NS,
            label: () => t('panel'),
          },
          StudioGlyph,
        ),
      );

      ctx.slots.inject('main', () =>
        ctx.slots.register(
          {
            name: 'main',
            key: PANEL_ID,
            locale: NS,
            inject: () => ({ t, workspace }),
          },
          StudioPage,
        ),
      );
    }

    return {
      inject: ['slots', 'locale', 'uiWorkspace'],
      apply,
      __logic: {
        recentWorks,
        thumbUrl,
        moduleName,
        formatDay,
        en,
        format,
        freeBrief,
        briefFrom,
        quickStart,
        makeLike,
        templateBrief,
        workflowBrief,
        brandPromptLine,
        startSessionFor,
        draftBrief,
        draftFrom,
        workspaceService,
        isHtmlPath,
        previewUrl,
        exportUrl,
        specimenUrl,
        filenameFromDisposition,
        downloadExport,
        probePreview,
        contrastRatio,
        contrastReport,
        normaliseHex,
        starterKit,
        fetchBrand,
        saveBrand,
        PreviewBody,
        PreviewOverlay,
        BrandView,
        TemplatesView,
        GalleryCard,
        Specimen,
        QuickCard,
        WallSheet,
        HomeView,
        WorkTile,
        WorkDetail,
        ErrorRow,
        quickStarts: QUICK_STARTS,
        kindOptions: KIND_OPTIONS,
        wallSheets: WALL_SHEETS,
        specimens: SPECIMENS,
        templateCards: TEMPLATE_CARDS,
        workflowCards: WORKFLOW_CARDS,
      },
    };
  },
});

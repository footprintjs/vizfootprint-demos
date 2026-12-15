// @vitest-environment node
/**
 * THE STEPPER RESPONDS TO BEING PRESSED, AND A MARK CAN BE PRESSED — the two
 * defects, asserted where a reader is.
 *
 * ── WHY IN A BROWSER, and it is the lesson rather than the feature ─────────
 * Both defects were invisible to a green suite. `tests/prot-stepper.test.tsx`
 * proved every fold, and on the built page pressing *Hot Spot Prediction* moved
 * the focused pane while `aria-current` and the accent bar stayed on stage 3.
 * And the interaction grammar was declared, tested and unreachable: the
 * cross-chain bar tile's marks are a few pixels wide, and Playwright REFUSED to
 * click one — a claim about what a reader can do has to be made where the
 * reader is.
 *
 * ── WHAT IT ASSERTS ─────────────────────────────────────────────────────────
 *   1. PRESS EVERY ONE OF THE SIX COLUMNS — the landed pair, the step that
 *      landed at the root and all three kinds of blocked — and `aria-current`
 *      plus the 3px bar land on the column that was pressed, every time.
 *   2. THE DISAGREEMENT LINE: on the focused card after a blocked press and
 *      after a stage-1 press, absent after a landed one.
 *   3. AND IT IS DERIVED, proved through two doors that are not the stepper: a
 *      seek from the record drawer (which moves BOTH facts, so the page says
 *      nothing — worth asserting) and then a rail tile's own promotion, which
 *      parts them and finds the same sentence.
 *   4. A MARK IN A RAIL TILE, PRESSED BY HAND, lands a selection. This is the
 *      assertion the suite could not make, and the reason the tile now says in
 *      its own voice how hard that press is.
 *   5. A CARD'S FACE IS A TITLE, A PICTURE AND ONE LINE OF FIGURES — no
 *      `How to read:` and no stage line above the picture, and both of them
 *      back on one press.
 *   6. THE RAMACHANDRAN'S DECLARED CROSSHAIR is drawn, over the whole of
 *      torsion space.
 *
 * ── HOW IT DRIVES THE BROWSER ───────────────────────────────────────────────
 * The library's own smoke pattern, as the other three prot smokes use it:
 * `playwright-core`, `VZF_CHROME` when it is set, the three ANGLE flags for the
 * WebGL context Mol* asks for on mount, and `tests/protSiteServer.ts` serving
 * the same `dist/site` the site test walks as files. Every gesture is the
 * gesture a reader makes — a press on a control found by its accessible name,
 * or a real pointer at a mark's own coordinates.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, type Browser, type Page } from 'playwright-core';
import { existsSync } from 'node:fs';
import { buildSiteIfMissing, startProtSite, type SiteHandle } from './protSiteServer.js';
import { EXAMPLE_ENTRY } from '../src/prot/archive.js';
import { CONSERVATION_VIEW, INTERFACE_VIEW, KNOWN_VIEW, RAMA_VIEW, SURFACE_VIEW } from '../src/prot/def.js';
import { PAIRS_ACT } from '../src/prot/analyses.js';
import { PROT_PLAN } from '../src/prot/plan.js';

/** An explicit browser, when the environment names one; unset ⇒ playwright-core launches the headless shell it installed. */
const CHROME = process.env['VZF_CHROME'];

/** The tighter of the two budgets the brief names — the one the author measured both defects at. */
const SIZE = { width: 1280, height: 800 } as const;

/** The opening of the sentence the page says when the focus and the cursor part company (`web/src/workbench/panel.ts` · `focusVsCursor`). */
const ELSEWHERE = 'You are looking at stage';

/** What one act's seek control is called in the record drawer (`web/src/protTrace.tsx` · `ActRow`). */
const seekLabel = (act: string): string => `seek the cursor to the commit act "${act}" landed`;

/** WHERE THE PAGE SAYS YOU ARE: the column carrying `aria-current`, the column carrying the 3px bar, and what is in the focus slot. */
const whereAmI = (page: Page): Promise<{ readonly current: readonly number[]; readonly bars: readonly number[]; readonly focus: string | null; readonly elsewhere: readonly string[] }> =>
  page.evaluate(() => {
    const items = [...document.querySelectorAll('nav ol li')];
    return {
      current: items.flatMap((li, i) => (li.getAttribute('aria-current') === 'step' ? [i + 1] : [])),
      // the accent bar is the column's own last aria-hidden span, 3px tall
      bars: items.flatMap((li, i) => {
        const last = [...li.children].filter((el) => el.getAttribute('aria-hidden') !== null).at(-1);
        return last !== undefined && (last as HTMLElement).style.height === '3px' ? [i + 1] : [];
      }),
      focus: document.querySelector('[data-chart][data-focused="true"]')?.getAttribute('data-chart') ?? null,
      elsewhere: [...document.querySelectorAll('[data-focused="true"] p[role="status"]')].map((p) => (p.textContent ?? '').trim()).filter((t) => t.startsWith('You are looking at stage')),
    };
  });

/**
 * SHUT THE RECORD DRAWER IF IT IS OPEN.
 *
 * It opens OVER the charts so the instrument does not re-lay-out under a reader
 * (`web/src/workbench/README.md`), which means an open drawer intercepts every
 * press on the desk behind it. The test that reaches an act's own seek control
 * has to open it, so every test after that one starts by shutting it — a real
 * reader's own gesture, the same control, and the drawer's `aria-expanded` is
 * what says whether it is needed.
 */
async function closeTheRecord(page: Page): Promise<void> {
  const bar = page.locator('button[aria-label^="open the record"]');
  if ((await bar.count()) === 0) return;
  if ((await bar.first().getAttribute('aria-expanded')) !== 'true') return;
  await bar.first().click();
  await page.waitForTimeout(400);
}

/** The commit line in the chrome — where the CURSOR is, which is a different fact and keeps its own voice. */
const commitLine = (page: Page): Promise<string> => page.evaluate(() => (document.querySelector('header')?.textContent ?? '').replace(/\s+/g, ' '));

describe.skipIf(CHROME !== undefined && !existsSync(CHROME))('the stepper responds to being pressed, and a mark can be pressed (real headless Chromium)', () => {
  let site: SiteHandle;
  let browser: Browser;
  let page: Page;
  const pageErrors: string[] = [];
  /** Say every number out loud: a green tick that printed nothing is what let both of these live. */
  const say = (line: string): void => console.log(line);

  beforeAll(async () => {
    say(`the built site: ${await buildSiteIfMissing()}`);
    site = await startProtSite();
    browser = await chromium.launch({
      ...(CHROME !== undefined ? { executablePath: CHROME } : {}),
      headless: true,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
    page = await browser.newPage({ viewport: { width: SIZE.width, height: SIZE.height } });
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    await page.goto(`${site.protUrl}?entry=${EXAMPLE_ENTRY}`);
    // the run has to finish before there is a focus or a cursor to move
    await page.waitForSelector(`[data-chart="${SURFACE_VIEW}"] circle.vzf-line-dot`, { timeout: 120_000 });
    // …and the panes have to settle: `ChartFrame` re-measures on a
    // ResizeObserver callback, so the first arrangement is not the last
    await page.waitForTimeout(2500);
  }, 300_000);

  afterAll(async () => {
    await browser?.close();
    await site?.close();
  });

  describe('DEFECT 1 — the bar and aria-current follow the stage you pressed, all six of them', () => {
    it('lands both marks on the column at rest, which is the stage the cursor stands in and the stage in the focus', async () => {
      const now = await whereAmI(page);
      say(`at rest: aria-current on ${now.current.join(',')} · bar under ${now.bars.join(',')} · ${String(now.focus)} in the focus`);
      expect(now.current).toEqual(now.bars);
      expect(now.focus).toBe(SURFACE_VIEW);
      // they AGREE here, so there is no disagreement line
      expect(now.elsewhere).toEqual([]);
    });

    /*
      ALL SIX, ONE PRESS EACH, in the plan's own order — and the three that
      cannot move the cursor are the reason this test exists. The control is
      found by its POSITION in the nav rather than by its name, because the two
      names differ by what a press MEANS (`workbench/steps.ts` · `seekLabelOf`
      / `showLabelOf` / `focusLabelOf`) and this test is about the mark.
    */
    for (const step of PROT_PLAN) {
      it(`marks column ${String(step.step)} — ${step.name} — when that column is pressed, and marks no other`, async () => {
        const control = page.locator(`nav ol li:nth-child(${String(step.step)}) button`);
        expect(await control.count(), `column ${String(step.step)} is not a control`).toBe(1);
        const named = (await control.getAttribute('aria-label')) ?? '';
        await control.click();
        await page.waitForTimeout(700);
        const now = await whereAmI(page);
        say(`  pressed ${String(step.step)} (${named.slice(0, 44)}…): aria-current ${now.current.join(',')} · bar ${now.bars.join(',')} · focus ${String(now.focus)}`);
        expect(now.current).toEqual([step.step]);
        expect(now.bars).toEqual([step.step]);
        // …and the press really did change the screen, which is the other half
        expect(now.focus).not.toBeNull();
      });
    }

    it('leaves the CURSOR’s own voice in the chrome, correct and visible through every one of those presses', async () => {
      // the last press was column 6, which lands no commit — so the cursor is
      // still standing where the last landed press put it, and the header says so
      const line = await commitLine(page);
      say(`  the chrome still says: ${(/as they stand at commit[^·]*/.exec(line) ?? ['(no commit line)'])[0]}`);
      expect(line).toContain('as they stand at commit');
      expect(line).toContain('185 rows');
    });
  });

  describe('DEFECT 1 — and when the two disagree, the page says so', () => {
    it('says it after a BLOCKED press, naming both stages', async () => {
      await page.locator('nav ol li:nth-child(5) button').click();
      await page.waitForTimeout(700);
      const now = await whereAmI(page);
      say(`  after pressing stage 5: “${now.elsewhere[0] ?? '(nothing)'}”`);
      expect(now.elsewhere).toHaveLength(1);
      expect(now.elsewhere[0]).toContain('You are looking at stage 5, Hot Spot Prediction');
      expect(now.elsewhere[0]).toContain('the cursor is standing in stage');
      expect(now.elsewhere[0]).toContain('every picture here is drawn where the cursor is');
    });

    it('says it after a STAGE 1 press too — the step ran, and it has no commit to seek to', async () => {
      await page.locator('nav ol li:nth-child(1) button').click();
      await page.waitForTimeout(700);
      const now = await whereAmI(page);
      say(`  after pressing stage 1: “${now.elsewhere[0] ?? '(nothing)'}”`);
      expect(now.elsewhere).toHaveLength(1);
      expect(now.elsewhere[0]).toContain('You are looking at stage 1, Structure Search');
    });

    it('says NOTHING after a LANDED press — the bar moved and so did the cursor, so there is nothing to announce', async () => {
      await page.locator('nav ol li:nth-child(3) button').click();
      await page.waitForSelector(`[data-chart="${SURFACE_VIEW}"][data-focused="true"] circle.vzf-line-dot`, { timeout: 30_000 });
      await page.waitForTimeout(700);
      const now = await whereAmI(page);
      say(`  after pressing stage 3: aria-current ${now.current.join(',')} and ${String(now.elsewhere.length)} disagreement lines`);
      expect(now.current).toEqual([3]);
      expect(now.elsewhere).toEqual([]);
      expect(await page.locator(`text=${ELSEWHERE}`).count()).toBe(0);
    });

    /*
      ── AND IT IS DERIVED, WHICH IS THE CLAIM THAT MATTERS ──────────────────
      The line must come from the two facts disagreeing and never from which
      button was pressed, so that it is right after a resize, a reload or a seek
      somebody made somewhere else. This proves it through TWO doors the stepper
      has nothing to do with: an act's own seek control inside the record
      drawer, and a rail tile's own promote control.

      ── AND THE ROUTE CHANGED WHEN THE CONSERVATION STAGE LANDED ───────────
      It used to seek to the FIRST act's commit, which put the cursor behind
      every stage's own commit — a stage's commit is its LAST act's — so the
      cursor stood in no stage at all while the focus still held a picture that
      belonged to one. That state is not reachable by a drawer seek any more:
      the first commit on the log is the conservation stage's, and that stage
      has exactly one act, so its commit IS its stage's. A seek to the pairs
      act now leaves the cursor standing in stage 2 and the focus follows it
      there — which is the page being RIGHT, and is worth asserting on the way
      past: a seek that moves both facts together has nothing to say.

      So the disagreement is reached by PROMOTING a tile whose stage is not the
      one the cursor is standing in. Still no press on the stepper, and still
      derived from the two facts.
    */
    it('is DERIVED: a seek from the record drawer moves BOTH facts, and a promotion parts them', async () => {
      const target = page.getByLabel(seekLabel(PAIRS_ACT), { exact: true });
      for (let tries = 0; tries < 6; tries += 1) {
        if ((await target.count()) > 0) break;
        const closed = page.locator('[aria-expanded="false"]');
        if ((await closed.count()) === 0) break;
        await closed.first().click();
      }
      expect(await target.count(), `no control on the page is called "${seekLabel(PAIRS_ACT)}"`).toBeGreaterThan(0);
      await target.first().click();
      // the re-read is a promise: the surface column steps back out of the table
      await page.waitForFunction((selector) => document.querySelectorAll(selector).length === 0, `[data-chart="${SURFACE_VIEW}"] circle.vzf-line-dot`, { timeout: 30_000 });
      await page.waitForTimeout(900);
      const seeked = await whereAmI(page);
      say(`  after a seek from the drawer: aria-current ${seeked.current.join(',')} · focus ${String(seeked.focus)} · “${seeked.elsewhere[0] ?? '(nothing)'}”`);
      // BOTH FACTS MOVED TOGETHER, so there is nothing to say: the cursor
      // stands in the conservation stage and the focus holds its picture
      expect(seeked.current).toEqual([2]);
      expect(seeked.current).toEqual(seeked.bars);
      expect(seeked.focus).toBe(CONSERVATION_VIEW);
      expect(seeked.elsewhere).toEqual([]);

      // …and now a door that is not the stepper parts them: promote the
      // backbone-angle tile, which belongs to the step that landed at the ROOT
      await closeTheRecord(page);
      const promote = page.locator(`[data-tile="true"][data-chart="${RAMA_VIEW}"] button[aria-label^="bring "]`);
      expect(await promote.count(), 'no promote control on the backbone-angle tile').toBeGreaterThan(0);
      await promote.first().click();
      await page.waitForTimeout(600);
      const now = await whereAmI(page);
      say(`  after promoting the backbone-angle tile: aria-current ${now.current.join(',')} · focus ${String(now.focus)} · “${now.elsewhere[0] ?? '(nothing)'}”`);
      expect(now.focus).toBe(RAMA_VIEW);
      expect(now.elsewhere).toHaveLength(1);
      expect(now.elsewhere[0]).toContain(ELSEWHERE);
      // NOBODY PRESSED THE STEPPER, and the page says which two parted company
      expect(now.elsewhere[0]).toContain('the cursor is standing in stage 2');
      // and the bar is under the column the FOCUS belongs to, which is the law
      expect(now.current).toEqual(now.bars);
      expect(now.current).toEqual([1]);
    }, 120_000);
  });

  /*
    ── DEFECT 3 — A PRESS PROMOTED THE RIGHT PANE AND THE PANE WAS BLANK ──────
    Measured on the served page: pressing step 6 moved the focus to stage 6's
    own chart, and the chart had NOTHING IN IT. Its height was the SURFACE
    stage's column, which lands last, so at the cursor the press seeks to — the
    stage's own commit — the height was not on the rows and every mark was
    dropped.

    Every assertion on this desk passed through it, including the two above,
    because each of them asked WHICH pane was promoted and none asked whether
    the pane had anything in it. So this presses all six columns the way a
    reader does and COUNTS THE MARKS in whatever comes up. The fold-level law
    is pinned in `tests/prot-progression.test.ts`; this is the same claim where
    a reader would meet it.
  */
  describe('DEFECT 3 — every press puts something on screen, and the marks are counted', () => {
    beforeAll(async () => {
      await closeTheRecord(page);
      // back to the head, so every stage's columns are on the rows again
      await page.locator('nav ol li:nth-child(3) button').click();
      await page.waitForTimeout(1200);
    });

    it('presses each of the six columns and finds marks in what it promoted — or a card of words, never an empty picture', async () => {
      for (let column = 1; column <= 6; column += 1) {
        const control = page.locator(`nav ol li:nth-child(${String(column)}) button`);
        expect(await control.count(), `column ${String(column)} is not a control`).toBe(1);
        await control.click();
        await page.waitForTimeout(1400);
        const promoted = await page.evaluate(() => {
          const pane = document.querySelector('[data-chart][data-focused="true"]');
          if (pane === null) return null;
          return {
            id: pane.getAttribute('data-chart') ?? '?',
            marks: pane.querySelectorAll('circle.vzf-line-dot, circle.vzf-dot, rect.vzf-barrect').length,
            rows: pane.querySelectorAll('tbody tr').length,
            // a WebGL viewer draws no marks at all, and a card of words draws none either
            canvas: pane.querySelectorAll('canvas').length,
            said: (pane.textContent ?? '').replace(/\s+/g, ' '),
          };
        });
        expect(promoted, `pressing column ${String(column)} promoted nothing`).not.toBeNull();
        say(`  column ${String(column)} → ${promoted!.id}: ${String(promoted!.marks)} marks, ${String(promoted!.rows)} rows, ${String(promoted!.canvas)} canvas`);
        /*
          THE ONE SENTENCE A WORKING DESK MAY NOT SHOW: the promoted pane's own
          refusal. A card of words for the step this build cannot perform is a
          different thing and is allowed — it IS its step's content.
        */
        expect(promoted!.said, `column ${String(column)} promoted a picture that says nothing landed`).not.toContain('nothing to draw yet');
        if (promoted!.id.startsWith('stage:')) continue;
        expect(
          promoted!.marks + promoted!.rows + promoted!.canvas,
          `column ${String(column)} promoted "${promoted!.id}" and it is EMPTY — the press worked and the reader was shown nothing`,
        ).toBeGreaterThan(0);
      }
      // …and stage 6's own chart really is the one step 6 promotes, with its
      // four named residues on it
      await page.locator('nav ol li:nth-child(6) button').click();
      await page.waitForTimeout(1200);
      const six = await page.evaluate((id) => document.querySelector(`[data-chart="${id}"][data-focused="true"]`)?.querySelectorAll('rect.vzf-barrect').length ?? -1, KNOWN_VIEW);
      say(`  and step 6 promotes stage 6's own chart with ${String(six)} marks`);
      expect(six).toBe(4);
      expect(pageErrors, `the page threw: ${pageErrors.join(' · ')}`).toEqual([]);
    }, 180_000);
  });

  describe('DEFECT 2 — a mark in a rail tile can be pressed, and the tile says how hard that is', () => {
    beforeAll(async () => {
      await closeTheRecord(page);
      // back to the head, so the interface column is on the rows again
      await page.locator('nav ol li:nth-child(4) button').click();
      await page.waitForTimeout(1200);
      // …and the interface bars into the RAIL rather than the focus
      await page.locator('nav ol li:nth-child(3) button').click();
      /*
        `state: 'attached'` AND NOT THE DEFAULT `'visible'`, and the reason is
        this very defect: the FIRST of the 185 bars is `A:1 (0)` — a real count
        of zero, drawn `height="0"` — so Playwright's visibility check never
        resolves on it. This hook fell into the trap the suite below documents
        before it was written this way, which is the best proof of it there is.
      */
      await page.waitForSelector(`[data-tile="true"][data-chart="${INTERFACE_VIEW}"] rect.vzf-barrect`, { state: 'attached', timeout: 60_000 });
      await page.waitForTimeout(1500);
    }, 120_000);

    it('says in the tile’s own voice that its marks are too thin to press, beside its own figures', async () => {
      const tile = page.locator(`[data-tile="true"][data-chart="${INTERFACE_VIEW}"]`);
      const said = (await tile.innerText()).replace(/\s+/g, ' ');
      say(`  the tile says: ${said.slice(0, 160)}`);
      expect(said).toContain('too thin to press');
      // THE FIGURES FIRST AND THE CLAUSE SECOND — the counts are the only
      // surviving copy of themselves, so the clause is what shortens
      expect(said.indexOf('bars')).toBeLessThan(said.indexOf('too thin to press'));
      // and it names a remedy that is TRUE: not "press it to pick in the focus",
      // which at 185 marks would be false there too
      expect(said).toContain('Tab picks one');
      expect(said).not.toContain('pick in the focus');
    });

    /*
      ── THE ASSERTION THE SUITE COULD NOT MAKE ──────────────────────────────
      A real pointer, at the mark's OWN coordinates, and the selection has to
      land. The mark is chosen by its height and not by its position: 167 of the
      185 residues touch no other chain, so their count is a real ZERO and an
      SVG rect of zero height has no area at all — `locator.first().click()` is
      what times out on this chart, reporting the target as not stable, and that
      is the measurement the tile's own clause is about.
    */
    it('LANDS A SELECTION when a bar is pressed with a real pointer, and names the residue it picked', async () => {
      const mark = await page.evaluate((selector) => {
        const host = document.querySelector(selector);
        if (host === null) return null;
        const rects = [...host.querySelectorAll('rect.vzf-barrect')] as SVGRectElement[];
        let best: SVGRectElement | null = null;
        let tallest = -1;
        for (const rect of rects) {
          const box = rect.getBoundingClientRect();
          if (box.height > tallest) {
            tallest = box.height;
            best = rect;
          }
        }
        if (best === null) return null;
        const box = best.getBoundingClientRect();
        const withArea = rects.filter((r) => r.getBoundingClientRect().height > 0).length;
        return { label: best.getAttribute('aria-label'), x: box.x + box.width / 2, y: box.y + box.height / 2, w: Math.round(box.width * 100) / 100, h: Math.round(box.height * 100) / 100, bars: rects.length, withArea };
      }, `[data-tile="true"][data-chart="${INTERFACE_VIEW}"]`);
      expect(mark).not.toBeNull();
      say(`  the tile draws ${String(mark!.bars)} bars, ${String(mark!.withArea)} of them with any area at all; the tallest is ${String(mark!.w)}×${String(mark!.h)}px and is "${String(mark!.label)}"`);
      // the measurement the clause is folded from: a target no pointer guideline
      // would accept, and most of them with no area whatsoever
      expect(mark!.w).toBeLessThan(24);
      expect(mark!.withArea).toBeLessThan(mark!.bars);

      await page.mouse.click(mark!.x, mark!.y);
      // the clause reaches the session and comes back as a chip a reader can clear
      await page.waitForSelector('button[aria-label^="clear the"]', { timeout: 30_000 });
      await page.waitForTimeout(800);
      const chips = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
      const residue = /select (\S+) \(/.exec(mark!.label ?? '')?.[1] ?? '';
      say(`  the press landed: the page now names the clause "${residue}" and offers a control to clear it`);
      expect(residue).not.toBe('');
      expect(chips).toContain(residue);
      expect(await page.locator('button[aria-label^="clear the"]').count()).toBeGreaterThan(0);
    }, 120_000);

    it('clears again, so the rest of this file is not reading a filtered desk', async () => {
      await page.locator('button[aria-label^="clear the"]').first().click();
      await page.waitForTimeout(1000);
      expect(await page.locator('button[aria-label^="clear the"]').count()).toBe(0);
    });
  });

  describe('a card’s face is a title, a picture and one line of figures', () => {
    beforeAll(async () => {
      await closeTheRecord(page);
    }, 60_000);

    it('puts no how-to-read line and no stage line above the picture, on the focus or on a tile', async () => {
      const words = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
      expect(words).not.toContain('How to read:');
      // the stage attribution came off every footer with them — one owner per
      // question, and the stepper is the owner now
      expect(words).not.toContain('Stage 3 · Structure Analysis');
      // …and the FIGURES are all still there: the counts are the only surviving
      // copy of themselves on this desk
      for (const count of ['185 residues', 'residues plotted', 'cross-chain']) expect(words, `the page no longer states "${count}"`).toContain(count);
      say(`  no prose above a picture, and the counts are still on the cards`);
    });

    it('gives both sentences back on one press, whole', async () => {
      const note = page.locator('[data-chart][data-focused="true"] button[aria-label^="the full note"]');
      expect(await note.count()).toBeGreaterThan(0);
      await note.first().click();
      await page.waitForTimeout(500);
      const opened = (await page.locator('[data-chart][data-focused="true"]').innerText()).replace(/\s+/g, ' ');
      expect(opened).toContain('How to read:');
      expect(opened).toContain('STAGE');
      say(`  and on the press: ${(/How to read:[^·]*/.exec(opened) ?? ['?'])[0].slice(0, 90)}`);
      await note.first().click();
      await page.waitForTimeout(300);
    }, 120_000);
  });

  describe('the Ramachandran draws the crosshair it DECLARES, over the whole of torsion space', () => {
    it('draws two zero lines and runs both axes −180 to 180', async () => {
      await page.locator(`[data-tile="true"][data-chart="${RAMA_VIEW}"] button`).first().click();
      await page.waitForSelector(`[data-chart="${RAMA_VIEW}"][data-focused="true"] circle.vzf-dot`, { timeout: 30_000 });
      await page.waitForTimeout(1200);
      const drawn = await page.evaluate((selector) => {
        const host = document.querySelector(selector);
        if (host === null) return null;
        const axis = (orient: 'bottom' | 'left') => {
          const part = host.querySelector(`.vzf-axis-part[data-axis-orient="${orient}"]`);
          const line = part?.querySelector<SVGLineElement>(':scope > line.vzf-axis');
          if (!part || !line) throw new Error(`Missing ${orient} axis`);
          const horizontal = orient === 'bottom';
          return {
            lo: horizontal ? line.x1.baseVal.value : line.y2.baseVal.value,
            hi: horizontal ? line.x2.baseVal.value : line.y1.baseVal.value,
            ticks: [...part.querySelectorAll<SVGLineElement>(':scope > g > line.vzf-axis')].map((tick) => ({
              label: tick.parentElement?.querySelector('text.vzf-tick')?.textContent,
              position: horizontal ? tick.x1.baseVal.value : tick.y1.baseVal.value,
            })),
          };
        };
        return {
          x: axis('bottom'), y: axis('left'),
          guides: [...host.querySelectorAll<SVGLineElement>('line.vzf-zero')].map((line) => ({
            x1: line.x1.baseVal.value, x2: line.x2.baseVal.value,
            y1: line.y1.baseVal.value, y2: line.y2.baseVal.value,
          })),
          dots: host.querySelectorAll('circle.vzf-dot').length,
        };
      }, `[data-chart="${RAMA_VIEW}"][data-focused="true"]`);
      if (!drawn) throw new Error('Missing focused Ramachandran plot');
      const { x, y, dots, guides } = drawn;
      say(`  the backbone-angle plot: ${String(guides.length)} zero lines, ${String(dots)} dots, ticks ${[...x.ticks, ...y.ticks].map((tick) => tick.label).join('/')}`);
      expect(guides).toHaveLength(2);
      expect(dots).toBeGreaterThan(100);
      expect(x.hi).toBeGreaterThan(x.lo);
      expect(y.hi).toBeLessThan(y.lo);
      // Viz 8 draws round interior ticks. Check the declared ±180° limits
      // by projecting each tick onto the full span of its rendered axis.
      for (const { lo, hi, ticks } of [x, y]) {
        expect(ticks.map((tick) => tick.label)).toEqual(['-100', '0', '100']);
        for (const tick of ticks) {
          expect(tick.position).toBeCloseTo(lo + ((Number(tick.label) + 180) / 360) * (hi - lo), 2);
        }
      }
      const midX = (x.lo + x.hi) / 2;
      const midY = (y.lo + y.hi) / 2;
      expect(guides).toEqual(expect.arrayContaining([
        { x1: midX, x2: midX, y1: y.hi, y2: y.lo },
        { x1: x.lo, x2: x.hi, y1: midY, y2: midY },
      ]));
    }, 120_000);
  });

  it('threw nothing while doing any of it', () => {
    expect(pageErrors).toEqual([]);
  });
});

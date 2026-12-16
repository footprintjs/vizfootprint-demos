/**
 * THE PROTEIN WORKBENCH — the composition, and the only file that knows all
 * four layers exist.
 *
 * ── THE FOUR LAYERS, and the reason they are apart ─────────────────────────
 * The author's ruling for this desk: *design this space as theme separate,
 * components separate, business logic, data logic separate. Don't tangle these
 * — make it reusable.* So:
 *
 *   1. THEME       `./workbench/theme.css` + `./workbench/tokens.ts` — every
 *                  colour, radius, shadow and font family, once.
 *   2. COMPONENTS  `./workbench/Chrome.tsx`, `Stepper.tsx`, `StagePanel.tsx`,
 *                  `ChartCard.tsx`, `Search.tsx` — props in, markup out. None
 *                  of them imports the session, a hook that reads it, `fetch`,
 *                  or anything from `src/prot/`.
 *   3. BUSINESS    `./workbench/bands.ts`, `steps.ts`, `panel.ts`,
 *                  `charts.ts`, `results.ts`, and `./protStages.ts` which was
 *                  already this — pure functions from the run to the props.
 *   4. DATA        `./protRows.ts`, `./protProjection.tsx` and
 *                  `src/prot/session.ts` — the only code here that touches the
 *                  session.
 *
 * THIS file is the wiring 4 → 3 → 2, and nothing else. `tests/prot-layers.test.ts`
 * reads every module in `./workbench/` and fails if a component reaches the
 * data layer — because a component that takes only props can later move into
 * `vizfootprint-ui` and serve every desk, and one that reaches into a session
 * can never move.
 *
 * ── WHY NOT `vizfootprint-studio/desk` ─────────────────────────────────────
 * The other three demos wear the packaged `Desk`, and should: it is a whole
 * provenance cockpit for one line of wiring. This page is TOOL-DRIVEN UI — a
 * search box, a numbered stage stepper across the top, the dashboard centred
 * with the stage in action focused — and that layout cannot be expressed inside
 * a desk whose top strip is the time bar and whose arrangement comes from the
 * session's own layout fold. So this page composes the PARTS a desk is made of,
 * every one of them the library's own: `ChartFrame`, `SelectionChips`,
 * `SavedSelections`, `CommitLog`, `GapsPanel`, `Sheet`, `ProseText`.
 *
 * ── TWO DISCIPLINES, kept ──────────────────────────────────────────────────
 *   1. **ONE session view.** Every piece here reads the `SessionView` the page
 *      made. A second source of truth is how a desk starts lying.
 *   2. **NOTHING IS DROPPED SILENTLY.** The packaged desk shows a reader more
 *      than this page does, and {@link NotHere} names every piece of it in the
 *      page's own words.
 *
 * ── AND THE FOCUS IS DERIVED, never hand-wired ─────────────────────────────
 * When the cursor sits at a stage, the charts THAT STAGE PRODUCED are the hero
 * and the rest recede. That set is an intersection of two things the session
 * already carries — what the stage's acts landed and what each view binds — and
 * `./protStages.ts` · `chartsOfStage` computes it. The layout FOLLOWS it, so
 * moving the stepper moves the big card and no card is hard-coded as the big
 * one.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ChartFrame,
  CommitLog,
  GapsPanel,
  ProseText,
  SavedSelections,
  SelectionChips,
  Sheet,
  framePad,
  sessionSheetData,
  useSessionView,
  type SessionView,
  type SheetSessionLike,
  cellOrderFromLayoutValue,
} from 'vizfootprint-ui';
import type { EntryCredit, ProtCounts } from '../../src/prot/etl.js';
import type { ActOutcome, ProtRun } from '../../src/prot/orchestrator.js';
import { STRUCTURE_VIEW } from '../../src/prot/def.js';
// STAGE 5's COLUMN — the composition asks what the 3D view's colour channel is
// bound to, and the one module that owns the name answers.
import { HOTSPOT_RANK_COLUMN } from '../../src/prot/hotspots.js';
import { AXIS_ROOM, useProtCells, type ProtCell, type ProtDeskData } from './protCells.js';
import { useProtProjection } from './protProjection.js';
import { ActRow, RunNarrative, narrativeTitle } from './protTrace.js';
import { actColumnsOf, chartsOfStage, stageAtCursor, stepperStages, type HostSteps, type StepperStage } from './protStages.js';
import { Count, Disclosure, RecordDrawer, RegionDivider, WorkbenchHeader, type DividerAction } from './workbench/Chrome.js';
import { BlockedGroup, ChartCard, ChartTile, PaneHome, Recommendation, ViewerBox, type ArrangeHandle } from './workbench/ChartCard.js';
import {
  ARRANGEMENT_PROP,
  ARRANGEMENT_SCOPE,
  arrangePanes,
  arrangementSaid,
  defaultPaneOrder,
  dropLabel,
  heldLabel,
  heldSaid,
  homeSaid,
  pickUpLabel,
  slotsOf,
  stripSlots,
  swapPanes,
} from './workbench/arrangement.js';
import { BootLog, type BootStepView } from './workbench/BootReport.js';
import { StageStepper } from './workbench/Stepper.js';
import { methodLine } from './workbench/bands.js';
import {
  DIVIDER_HINT,
  DIVIDER_LABEL,
  DIVIDER_TRACK,
  SPLIT_DEFAULT,
  SPLIT_STORAGE_KEY,
  byPlanStep,
  chainChips,
  clampShare,
  columnTracks,
  dividerFloors,
  dividerValues,
  markFloor,
  narrowingSaid,
  parseSplit,
  promoteCardLabel,
  promoteChartLabel,
  reachClause,
  REGION_PAD,
  rowTracks,
  serialiseSplit,
  shapeOfView,
  shareAfterStep,
  shareAtEdge,
  shareAtPointer,
  splitByFocus,
  stageOfChart,
  stopSentence,
  trackPx,
  type DividerId,
  type RegionSplit,
  type SplitStop,
} from './workbench/charts.js';
import { emptyFocusSaid, focusVsCursor, paintLabelOf, railCards, rankingVsCursor, retryLabelOf, stageWords, type BlockedCard, type HotspotCardInput } from './workbench/panel.js';
import { STEPPER_LABEL, actsLabelOf, stepViews } from './workbench/steps.js';
import { useWorkbenchInk } from './workbench/tokens.js';

export interface ProtDeskProps {
  /** THE one session view — made by the page, read by every piece below. */
  readonly view: SessionView;
  /** Everything the cells draw from (`./protCells.tsx` · `ProtDeskData`). */
  readonly data: ProtDeskData;
  /** The finished run, or `null` while its stages are still dispatching. */
  readonly run: ProtRun | null;
  /** The acts that have come back so far, in dispatch order — the run's own once it has finished. */
  readonly outcomes: readonly ActOutcome[];
  /** The def's own data checks plus this surface's problems — shown, never counted and hidden. */
  readonly checks: readonly string[];
  /**
   * The session the SHEET reads — the same one the view is over, read
   * structurally (`vizfootprint-ui` · `SheetSessionLike`: three methods).
   *
   * The port is built HERE and memoised, rather than handed in as a factory: a
   * `SheetData` whose identity changed every render would empty the grid's own
   * block cache on every paint, and the page cannot memoise an inline arrow.
   */
  readonly session: SheetSessionLike;
  /** The table the sheet shows. */
  readonly table: string;
  /**
   * WHICH COMMIT THE PICTURES ARE DRAWN AT, in the page's own words — and
   * whether that line is QUIET.
   *
   * A quiet line is a plain statement of where the cursor is standing, and it
   * goes into the panel's fold with the rest of the long prose. A LOUD one is
   * a refused read or a read in flight: the pictures below are then falling
   * back to the file's own columns, or are still the previous cursor's, and a
   * page that folded that away would be showing the parse and calling it the
   * record. So the page says which it is and the panel obeys.
   */
  readonly rowsNote: { readonly line: ReactNode; readonly quiet: boolean };
  /**
   * WHAT THE PAGE IS CALLED (`src/prot/def.ts` · `PROT_WORDS.name`) — the
   * header's first slot. A name is not data about the run.
   */
  readonly name: string;
  /**
   * THE DESK'S CLAIM ABOUT ITSELF (`PROT_WORDS.title`) — a sentence, and a
   * different kind of word from the name. It rides the panel's fold, where a
   * reader meets it once rather than in the slot a name belongs in.
   */
  readonly claim: string;
  /** The entry's credit, read out of its own header records — the header band's whole content. */
  readonly credit: EntryCredit;
  /** What the parse counted — the facts strip's residues and chains. */
  readonly counts: ProtCounts;
  /**
   * WHAT THE PAGE ADDS TO THE RECORD — its own credit, its provenance and the
   * static-build note.
   *
   * It arrives as a prop rather than being rendered after this component
   * because the page must not scroll: everything there is goes inside the one
   * viewport, and the record drawer at the bottom edge is where the page's own
   * foot belongs now (`web/site/prot/entry.tsx` hands it over).
   */
  readonly record: ReactNode;
  /** The way back to the search. */
  onSearchAgain(): void;
  /**
   * STAGE 5'S ANSWER, on a build that has one — and ABSENT on every build that
   * cannot ask a model, which is what the published one is.
   *
   * With this absent the rail carries the blocked card the plan declares, word
   * for word (`src/prot/plan.ts` · step 5), and this page is byte-identical to
   * the one that shipped without stage 5. With it present the same slot
   * carries what a model said, in the register this page keeps for that
   * (`workbench/panel.ts` · `hotspotCard`).
   */
  readonly hotspots?: HotspotCardInput | null;
  /**
   * PUT THE MODEL'S PICKS INTO THE DESK'S LIVE SELECTION — the whole payoff of
   * the stage, and it belongs to the PAGE rather than to this composition: a
   * selection is a dispatch on the session, and the data layer is the only code
   * that touches one (`./README.md`, layer 4). Absent where a page wires none,
   * and the control is then absent too rather than dead.
   */
  onSelectPicks?(residues: readonly string[]): void;
  /**
   * BIND THE 3D VIEW'S COLOUR CHANNEL TO THE COLUMN THE RANKING LANDED — and
   * unbind it again. Absent where a page wires none, and the control is then
   * absent too rather than dead.
   *
   * It belongs to the PAGE for the same reason `onSelectPicks` does: a rebind
   * is a dispatch through the session view, and the data layer is the only code
   * that touches one (`./README.md`, layer 4). This composition derives WHICH
   * WAY the control goes from the record — the encoding fold at the cursor —
   * and never from which button was last pressed.
   */
  onPaintByRank?(bound: boolean): void;
  /**
   * THE BOOT'S OWN ACCOUNT, for the record drawer — every step with its counts
   * and its refusals (`workbench/boot.ts` · `bootSteps`).
   *
   * Empty on every build that does not report a boot, and the drawer's section
   * is then absent rather than empty.
   */
  readonly boot?: readonly BootStepView[];
  /**
   * ASK THE MODEL AGAIN — on the LIVE session, keeping the earlier refusal on
   * the record.
   *
   * Offered by this composition only where the stage's own KIND says a re-ask
   * could honestly answer differently (`src/prot/hotspots.ts` · `RETRYABLE`,
   * folded onto `RecommendationView.retryable`), so the control is ABSENT
   * rather than present-and-dead. `asking` is the ask already in flight: the
   * button is not pressable a second time mid-ask.
   */
  onRetryHotspots?(): void;
  /** `true` while a retry is in flight — the card's fourth state, and a control that is not pressable again. */
  readonly asking?: boolean;
  /**
   * LAND THE READER'S ARRANGEMENT OF THE DESK — one act, one commit, and it
   * belongs to the PAGE for the reason every other act here does: a `navigate`
   * is a dispatch through the session view, and the data layer is the only code
   * that touches one (`./workbench/README.md`, layer 4).
   *
   * The order is a permutation of this desk's pane ids
   * (`./workbench/arrangement.ts` · `swapPanes`), and the page hands it to the
   * library's GENERIC layout door — `view.setLayoutNote({ scope, prop, value,
   * words })` — which lands ONE inert commit on `layout:protein-desk` that
   * folds, branches per cursor and replays. **Nothing is read back through this
   * prop**: the arrangement at the cursor comes off the record, so a seek
   * restores it and a reload does too.
   *
   * IT USED TO BE THE COCKPIT'S OWN DOOR, and the two things that changed are
   * the whole re-pin. The act now lands under THIS DESK'S scope rather than
   * borrowing `layout:dashboard`, because the library gained a door for a
   * third-party scope. And `words` is required, so the rail shows what this
   * desk says its act did — *"swap A with B…"* — where it used to show the
   * machine list `layout order: a, b, c`.
   *
   * It answers the session's refusal or `null`, which the caller SAYS rather
   * than assuming the act landed.
   *
   * Absent where a page wires none, and the handles are then absent rather than
   * dead.
   */
  onArrange?(order: readonly string[], words: string): Promise<string | null>;
}

/** What the boot's own account is called in the record drawer — the detail the centred line cannot carry. */
const BOOT_TITLE = 'How this desk came to hold what it holds — every step of the boot, with its own counts and every sentence it was refused with';

/** What the fold holding the dashboard's own words is called. */
const ABOUT_TITLE = 'About this dashboard and this desk — the definition’s own summary at this cursor, and the claim this desk makes about itself';

/** What that fold is called — the one place the count of omissions is spelled. */
const NOT_HERE_TITLE =
  'What the other three desks show and this page does not — seven things it does without, each one named rather than quietly missing, one affordance it no longer announces, one attribution its pictures no longer each carry, one thing it adds, one thing it now puts ON the record, one thing it remembers that is not on the record, one number it draws that is on no commit, and one request it makes';

/**
 * WHAT THE OTHER THREE DESKS SHOW AND THIS PAGE DOES NOT — named, because an
 * omission nobody announced is a lie by arrangement.
 *
 * It draws no chrome of its own any more: the composition folds it through the
 * ONE disclosure shape this desk uses everywhere (`workbench/Chrome.tsx` ·
 * `Disclosure`). Every word of the list is unchanged.
 */
function NotHere(): JSX.Element {
  return (
    <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>
        <li>
          <b>The fine time cursor.</b> The library ships a time strip — a bar of every commit, with step-back, step-forward, a jump box and a &ldquo;return to now&rdquo;. It is deliberately not on this page: the stepper is the STAGES&rsquo; cursor and the fine one is
          deferred. <b>The consequence, said plainly:</b> every gesture a reader makes here — a residue clicked in 3D, a drag across an axis — lands a real commit on this same record, and this page offers no way to step through those. They are on the
          commit log below, and a click there seeks to one; what is missing is the strip that walks them one at a time.
        </li>
        <li>
          <b>Named paths.</b> Acting from a past cursor FORKS the log, the packaged desk names the new path the moment it is born and offers the way back, and this page draws no path list at all. So a reader who selects something while standing at an
          earlier stage is on a new line of work with nothing on screen saying so — the one omission here that can surprise somebody, which is why it is second.
        </li>
        <li>
          <b>Bookmarks and Present mode.</b> No way to name a beat and no slideshow over the named ones.
        </li>
        <li>
          <b>The chart editor drawer.</b> The ✎ and its panel are not here. Re-encoding still works, because the affordance rides the chart: click an axis label and the encoding picker opens on the chart itself, greyed with the library&rsquo;s own reasons.
        </li>
        <li>
          <b>The Text tool.</b> No notes on the dashboard, so no words of a reader&rsquo;s own with links into the record.
        </li>
        <li>
          <b>The Story tab.</b> No scroll-lens post built from the bookmarks.
        </li>
        <li>
          <b>The Data tab&rsquo;s acts.</b> The sheet below is READ-ONLY here: no add-a-column, no cut-an-aggregate, no export, and no arrangement acts (sort, hide, reorder, freeze) — which on the packaged desk are real
          commits that travel with the cursor. That is about the SHEET&rsquo;s own columns and not about the panes: the reader&rsquo;s arrangement of the panes IS an act here, and the item below says so. The Sources tab and its refresh are missing too, as they are on every static build: these bytes are what the repository committed.
        </li>
        <li>
          <b>And one thing this page shows that the packaged desk does not:</b> the GAPS panel — every request the session refused, typed and in its own words, including the two gestures this desk makes at its own unlanded charts before the stages run.
        </li>
      <li>
        <b>And one thing it no longer says out loud:</b> that the marks are clickable. The other three desks keep a selection strip on screen at all times, which reads <i>no selection — click a mark, shift-click to add, drag across
        bars for a run</i> before anybody has clicked anything. That is an instruction rather than a fact, and this desk&rsquo;s instrument has no room between the stepper and the charts for either — so the strip appears only once
        there IS a selection, in the library&rsquo;s own words. <b>The consequence, said plainly:</b> a reader arriving here is not told that clicking a mark selects a residue, dragging an axis keeps a range, and shift-clicking adds to
        what is already kept. Every one of those still works, and every one of them lands a real commit on the record below.
      </li>
      <li>
        <b>And one thing this page now puts ON the record:</b> which pane sits in which slot. Take hold of a pane&rsquo;s <code>⠿</code> handle &mdash; with the pointer, or with <code>Tab</code> and <code>Enter</code> &mdash; drop it on another
        pane, and the two swap. That is an ACT: it lands one commit on the log below, it travels with the cursor (seek behind it and the desk comes back to how it was), and it survives a reload, because a reader who rearranged their desk would
        expect to find it that way tomorrow. It is also INERT &mdash; it can never change which rows are in force, and no pane&rsquo;s counts move when you move a pane. The pane in the FOCUS has no handle: that slot is put there by the cursor,
        and the way to move a picture into it is to press it. <b>The consequence, said plainly:</b> the divider positions below are a preference and this is not, and the two are kept in different places for that reason alone.
      </li>
      <li>
        <b>And one thing this page remembers that is not on the record:</b> where you put the two dividers between the focus and its satellite panes. That is a LAYOUT PREFERENCE and not an analytical act — it lands no commit, appears
        nowhere on the log below and nothing in the session&rsquo;s own account of itself mentions it — so it is kept in this browser&rsquo;s own storage, for you only, and it travels with no saved picture and no link. Clearing this
        site&rsquo;s data puts both boundaries back where the page had them, and so does pressing <code>Enter</code> on a divider.
      </li>
      <li>
        <b>And one attribution the pictures no longer each carry:</b> which stage produced them. Every card used to carry <i>Stage 3 · Structure Analysis</i> at the right of its footer, and that came off when the stepper&rsquo;s bar began
        following the FOCUS: the question <i>which stage produced the picture I am looking at</i> now has one owner, and printing it eight times over was eight copies of one fact. <b>The consequence, said plainly:</b> at a glance
        you can see which stage the FOCUSED picture belongs to — the bar and the current step under the marks — and not which stage a small pane belongs to. Pressing that pane says: it goes into the focus and the bar moves to its
        step. The attribution itself is not gone, it is in each card&rsquo;s own <i>Full note</i>, at the lead.
      </li>
      <li>
        <b>And one number this page draws that is on no commit:</b> the backbone-angle plot&rsquo;s axes run the whole &minus;180 to 180 degrees a torsion angle can take, rather than the extent of these residues. That range is a fact
        about the MEASUREMENT and a reader of a Ramachandran plot needs it — a residue at 107&deg; drawn hard against the right edge reads as the edge of torsion space when it is nowhere near it. But the library&rsquo;s frame
        vocabulary is words (<code>domain: &lsquo;union&rsquo;</code>, folded from the rows), so there is no way to DECLARE a numeric domain: this page hands it to the chart as a prop, which means nothing on the log below says why
        those axes are wider than the marks. The crosshair through zero beside it IS declared, and the record carries it. When the library can declare the range too, the declaration replaces the prop and this line goes.
      </li>
      <li>
        <b>And one piece of evidence on this desk that no commit can vouch for:</b> the curated family alignments the conservation scores are taken from. They are somebody else&rsquo;s published, versioned work and the page names them — <code>PF00545.26</code> and <code>PF01337.25</code>, accession
        and version read out of each file&rsquo;s own header rather than typed — but a Stockholm alignment is not <code>rows</code>, <code>csv</code> or <code>json</code>, so the library&rsquo;s source port has no carrier for it and this page fetches it plainly, exactly as it fetches the structure
        file. <b>The consequence, said plainly:</b> the version is on the SCREEN and on no commit, so a reader who travels back through the record gets the rows that were true then and whatever alignment the page happens to be holding. The digests that would have been versions are in{' '}
        <code>data/prot/conservation/PROVENANCE.json</code>, which travels with the build.
      </li>
      <li>
        <b>And one method this page declares and cannot run:</b> the family&rsquo;s own profile HMM. Placing our residues in that alignment is the one thing the conservation stage COMPUTES, and there is a better way to do it than the one that ran here — HMMER&rsquo;s <code>hmmalign</code>, against the
        model the family&rsquo;s curators built. The HMM is 11,752 bytes and answers a browser, so what is missing is not the data but the tool: the container IS HMMER, and a static page has nothing to run it on. So the arm is declared and refuses by name, this build placed by pairwise alignment to a
        consensus folded from the alignment&rsquo;s columns, and every number it landed carries the clause that says so — on the card&rsquo;s face, on the stage&rsquo;s own line and in its note. <b>The consequence, said plainly:</b> the two methods disagree at the edges of a domain and around an
        insertion, so a score here may be attributed to the wrong column, and it is not comparable with a published per-residue figure placed the better way.
      </li>
      <li>
        <b>And one request this page makes that the other three do not:</b> it asks <code>fonts.googleapis.com</code> for IBM Plex Sans, Serif and Mono. That is a THIRD-PARTY REQUEST from a page that otherwise makes none — every byte of data
        here is the repository&rsquo;s own — so it is named rather than made quietly. Each family carries a real fallback stack, so a blocked request changes the letters and nothing else.
      </li>
    </ul>
  );
}

/**
 * THE ACTS ONE STAGE DISPATCHED, AND WHAT EACH ONE LANDED.
 *
 * It used to hang off a caret on the stepper's own column, with three lines of
 * prose above it. The author's ruling took the prose — *no paragraphs between
 * the stepper and the charts* — and the rows came here, to the record drawer,
 * where a row of the log belongs.
 *
 * **The rows themselves are untouched, and that is deliberate.** Each one seeks
 * to its own commit and is named `seek the cursor to the commit act "<id>"
 * landed`; `tests/prot-cursor.smoke.test.ts` finds one by that name and is the
 * one test proving the pictures follow the cursor, so the name is a contract
 * and the path to it stays open.
 */
export function StageDetail({ stage, run, onSeek, say }: { readonly stage: StepperStage; readonly run: ProtRun | null; onSeek(commitId: string): Promise<string | null>; say(sentence: string | null): void }): JSX.Element {
  return (
    <section aria-label={`the acts of stage ${String(stage.number)}, ${stage.label}`} style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--pw-mid-2)' }}>
      {stage.acts.length === 0 ? (
        <p style={{ margin: 0 }}>
          {/* A MISSING ROW IS AN ACT THAT DID NOT HAPPEN. The words for WHY are
              on that stage's own card (`workbench/panel.ts` · `STEP_CARDS`) or,
              for a stage that simply has not run, in the mark's own state —
              never a greyed row here pretending to be one. */}
          <span style={{ fontFamily: 'var(--pw-font-mono)', fontSize: 10, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--pw-soft-2)' }}>no act dispatched</span>
        </p>
      ) : (
        <ol aria-label="the acts this stage dispatched, in dispatch order" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {stage.acts.map((outcome, index) => (
            <ActRow key={`${outcome.stage}/${outcome.act}/${String(index)}`} outcome={outcome} run={run} say={say} onSeek={onSeek} />
          ))}
        </ol>
      )}
    </section>
  );
}

/**
 * THE SAME STEPPER, WHILE THE RUN IS STILL DISPATCHING — already on screen, and
 * filling as each act lands (`src/prot/orchestrator.ts` · `ProtRunWatch`).
 *
 * Nothing is seekable here and the note says so: the cursor these stages move
 * belongs to the session view, and there is no session view until the last act
 * has landed. This is the composition for the page's `reading` phase — one
 * stage in flight, drawn with the design's only moving mark.
 *
 * `host` IS WHAT FIXED THE TWO SHARPEST BUGS ON THIS SCREEN, and both were the
 * stepper claiming something about a step nothing was doing
 * (`../protStages.ts` · `AwaitedSteps` and `HostSteps.live` carry the whole
 * account):
 *
 *   `awaiting`  stage 5's mark was the PUBLISHED build's *not on this build*
 *               for the whole of a boot, on the build that was about to run
 *               it. A host that holds a slot says so, and the mark is PENDING.
 *   `live`      the SECOND stage's mark spun from the first paint, through six
 *               http reads and a dashboard build, while its stage had
 *               dispatched nothing. The host names the step that is really
 *               running, and only that one spins.
 *
 * A host that passes nothing gets exactly the screen that shipped.
 */
export function RunStepper({ outcomes, host }: { readonly outcomes: readonly ActOutcome[]; readonly host?: HostSteps }): JSX.Element {
  const [said, setSaid] = useState<string | null>(null);
  const stages = stepperStages(outcomes, null, host);
  const steps = stepViews(stages, null, false);
  return <StageStepper steps={steps} label={STEPPER_LABEL} refusedSeek={said} onSeek={() => setSaid('nothing here is a control yet — the cursor arrives with the desk')} />;
}

/**
 * THE INSTRUMENT REGION'S OWN PADDING, in px — declared once, because two
 * things read it.
 *
 * The style below spends it, and the divider arithmetic measures the CONTENT
 * box inside it (`./workbench/charts.ts` · `shareAtPointer` is handed where
 * that box starts). Two spellings of 24 would put the boundary a pointer asked
 * for 24px away from where the pointer was.
 */
// THE REGION'S PADDING now has ONE owner, shared with the second composition
// (`./workbench/charts.ts` · `REGION_PAD`).

/**
 * WHAT THIS BROWSER REMEMBERS ABOUT THE BOUNDARIES — read safely, and
 * defaulting cleanly whatever it answers.
 *
 * A private window, cleared site data, a preview or a host that has blocked
 * storage all either throw or answer nothing, and every one of them means the
 * same thing: *the page's own arrangement*. The value's SHAPE is judged by
 * `./workbench/charts.ts` · `parseSplit`, and its floors are judged on every
 * render by `clampShare` against the window it is read INTO — so a fraction
 * stored at one window size cannot reproduce the broken layout at another.
 */
function rememberedSplit(): RegionSplit {
  try {
    return parseSplit(window.localStorage.getItem(SPLIT_STORAGE_KEY));
  } catch {
    return SPLIT_DEFAULT;
  }
}

/** The whole workbench. See the file header for the four layers and what this file is allowed to do. */
export function ProtDesk({ view, data, run, outcomes, checks, session, table, rowsNote, name, claim, credit, counts, record, onSearchAgain, hotspots = null, onSelectPicks, onPaintByRank, boot = [], onRetryHotspots, asking = false, onArrange }: ProtDeskProps): JSX.Element {
  // ── LAYER 4: the data ─────────────────────────────────────────────────────
  const state = useSessionView(view);
  const sheetPort = useMemo(() => sessionSheetData(session, { table }), [session, table]);
  const { desk, notice } = useProtProjection(view, state);
  // Called ONCE, unconditionally, from this body — the rule `vizfootprint-studio/desk`
  // · `DeskCharts` states, and the reason the cells may use hooks inside it.
  const root = useRef<HTMLDivElement>(null);
  const ink = useWorkbenchInk(root);
  // Called ONCE, unconditionally, from this body — with the resolved ink, which
  // is how the design's two chain colours reach the library's charts (through
  // their own `colorOf`, never through a selector into their SVG).
  const cells = useProtCells(desk, data, ink);
  const [said, setSaid] = useState<string | null>(null);
  /**
   * IS THE 3D VIEW'S COLOUR CARRYING THE MODEL'S RANK RIGHT NOW, and how many
   * residues does that column say nothing about — the two facts stage 5's
   * second control is named from.
   *
   * Both are READ OFF THE RECORD: the binding from the encoding fold at the
   * cursor (`desk.bound`, the same reader every cell uses) and the absence from
   * the rows the pictures are drawn from. Neither is a boolean this component
   * keeps, which is what makes the label right after a reload or a seek.
   */
  const rankBound = desk.bound(STRUCTURE_VIEW, 'color', 'chain') === HOTSPOT_RANK_COLUMN;
  const rankAbsent = useMemo(() => data.residues.filter((row) => row[HOTSPOT_RANK_COLUMN] === null || row[HOTSPOT_RANK_COLUMN] === undefined).length, [data.residues]);

  /*
    ── THE READER MOVES THE BOUNDARY, and the state is a LAYOUT PREFERENCE ───
    A drag is not an analytical act: it lands no commit, appears on no log and
    nothing in `why()` mentions it. So it lives here and in this browser's
    `localStorage`, never on the session — a saved picture that carried a pane's
    size would be claiming a reader's furniture was part of their finding. It is
    named in {@link NotHere} for the same reason every other omission is.

    `split` is the reader's RAW preference and is never rewritten by the window:
    the floors are applied where the layout is computed, so a boundary that
    cannot be honoured in a small window comes back when the window grows.
  */
  const instrument = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState<RegionSplit>(rememberedSplit);
  const [stop, setStop] = useState<{ readonly which: DividerId; readonly at: SplitStop } | null>(null);
  /**
   * THE REGION AS THE BROWSER LAID IT OUT — its content box, and the two
   * satellite tracks' USED sizes.
   *
   * The tracks are READ rather than re-derived (`./workbench/charts.ts` ·
   * `trackPx`), so a separator's `aria-valuenow` is the truth about the layout
   * whether the track is the page's own `clamp(16rem, 22vw, 22.5rem)` or a
   * fraction the reader chose. Re-deriving `22vw` here would have been a second,
   * drifting copy of the page's own expression.
   */
  const [laid, setLaid] = useState<{ readonly w: number; readonly h: number; readonly rail: number; readonly strip: number }>({ w: 0, h: 0, rail: 0, strip: 0 });
  const measure = useCallback((): void => {
    const el = instrument.current;
    if (el === null) return;
    const used = window.getComputedStyle(el);
    const columns = trackPx(used.gridTemplateColumns);
    const rows = trackPx(used.gridTemplateRows);
    setLaid((was) => {
      const next = {
        w: el.clientWidth - REGION_PAD.x * 2,
        h: el.clientHeight - REGION_PAD.top - REGION_PAD.bottom,
        rail: columns[2] ?? was.rail,
        strip: rows[2] ?? was.strip,
      };
      return next.w === was.w && next.h === was.h && next.rail === was.rail && next.strip === was.strip ? was : next;
    });
  }, []);
  // A LAYOUT EFFECT, so a remembered boundary is clamped BEFORE the first paint
  // rather than flashing the page's own arrangement first.
  useLayoutEffect(() => {
    const el = instrument.current;
    if (el === null) return undefined;
    measure();
    const watching = new ResizeObserver(() => measure());
    watching.observe(el);
    return () => watching.disconnect();
  }, [measure]);
  // …and again when the READER moved a boundary, which changes the tracks
  // without changing the region, so the observer above never fires for it.
  useLayoutEffect(() => {
    measure();
  }, [measure, split]);
  /*
    REMEMBERED PER READER, and never allowed to fail loudly: storage that
    throws or is absent costs the memory and nothing else — the boundary still
    moves, it is simply not there next time.
  */
  useEffect(() => {
    try {
      const raw = serialiseSplit(split);
      if (raw === null) window.localStorage.removeItem(SPLIT_STORAGE_KEY);
      else window.localStorage.setItem(SPLIT_STORAGE_KEY, raw);
    } catch {
      /* a private window, cleared site data, a preview */
    }
  }, [split]);
  /**
   * THE FOUR FLOORS — folded out of the library's OWN margin and this page's
   * own axis threshold, never out of a number chosen for the gesture
   * (`./workbench/charts.ts` · `dividerFloors` carries the table).
   *
   * `framePad` is `vizfootprint-ui`'s own union of the margins of the kinds
   * this desk draws, so the floor moves if the library's padding ever does.
   */
  /**
   * THE LIBRARY'S OWN MARGIN INSIDE A CHART BOX, once — `vizfootprint-ui`'s
   * union of the kinds this desk draws.
   *
   * TWO folds read it and neither may have its own copy: the divider floors
   * below, and whether a mark in a tile is wide enough to be pressed
   * (`./workbench/charts.ts` · `reachClause`). Both are about how much of a
   * pane is plot, and that is the library's number.
   */
  const chartPad = useMemo(() => framePad(['line', 'bar', 'point']), []);
  const floors = useMemo(() => dividerFloors({ pad: chartPad, axisRoom: AXIS_ROOM }), [chartPad]);
  /** THE SHARES THE LAYOUT GETS — the reader's, held at a floor when it asks for more than the window can give. */
  const railHeld = clampShare(split.rail, laid.w, floors.rail);
  const stripHeld = clampShare(split.strip, laid.h, floors.strip);
  /** Where each boundary STANDS, read off the used tracks — the share a key press moves from, default or not. */
  const standing = (which: DividerId): number => {
    const room = (which === 'rail' ? laid.w : laid.h) - DIVIDER_TRACK;
    return room <= 0 ? 0 : (which === 'rail' ? laid.rail : laid.strip) / room;
  };
  /**
   * ONE GESTURE ON ONE DIVIDER — the only place a share is written, and the
   * only place a floor is applied.
   *
   * The component reports the gesture and nothing else (`./workbench/Chrome.tsx`
   * · `DividerAction`); the rules turn it into a share; `clampShare` decides
   * whether it may have it and says which stop held it, which is what the page
   * then reads out in its own voice.
   */
  const act = (which: DividerId, action: DividerAction): void => {
    const el = instrument.current;
    if (el === null) return;
    const box = el.getBoundingClientRect();
    const axis = which === 'rail' ? { start: box.left + REGION_PAD.x, extent: laid.w } : { start: box.top + REGION_PAD.top, extent: laid.h };
    const stops = which === 'rail' ? floors.rail : floors.strip;
    if (action.kind === 'default') {
      // THE WAY BACK, and it leaves nothing of the reader's behind: the stored
      // key is removed, not set to the default, so a reader who resets is a
      // reader this browser has forgotten.
      setSplit(which === 'rail' ? { rail: null, strip: split.strip } : { rail: split.rail, strip: null });
      setStop(null);
      return;
    }
    const asked =
      action.kind === 'move'
        ? shareAtPointer(action.pointer, axis)
        : action.kind === 'nudge'
          ? shareAfterStep(standing(which), axis.extent, action.px)
          : shareAtEdge(stops, axis.extent, action.to);
    const held = clampShare(asked, axis.extent, stops);
    setSplit(which === 'rail' ? { rail: held.share, strip: split.strip } : { rail: split.rail, strip: held.share });
    /*
      AND `Home` / `End` SAY WHAT THEY WENT TO. They land exactly ON a floor,
      which the clamp reads as *not past it* and therefore says nothing about —
      so the sentence is set here instead. A reader who asked for the stop is
      owed the reason as much as one who pushed into it, and `min` is the focus
      at its own floor while `max` is the satellites at theirs.
    */
    const at: SplitStop = action.kind === 'edge' ? (action.to === 'min' ? 'focus' : 'satellites') : held.stop;
    setStop(at === null ? null : { which, at });
  };
  /** One divider's whole prop bundle, so the two cannot be wired differently. */
  const dividerOf = (which: DividerId): { readonly label: string; readonly hint: string; readonly now: number; readonly min: number; readonly max: number; readonly step: number; readonly stop: string | null; onAct(action: DividerAction): void } => {
    const values = dividerValues(standing(which), which === 'rail' ? laid.w : laid.h, which === 'rail' ? floors.rail : floors.strip);
    return {
      label: DIVIDER_LABEL[which],
      hint: DIVIDER_HINT[which],
      ...values,
      step: DIVIDER_TRACK,
      stop: stop === null || stop.which !== which ? null : stopSentence(which, stop.at),
      onAct: (action) => act(which, action),
    };
  };

  // ── LAYER 3: the rules ───────────────────────────────────────────────────
  const stages = useMemo(() => stepperStages(outcomes, run), [outcomes, run]);
  /** Where the cursor is standing, in stages — the last stage that had landed by then. */
  const here = stageAtCursor(stages, state.activePathIds, state.cursor);
  /**
   * WHICH PICTURES A STAGE PRODUCED — derived (see the file header), and the
   * right side of the intersection is every column every act landed, so the
   * step that landed none of them owns what the PARSE read off the file
   * (`./protStages.ts` · `chartsOfStage`).
   */
  const actColumns = useMemo(() => actColumnsOf(stages), [stages]);
  const focus = useMemo(() => new Set(here === null ? [] : chartsOfStage(here, desk.shown, actColumns, stages)), [here, desk.shown, actColumns, stages]);
  /**
   * WHAT THE READER PROMOTED, and the stage they promoted it in.
   *
   * The focus stays DERIVED: this is an override the reader chose, not a second
   * source of truth, and it is remembered WITH the stage it was chosen in so
   * that moving the cursor hands the focus back to the stage rather than
   * pinning a picture the new stage never produced.
   */
  const [promoted, setPromoted] = useState<{ readonly stage: string | null; readonly id: string } | null>(null);
  const promotedId = promoted !== null && promoted.stage === (here?.stage ?? null) ? promoted.id : null;

  /** THE RAIL'S ORDER — by the plan step that owns each thing (`workbench/charts.ts` · `byPlanStep`). */
  const ownerOf = (id: string): StepperStage | null => stageOfChart(stages, id, desk.shown, actColumns);
  const pictures = useMemo(() => byPlanStep(cells.map((c) => ({ step: ownerOf(c.id)?.number ?? null, item: c }))), [cells, stages, desk.shown, actColumns]);
  /**
   * THE CARDS OF WORDS — the blocked ones, with stage 5's REPLACED by its
   * recommendation on a build that performed it (`workbench/panel.ts` ·
   * `railCards`). Two cards for one step would be two answers to *what
   * happened at stage 5*.
   */
  const cards = useMemo(() => byPlanStep(railCards(hotspots).map((b) => ({ step: stages.find((s) => s.stage === b.id)?.number ?? null, item: b }))), [stages, hotspots]);

  /**
   * THE FOCUS, AND THE RAIL — one picture (or the stage's own two) in the
   * focus, everything else small and one press away.
   *
   * A promotion wins; otherwise the stage's own pictures do; and when a stage
   * produced none the focus is the first picture on the desk rather than an
   * empty box, with the words for that in the chrome.
   */
  const promotedCard: BlockedCard | null = cards.find((b) => b.id === promotedId) ?? null;
  const promotedCell = pictures.find((c) => c.id === promotedId) ?? null;
  /** The pictures THIS STAGE produced, in rail order. */
  const produced = splitByFocus(pictures, focus).hero;

  /*
    ── THE DESK AS SLOTS, AND THE READER'S PERMUTATION OVER THEM ─────────────

    THE LAW: *a visible act either reaches the record, or claims nothing.* A
    reader who swaps two panes has made a decision that persists, so it lands —
    one inert `navigate` on the library's own `layout:dashboard` identity, which
    folds, branches per cursor and replays. What is mid-gesture ({@link held})
    is a REPORT and reaches nothing. The whole argument, the codec and the words
    are in `./workbench/arrangement.ts`.

    AND THE SHAPE THAT MAKES *A FOCUS CHANGE SWAPS, IT DOES NOT REFLOW* TRUE:
    EVERY PANE HAS A HOME SLOT AND NEVER LEAVES IT. The desk used to split its
    rail by each pane's own shape on every render, so focusing a square picture
    pulled a wide one out of the strip and pushed a square one into the column —
    measured at 1280×800: promoting the backbone-angle scatter moved FIVE of the
    eight panes. Now the focus is a LIFT: the focused pane is also drawn large in
    the focus slot and its home says so, so changing the focus moves exactly two
    things — the one that lifts and the one that settles back. The transposition
    that was tried first, and the reason a pure function cannot make it true, are
    argued above `stripSlots` in that file.
  */
  /** Every pane of this desk, in the desk's OWN order — the arrangement nobody has recorded. */
  const defaults = useMemo(() => defaultPaneOrder(pictures.map((c) => c.id), (id) => shapeOfView(id) === 'wide', (id) => id === STRUCTURE_VIEW), [pictures]);
  /**
   * THE ARRANGEMENT AT THIS CURSOR — read off the RECORD and never off a
   * boolean this component keeps, exactly as the paint control's direction is.
   *
   * It is read off `state.layouts` — scope → prop → value, as the fold holds it
   * — at THIS DESK'S own scope, and decoded with the library's own codec
   * (`vizfootprint-ui` · `cellOrderFromLayoutValue`), which is the same codec
   * the door writes with. One grammar, one owner, both directions. It used to
   * be `state.layout.order`, the cockpit's parsed scope, because this desk had
   * to ride it.
   *
   * So a seek behind a swap shows the earlier arrangement, a seek forward shows
   * the later one, and a reload shows whatever the record says — with no help
   * from this file.
   */
  const recordedOrder = useMemo(() => cellOrderFromLayoutValue(state.layouts?.[ARRANGEMENT_SCOPE]?.[ARRANGEMENT_PROP]), [state.layouts]);
  const arranged = useMemo(() => arrangePanes(defaults, recordedOrder), [defaults, recordedOrder]);
  /** How many HOMES the bottom strip has — a constant of the geometry, folded once over every pane (`arrangement.ts` · `stripSlots`). */
  const stripCount = useMemo(() => stripSlots(arranged.panes, (id) => shapeOfView(id) === 'wide'), [arranged.panes]);
  /**
   * WHICH PANE THE CURSOR PUTS IN THE FOCUS — the reader's promotion, else the
   * first the standing stage produced, else the first picture on the desk so
   * the slot is never empty.
   *
   * It is folded EVEN WHEN a blocked step's card has the focus, because the
   * pane it displaces has to be placed somewhere and the answer must not depend
   * on which control was pressed.
   */
  const focusPaneId: string | null = promotedCell?.id ?? produced[0]?.id ?? pictures[0]?.id ?? null;
  /*
    A BLOCKED STEP'S CARD IS NOT A PANE AND HAS NO HOME. When one takes the
    focus, NOTHING is lifted — every pane is drawn in its own home and no home
    shows a marker. That is one pane settling back and nothing else moving,
    which is the same law as every other focus change.
  */
  const slots = useMemo(
    () => slotsOf(arranged.panes, stripCount, promotedCard === null ? focusPaneId : null),
    [arranged.panes, stripCount, promotedCard, focusPaneId],
  );
  const paneAt = useMemo(() => new Map(pictures.map((c) => [c.id, c])), [pictures]);
  const paneOf = (id: string): readonly ProtCell[] => {
    const cell = paneAt.get(id);
    return cell === undefined ? [] : [cell];
  };
  const hero: ProtCell | null = slots.focus === null ? null : (paneAt.get(slots.focus) ?? null);
  /**
   * WHICH STAGE OWNS THE PICTURE IN THE FOCUS — asked of the picture and not of
   * the cursor, because the card is the picture's: a stage's line on a chart
   * that stage did not produce is the misattribution this desk keeps refusing.
   */
  const heroStage = hero === null ? null : ownerOf(hero.id);
  /**
   * THE STAGE THE READER IS LOOKING AT — and it is what the stepper's bar and
   * `aria-current` follow (`./workbench/steps.ts` · `stepViews`).
   *
   * One question, one answer, derived from what is actually IN the focus slot:
   * a blocked step's own card when one is promoted there, else the stage that
   * owns the picture that is. So it is right however the desk arrived — a
   * stepper press, a promoted rail tile, a seek, a reload — rather than being a
   * memory of which control was last pressed.
   *
   * IT IS NOT THE CURSOR'S STAGE ({@link here}). Three of the six columns move
   * the focus and not the cursor, so the two really do part company, and when
   * they do the focused card says so (`./workbench/panel.ts` · `focusVsCursor`)
   * while the chrome's commit line goes on stating where the cursor stands.
   */
  const focusedStage: StepperStage | null = promotedCard === null ? heroStage : (stages.find((s) => s.stage === promotedCard.id) ?? null);
  /** The line for the focused card when the two disagree — `null` when they agree, and then no row is drawn. */
  const elsewhere = focusVsCursor(focusedStage, here);
  /** Which views hold a LIVE clause — what the ✕ on a card is about. `cleared` is `null`, whatever the kind. */
  const liveViews = useMemo(() => new Set(state.selections.filter((s) => s.value !== null).map((s) => s.viewId)), [state.selections]);
  const summary = state.dashboard?.prose.find((p) => p.slot === 'caption');

  /*
    ── THE ARRANGEMENT ACT, AND THE REPORT THAT IS NOT ONE ───────────────────

    `held` is which pane a reader has picked up. It is a REPORT: transient,
    reaching no commit, and nothing on this desk computes from it — the table
    the packet was written against puts *what is mid-drag* on the same line as
    *where a scrollbar sits*. The SWAP is the act, and it lands exactly once, on
    release or on the second press, through the page's own door.
  */
  const [held, setHeld] = useState<string | null>(null);
  /** The pointer gesture in flight — a ref, not state: nothing renders from it, and a re-render per pointermove would be a paint per pixel. */
  const dragging = useRef<{ readonly id: string; readonly x: number; readonly y: number; moved: boolean } | null>(null);
  /** A drag that LANDED also fires the handle's click; this is how the click is told not to pick the pane straight back up. */
  const droppedJust = useRef(false);
  /**
   * ONE SWAP, LANDED — the only place an arrangement is written, and the only
   * place a pane name is judged.
   *
   * The value is a permutation of the ids this desk holds. THIS DESK NO LONGER
   * JUDGES A PANE'S NAME: it used to refuse one carrying a comma, because the
   * cockpit's codec joined an order with one — the library's codec now writes
   * JSON where the joined form would not read back, so the name rides and the
   * refusal was deleted rather than left as the one place a legal name is still
   * illegal.
   *
   * AND THE DOOR'S ANSWER IS READ, NOT ASSUMED. `setLayoutNote` hands back what
   * the session said; until it did, a host could only learn its arrangement was
   * refused by re-reading the fold, which is the door-drops-the-refusal shape
   * this library has now filed against thirteen doors. An act that would change
   * nothing lands nothing and says nothing.
   */
  const landSwap = (a: string, b: string): void => {
    setHeld(null);
    if (onArrange === undefined) return;
    const next = swapPanes(arranged.panes, a, b);
    if (next === null) return;
    setSaid(null);
    void onArrange(next, dropLabel(a, b)).then((refusal) => {
      if (refusal !== null) setSaid(refusal);
    });
  };
  /**
   * THE KEYBOARD PATH, AND IT IS THE SAME ACT — press to pick up, press another
   * handle to swap, press the held one again to put it back.
   *
   * This desk has already shipped a drag handle that was ten pixels by zero
   * while its keyboard path worked perfectly (`./workbench/Chrome.tsx` ·
   * `RegionDivider`), so the two doors are the same door here: a pointer drag
   * ends by calling exactly this.
   */
  const pressHandle = (id: string): void => {
    if (droppedJust.current) {
      droppedJust.current = false;
      return;
    }
    if (held === null) {
      setHeld(id);
      setSaid(heldSaid(desk.label(id)));
      return;
    }
    if (held === id) {
      setHeld(null);
      setSaid(null);
      return;
    }
    landSwap(held, id);
  };
  /**
   * THE POINTER HALF — the composition watches the WINDOW, because the gesture
   * ends wherever the reader lets go and not on the handle.
   *
   * IT DOES NOT PICK THE PANE UP ON `pointerdown`, and that was a defect a
   * browser found: a plain press fires `pointerdown` and then `click`, so
   * setting `held` here made the click — which is the keyboard path's own
   * pick-up — read it as *the held pane pressed again* and put it straight
   * back. The pane is picked up only once the pointer has actually MOVED, which
   * is also the moment there is a drag to show.
   */
  const grabHandle = (id: string, at: { readonly x: number; readonly y: number }): void => {
    dragging.current = { id, x: at.x, y: at.y, moved: false };
    const move = (e: PointerEvent): void => {
      const now = dragging.current;
      if (now === null || now.moved) return;
      if (Math.abs(e.clientX - now.x) <= 4 && Math.abs(e.clientY - now.y) <= 4) return;
      now.moved = true;
      setHeld(id);
    };
    const up = (e: PointerEvent): void => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      const now = dragging.current;
      dragging.current = null;
      // NOT A DRAG: the press stands, and the click that follows is the
      // keyboard path's own pick-up. A reader who taps the handle has picked
      // the pane up, which is exactly what the label said would happen.
      if (now === null || !now.moved) return;
      droppedJust.current = true;
      // A HOME IS A DROP TARGET TOO — `data-home` is the box a lifted pane
      // belongs to, and arranging where it will settle is as much an act while
      // it is lifted as while it is not.
      const box = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-chart],[data-home]') ?? null;
      const onto = box === null ? null : (box.getAttribute('data-home') ?? box.getAttribute('data-chart'));
      // a blocked step's card, the chrome, anywhere that is not a pane's box:
      // the pane is put back and nothing is claimed
      if (onto === null || onto === now.id || !arranged.panes.includes(onto)) {
        setHeld(null);
        return;
      }
      landSwap(now.id, onto);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  // ESCAPE PUTS IT BACK, from anywhere — a reader who has picked a pane up and
  // changed their mind must not have to find the handle again.
  useEffect(() => {
    if (held === null) return undefined;
    const key = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      setHeld(null);
      setSaid(null);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [held]);
  /**
   * ONE PANE'S HANDLE — on every pane, its HOME included, because a home is a
   * real slot and a lifted pane still has one. `null` on a build that wires no
   * arrangement door, so the control is absent rather than dead.
   */
  const handleOf = (id: string): ArrangeHandle | null => {
    if (onArrange === undefined) return null;
    const label = desk.label(id);
    return {
      label: held === null ? pickUpLabel(label) : held === id ? heldLabel(label) : dropLabel(desk.label(held), label),
      held: held === id,
      target: held !== null && held !== id,
      onPress: () => pressHandle(id),
      onGrab: (at) => grabHandle(id, at),
    };
  };

  /**
   * THE SEEK, and its answer handed straight back for the stepper to print. It
   * is not ALSO kept here: the same sentence in two places reads as two
   * refusals.
   */
  const seek = async (commitId: string): Promise<string | null> => {
    const answered = await view.seek(commitId);
    return answered.ok ? null : answered.sentence;
  };
  /**
   * ONE PRESS ON A COLUMN, TWO THINGS IT CAN MEAN — and the fold already named
   * which (`workbench/steps.ts` · `seekLabelOf` / `showLabelOf`).
   *
   * A stage with a commit seeks the cursor to it. A stage that will not run
   * here has no commit, so its press brings its CARD into the focus, where the
   * reason is. What it must never do is claim a commit: there is nothing to
   * move to, and a control that answered a refusal is worse than no control.
   */
  const press = (key: string): void => {
    const stage = stages.find((s) => s.stage === key);
    if (stage === undefined) return;
    if (stage.commit === null) {
      /*
        NO COMMIT, SO THE CURSOR DOES NOT MOVE — and the press still answers.
        A stage that will not run here promotes its own CARD, where the reason
        is. The step that landed at the ROOT promotes its own PICTURE: it ran,
        it landed the whole residues table, and the picture that shows that is
        its first (the 3D structure — the more representative of "we have the
        structure"; the backbone angles wait in the rail). Its card's own quiet
        line is where the page says the cursor did not move, and why.
      */
      const mine = chartsOfStage(stage, desk.shown, actColumns, stages);
      const picture = pictures.find((c) => mine.includes(c.id)) ?? null;
      setPromoted({ stage: here?.stage ?? null, id: picture?.id ?? key });
      setSaid(null);
      return;
    }
    // A LANDED STAGE DOES BOTH: the cursor moves to the commit its last act
    // landed, and the focus goes back to what that stage produced — so a
    // promotion the reader made earlier is dropped here rather than surviving a
    // press that was about a different stage.
    setPromoted(null);
    /**
     * AND WHERE A LANDED STAGE OWNS NO PICTURE, THE PRESS SAYS SO — measured,
     * on this very desk, and it was a press that changed nothing and said
     * nothing.
     *
     * `chartsOfStage` is an INTERSECTION of what a stage's acts landed with
     * what each view binds, and it has no fallback by design: *the layout
     * follows it, so moving the stepper moves the big card and no card is
     * hard-coded as the big one*. When a stage lands columns no chart is drawn
     * from, that intersection is empty — which is a true answer and was a
     * SILENT one. The author found it at stage 5 before its rank was bound to
     * anything: *clicking on the cursor stage nothing happens.*
     *
     * The fix is not a fallback view — promoting an arbitrary card because the
     * honest answer is *none* would be the layout guessing, which is the exact
     * thing that intersection exists to prevent. The fix is to SAY IT, in the
     * slot this stepper already has for a press that answers something
     * (`workbench/Stepper.tsx` · `refusedSeek`), and to name the real reason:
     * which columns the stage landed, and that no picture here reads them.
     *
     * It stays DISTINCT from a press on a stage that landed no commit at all:
     * that one moves the focus and not the cursor, and is handled above. This
     * one moved the cursor and could not move the focus. Two different facts,
     * two different answers.
     */
    const owns = chartsOfStage(stage, desk.shown, actColumns, stages);
    void seek(stage.commit).then(
      (refused) => setSaid(refused ?? emptyFocusSaid(stage, owns)),
      (e: unknown) => setSaid(`that seek threw: ${e instanceof Error ? e.message : String(e)}`),
    );
  };
  // THE BAR AND `aria-current` MARK THE FOCUSED STAGE, never the cursor's — see
  // {@link focusedStage}. The cursor keeps its own voice in the chrome's commit
  // line, and `elsewhere` is where the page says the two disagree.
  const steps = stepViews(stages, focusedStage, true);
  const said_focus = {
    cursor: state.cursor,
    onPath: state.cursor !== null && state.activePathIds.includes(state.cursor),
    focused: produced.map((c) => desk.label(c.id)),
    inFocus: hero === null ? null : desk.label(hero.id),
    promoted: promotedCell === null ? (promotedCard?.name ?? null) : desk.label(promotedCell.id),
  };
  /** WHERE THE CURSOR IS STANDING — for the chrome, which is the only thing that still speaks about the whole screen. */
  const words = stageWords({ here, run, counts, ...said_focus });
  /**
   * AND WHAT THE FOCUSED CARD SAYS: the words of the stage that owns THAT
   * PICTURE, which is the standing stage by default and is step 1 when a reader
   * promotes the structure or the angles.
   *
   * Asked of the picture rather than of the cursor, because the card is the
   * picture's: a stage's line on a chart that stage did not produce would be
   * the misattribution this desk keeps refusing. ({@link heroStage} is folded
   * beside the focus itself, since the stepper's bar reads it too.)
   */
  const cardWords = heroStage === null || heroStage.stage === here?.stage ? words : stageWords({ here: heroStage, run, counts, ...said_focus });

  /**
   * ONE CARD, wired: the library's picture inside this desk's frame.
   *
   * `stage` is handed to the FIRST focused card only, and it is the whole of
   * what the removed prose band used to say: the stage's quiet line, its own
   * numbers, its refusal. The long half — the recorder's sentences and the
   * clause about the arrangement — goes into the same card's `Full note`, in
   * front of the picture's own caption, under a lead that names which stage is
   * speaking.
   */
  const card = (c: ProtCell, focused: boolean, withStage: boolean): JSX.Element => {
    const label = desk.label(c.id);
    const clauseId = c.clauseId ?? c.id;
    return (
      <ChartCard
        key={c.id}
        id={c.id}
        label={label}
        focused={focused}
        // THE ONE VISIBLE LINE — the LIBRARY'S own derived prose slot
        // (`src/prot/def.ts` declares `howToRead` as derived and the library
        // writes it at every read). `null` for a view that declares no encoding
        // surface to derive one from, and the card then says nothing.
        howToRead={desk.proseOf(c.id).find((p) => p.slot === 'howToRead')?.text ?? null}
        // EMPTY, for every library chart: `VizLine` draws its own legend inside
        // its SVG whenever it is split into two or more series, and the library
        // offers no way to turn that off — so chips here would say chain A and
        // chain B twice. The chips the design asks for are on the viewer well
        // below, which is this desk's own frame. (A finding, reported.)
        legend={[]}
        stage={withStage ? { mark: cardWords.mark, line: cardWords.line, facts: cardWords.facts, refusal: cardWords.refusal } : null}
        // THE FOCUS AND THE CURSOR, WHEN THEY DISAGREE — on the FOCUSED card
        // only, because that is where the reader is looking and the fact is
        // about what they are looking at. `null` on a rail tile and whenever
        // the two agree (`./workbench/panel.ts` · `focusVsCursor`).
        cursorElsewhere={focused ? elsewhere : null}
        footLeft={c.foot}
        /*
          AND ON THE RIGHT OF THAT SAME LINE: WHAT A SELECTION MADE SOMEWHERE
          ELSE DID TO THIS PICTURE.

          The author's most-repeated complaint about this desk was that the
          charts do not look connected — and they were right about what they
          saw while the crossfilter underneath was working: no pane ever SAID it
          had been narrowed by a gesture made in another pane. A connection
          nobody can see is the same as no connection.

          So the pane says it, in the register the footer already uses: a count,
          on the line of counts, with the source named by its DECLARED name
          because the focus slot can afford it. The facts are the cell's
          (`./protCells.tsx` · `narrowingOf`, counted with the library's own
          predicates off the rows the picture drew); the words are the rules
          layer's (`./workbench/charts.ts` · `narrowingSaid`). `null` when
          nothing is selected elsewhere, and then the footer is what it was.

          NO STAGE ATTRIBUTION IN A FOOTER ANY MORE — ONE OWNER PER QUESTION.
          The question is *which stage produced the picture I am looking at*,
          and the stepper answers it now that the bar and `aria-current` follow
          the FOCUS: press any tile and the bar moves to its stage. The fact was
          being printed on eight cards at once; it is one press away instead.

          IT IS NOT THE LAST COPY OF ANYTHING, which is the check this desk owes
          before a clause is cut: the stage is on the stepper and in the card's
          own note (`workbench/panel.ts` · `StageWords.eyebrow`), and step 1's
          `no act, no commit` is in that note's account and in the accessible
          name of its own stepper control (`workbench/steps.ts` ·
          `focusLabelOf`). What DOES change is what the page says at a glance
          about a tile whose stage is not the focused one — named in
          {@link NotHere}.
        */
        footRight={narrowingSaid(c.narrowing, 'focus')}
        // THE LONG NOTE, BEHIND THE DISCLOSURE AND NEVER DELETED: this is the
        // caption the desk always had, with every silence it counts — and, on
        // the focused card, the stage's own sentences in front of it.
        note={
          withStage ? (
            <>
              <p style={{ margin: '0 0 6px' }}>
                <span style={{ fontFamily: 'var(--pw-font-mono)', fontSize: 10.5, opacity: 0.6, marginRight: 4 }}>the stage that landed this</span> {cardWords.eyebrow}
              </p>
              {/* A STEP'S OWN ACCOUNT OF ITSELF, when it has one: step 1 landed
                  the whole residues table through the parse rather than through
                  an act, and that is the paragraph that says so. */}
              {cardWords.account === null ? null : <p style={{ margin: '0 0 6px' }}>{cardWords.account}</p>}
              {cardWords.sentences.map((sentence) => (
                <p key={sentence.slice(0, 48)} style={{ margin: '0 0 6px' }}>
                  {sentence}
                </p>
              ))}
              <p style={{ margin: '10px 0 6px' }}>
                <span style={{ fontFamily: 'var(--pw-font-mono)', fontSize: 10.5, opacity: 0.6, marginRight: 4 }}>this picture</span>
              </p>
              {c.caption}
            </>
          ) : (
            (c.caption ?? null)
          )
        }
        noteLabel="Full note"
        noteAria={`the full note for ${label}`}
        clear={liveViews.has(clauseId) ? { label: `clear the ${label} selection`, onPress: () => void view.clear(clauseId, `clear ${label}`) } : null}
        // THE ONE RULE FOR WHERE A HANDLE IS OFFERED LIVES IN `handleOf`, so a
        // card and a tile can never disagree about it: it answers `null` for
        // the pane in the focus, whose slot belongs to the cursor.
        arrange={handleOf(c.id)}
        height="fill"
      >
        <ChartFrame>
          {(size) =>
            c.id === STRUCTURE_VIEW ? <ViewerBox chips={chainChips(counts, ink)}>{c.render(size)}</ViewerBox> : c.render(size)
          }
        </ChartFrame>
      </ChartCard>
    );
  };

  /**
   * A STAGE THAT WILL NOT RUN HERE, AS A CARD — the author's instruction:
   * *"for not-available, show the widget and tell inside it a text to tell why
   * it's not there."*
   *
   * Where the picture would be, the card says why there is no picture. There is
   * NO chart inside it and no frame pretending to be one: stages 5 and 6
   * declare no views at all, and an empty axis would be the lie this desk
   * exists to avoid. The short form is the reason's own first clause; the whole
   * measured paragraph is behind the same `Full note` press every other card
   * has.
   */
  const blockedCard = (b: BlockedCard, focused: boolean): JSX.Element => (
    <ChartCard
      key={b.id}
      id={`stage:${b.id}`}
      label={`${b.name} — ${b.tag}`}
      focused={focused}
      howToRead={null}
      legend={[]}
      footLeft={b.recommendation === undefined ? b.tag : `${b.recommendation.figures} · ${b.tag}`}
      // the stepper carries which step this card belongs to (see `card` above);
      // the footer keeps the KIND of blocked, which the stepper's word under
      // the mark also carries and which is this card's own subject
      footRight={null}
      note={
        <>
          <p style={{ margin: '0 0 6px' }}>
            <span style={{ fontFamily: 'var(--pw-font-mono)', fontSize: 10.5, opacity: 0.6, marginRight: 4 }}>{b.recommendation === undefined ? 'what this step would answer' : 'what this step answered'}</span> {b.label}
          </p>
          <p style={{ margin: 0 }}>{b.why}</p>
        </>
      }
      noteLabel="Full note"
      noteAria={b.recommendation === undefined ? `the whole reason ${b.name} will not run on this build` : `what a model said at ${b.name}, what it cited, what was refused and what the judge read`}
      clear={null}
      // A BLOCKED STEP LANDED NO COMMIT, so its press ALWAYS parts the focus
      // from the cursor — this card is the one a reader is most often looking
      // at when the two disagree, and the line is folded from the two facts
      // rather than from the press that got here.
      cursorElsewhere={focused ? elsewhere : null}
      height="fill"
    >
      {/*
        A STEP THAT RAN SHOWS WHAT IT SAID; a step that will not run shows why.
        Same card, same slot, same `Full note` — what differs is that one of
        them has an answer, and the answer is drawn in the register this page
        keeps for something a model said (`workbench/ChartCard.tsx` ·
        `Recommendation`).
      */}
      {b.recommendation === undefined ? (
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8, flex: '1 1 0', minHeight: 0, padding: '6px 0' }}>
          <p style={{ margin: 0, fontFamily: 'var(--pw-font-serif)', fontSize: focused ? 17 : 12.5, lineHeight: 1.45, color: 'var(--pw-prose)' }}>{b.short}</p>
          <p style={{ margin: 0, fontSize: focused ? 12.5 : 11, lineHeight: 1.45, color: 'var(--pw-mid-2)' }}>{b.label}</p>
        </div>
      ) : (
        <Recommendation
          {...b.recommendation}
          focused={focused}
          /*
            THE READER HAS STEPPED BEHIND THE RANKING — derived here rather than
            at fold time, because the cursor moves and the answer does not. It
            is the two facts and no press (`workbench/panel.ts` ·
            `rankingVsCursor`), so it is right after a seek from the record
            drawer exactly as it is after a press on the stepper.
          */
          behind={rankingVsCursor(hotspots?.landed ?? null, state.activePathIds, state.cursor)}
          {...(onSelectPicks === undefined || b.recommendation.rows.length === 0
            ? {}
            : {
                select: {
                  // NOT MARKED FROM A LITERAL: the residues are the ones on the
                  // answer, which are the ones the act landed
                  label: `select these ${String(b.recommendation.rows.length)} residues across the desk`,
                  onPress: () => onSelectPicks(b.recommendation === undefined ? [] : b.recommendation.rows.map((row) => row.residue)),
                },
              })}
          {...(onRetryHotspots === undefined || !b.recommendation.retryable
            ? {}
            : {
                retry: {
                  // THE KIND DECIDES, IN LAYER 3 — this composition asks
                  // `retryable` and never works out its own eligibility
                  label: retryLabelOf(asking),
                  busy: asking,
                  onPress: onRetryHotspots,
                },
              })}
          {...(onPaintByRank === undefined || b.recommendation.rows.length === 0
            ? {}
            : {
                paint: {
                  /*
                    WHICH WAY THE CONTROL GOES IS READ OFF THE RECORD — the
                    encoding fold at the cursor (`desk.bound`), never a flag
                    this component keeps. So the label is right after a reload,
                    after a seek behind the rebind's own commit, and after a
                    rebind made from anywhere else; a remembered boolean would
                    be a second idea of a fact the log already holds.
                  */
                  label: paintLabelOf(rankBound, b.recommendation.rows.length, rankAbsent),
                  onPress: () => onPaintByRank(rankBound),
                },
              })}
        />
      )}
    </ChartCard>
  );

  /**
   * ONE TILE, wired — a name, the def's own word for what it draws, and what it
   * counts at this cursor.
   *
   * `said` is the cell's own foot line when the picture has one and the
   * LIBRARY'S OWN REFUSAL SENTENCE when it has not: a cell whose column no act
   * has landed reports `null` for its count, and at that cursor the refusal is
   * the truth about that picture. It is not a paraphrase — it is the sentence
   * the session collected from this very session before the stages ran
   * (`src/prot/session.ts` · `probeTheUnlandedColumns`), which is the same
   * sentence the focused card shows where its marks would be.
   */
  const tile = (c: ProtCell, wide: boolean): JSX.Element =>
    /*
      THE PANE IS LIFTED INTO THE FOCUS, AND THIS IS ITS HOME. The box is held
      open rather than collapsed, which is the whole price of *a focus change
      swaps, it does not reflow* — collapsing it would put every pane after it
      back on the move (`./workbench/ChartCard.tsx` · `PaneHome` argues it in
      full). It is still a drop target, so a reader can arrange where this pane
      will settle while it is still up there.
    */
    c.id === slots.focus ? (
      <PaneHome key={c.id} id={c.id} label={desk.label(c.id)} said={homeSaid(desk.label(c.id))} arrange={handleOf(c.id)} />
    ) : (
    /*
      THE ONE PANE THAT SAYS IT RATHER THAN DRAWING IT — and the measurement is
      the argument.

      The 3D view in a right-column pane was 282×114 with a canvas of 282×67:
      an EMPTY BLACK BOX. It is the one pane whose content is a WebGL canvas
      rather than marks, so it cannot show a crossfilter the way a scatter can
      (it recolours, and at 67px that is invisible); its shape is wrong there
      (the design draws the molecule roughly square); and a camera cannot be
      fitted to a box of that aspect. An empty frame reads as broken, which is
      the one thing the honesty floor forbids — so the pane says, in its own
      words, that this picture is drawn in the focus, and a press puts it there.
      Its COUNT stays on it, because the card it comes from is the only place
      `185 residues · 2 chains drawn` is stated.
    */
    c.id === STRUCTURE_VIEW ? (
      <ChartTile
        key={c.id}
        id={c.id}
        label={desk.label(c.id)}
        said={`${c.foot ?? ''} — the 3D viewer draws in the focus, where a camera can be fitted to the molecule. Press to bring it here.`}
        /*
          AND IT IS HONEST ABOUT THE CROSSFILTER HERE TOO, which matters most at
          exactly this size: promoted, the molecule RECOLOURS under a clause from
          elsewhere, and in a 282×73 rail pane that recolouring would be
          invisible even if the canvas were drawn. In the rail this pane is words
          already, so the words carry the narrowing sentence — the same fold,
          the same counts, read where the picture cannot show them.
        */
        narrowed={narrowingSaid(c.narrowing, 'tile')}
        arrange={handleOf(c.id)}
        promote={{ label: promoteChartLabel(desk.label(c.id)), onPress: () => setPromoted({ stage: here?.stage ?? null, id: c.id }) }}
      />
    ) : (
    <ChartTile
      key={c.id}
      id={c.id}
      label={desk.label(c.id)}
      said={c.foot ?? data.refusals[c.clauseId ?? c.id] ?? null}
      /*
        AND WHETHER ITS MARKS CAN BE PRESSED BY HAND — folded against the
        INSTRUMENT'S own width, which is an upper bound on any pane inside it,
        so a clause here means no pane on this page could give these marks a
        pointer-sized target (`./workbench/charts.ts` · `reachClause` carries
        the measurement and the finding). `null` for a picture whose gesture is
        not a press on a mark, and `null` again the moment a crossfilter narrows
        the marks enough — the clause is derived and corrects itself.
      */
      reach={c.marks === undefined ? null : reachClause(laid.w, c.marks, chartPad)}
      /*
        AND WHAT A SELECTION MADE IN ANOTHER PANE DID TO THIS ONE — the short
        form, because a tile's figure line cannot hold the source's declared
        name as well as its counts (`./workbench/charts.ts` · `narrowingSaid`,
        room `'tile'`; the focus slot says the long one). A tile that stayed
        silent while another pane narrowed it is the whole of the author's
        complaint, and it is silent now only when nothing is selected.
      */
      narrowed={narrowingSaid(c.narrowing, 'tile')}
      wide={wide}
      arrange={handleOf(c.id)}
      promote={{ label: promoteChartLabel(desk.label(c.id)), onPress: () => setPromoted({ stage: here?.stage ?? null, id: c.id }) }}
    >
      {/*
        THE LIBRARY'S OWN PICTURE, at whatever size the rail gives it — and LIVE:
        a pick in it is a real commit, and the crossfilter it triggers is
        visible in every other tile at once, which is the reason this layout
        exists at all. The 3D well keeps its own frame here too, without the
        chain chips, which need width this size has not got.
      */}
      <ChartFrame>{(size) => c.render(size)}</ChartFrame>
    </ChartTile>
    ));
  /**
   * THE RAIL IS THE HOMES — not a split by the shape each picture wants.
   *
   * That inversion is the packet. The shapes decide the geometry ONCE
   * ({@link stripCount}); after that a home is furniture and a pane sits in the
   * home the record gives it. A square picture a reader drags into a strip home
   * gets a wide box and reads a little worse there — that is their own choice,
   * and it costs nobody else's pane a pixel.
   */
  const wide = slots.strip.flatMap(paneOf);
  // At the narrowest stop four equal slots left 65 px for each live drawing.
  // Apply the same plot floor as the rail, plus ChartTile's padding and border.
  // Scroll just the strip when needed. A thumbnail would disable selection.
  const stripSlotWidth = markFloor(chartPad).width + 2 * (8 + 1);
  const tall = slots.column.flatMap(paneOf);
  /**
   * AND THE COLUMN'S OWN TRACKS: a pane that DRAWS takes `1fr`, the one that
   * says it instead takes its content's height.
   *
   * A word pane in a `1fr` row is the same waste the three blocked cards were —
   * it held a 127px row for two lines of text while the scatter beside it
   * wanted every pixel. This is the ONE thing a slot cannot decide for its
   * occupant, and therefore the one place the swap law bends: a swap that takes
   * the desk's single word pane out of the column changes that slot's track
   * from `auto` to `1fr`, which resizes the panes above it. It is named here
   * rather than hidden, and `tests/prot-arrangement.smoke.test.ts` asserts both
   * cases — the drawing-to-drawing swap to the pixel, and this one as itself.
   */
  const columnTrack = (c: ProtCell): string => (c.id === STRUCTURE_VIEW ? 'auto' : 'minmax(0, 1fr)');
  /** The steps that will not run here and are not the one in the focus. */
  const waiting = cards.filter((b) => b.id !== promotedId);

  // ── LAYER 2: the components ──────────────────────────────────────────────
  return (
    <div
      ref={root}
      className="vzf pw-scope"
      style={{
        fontFamily: 'var(--pw-font-sans)',
        fontSize: 13,
        color: 'var(--pw-ink)',
        /*
          THE INSTRUMENT FITS THE WINDOW — and the height is `height`, not
          `min-height`, which is the whole fix.
          A grid whose own height is INDEFINITE sizes an `fr` row to its
          CONTENT, so the rail's seven tiles (84px each, by their own floor)
          grew the row past the window and the page scrolled by exactly their
          overflow: measured 1,004px in a 900px window before this line. With a
          definite height the row is the space that is left, the rail scrolls
          inside itself, and `ChartFrame` finally has the definite box it needs
          to measure.
          `minmax(160px, 1fr)` keeps a floor under the pictures, and `overflow`
          stays VISIBLE: in a window too short for the bands the content spills
          and the PAGE scrolls, which is honest degradation — clipping a picture
          to nothing would not be.
        */
        height: 'calc(100dvh - var(--brand-bar, 0px))',
        display: 'grid',
        gridTemplateRows: 'auto auto auto minmax(160px, 1fr)',
        // the record drawer is absolutely positioned at the bottom edge of THIS
        // box, which is the viewport's height
        position: 'relative',
      }}
    >
      {/* THE NAME, in the slot the design reserves for it. The def's own claim
          about this desk is a sentence, not a name, and rides the record. */}
      {/*
        THE HEADER ANSWERS "WHAT AM I LOOKING AT", and the commit line is the
        same question about TIME rather than about the entry — so it belongs
        here, beside the id, the deposited title and the method.

        It is the ONE thing on screen that says which point in the run the
        pictures come from, and the stepper's whole purpose is to move that
        point, so it stays visible and correct through EVERY press: a seek moves
        it, and a press that only focuses (step 1, or any of the three that will
        not run) leaves it alone, which is the truth. It is derived from the
        READ's own answer and never from what this page believes the cursor to
        be (`web/src/protRows.ts` · `ResiduesNow.cursor`, and the page folds the
        sentence).
      */}
      <WorkbenchHeader
        title={name}
        entry={credit.entry}
        entryTitle={credit.title.toLowerCase()}
        method={methodLine(credit)}
        at={
          <>
            {rowsNote.line}
            {/*
              AND WHAT THIS PAGE'S OWN ACTS LAST GOT WRONG. It rode the
              selection row for one round, which was a bug: that row only
              renders when there IS a selection, so a refused act would have
              been silent. An alert belongs where it cannot be conditional.
            */}
            {notice === null ? null : (
              <span role="alert" style={{ fontSize: 11.5, color: 'var(--pw-refuse-ink)' }}>
                ⚠ {notice}
              </span>
            )}
          </>
        }
        searchAgain="New search"
        onSearchAgain={onSearchAgain}
      />

      {/*
        NOTHING BETWEEN THE HEADER AND THE STEPPER ANY MORE.

        The counted-facts band was DUPLICATION, every line of it: `185 residues
        · 2 chains` is the structure card's own foot, `224 contacts, 21
        cross-chain` is the pair table's, the kinds are in the interface card's
        full note, and `6 steps declared — 3 landed · 3 will not run` is the six
        marks themselves, which a reader can count and which say it in a better
        register than prose. So the band is gone rather than re-shuffled, and
        the two things in it that were NOT duplicates went to where they belong:
        the commit line to the header above, and the selection row below — which
        appears only when there IS a selection, because *"no selection — click a
        mark"* is an instruction and not a fact (named in {@link NotHere}, since
        dropping it drops a discoverable affordance).
      */}
      {/* THE STEPPER IS THE CURSOR — the control the whole page turns on */}
      <StageStepper steps={steps} label={STEPPER_LABEL} refusedSeek={said} onSeek={press} />

      {/*
        THE RECORD — drawn LAST and written FIRST, and the order in the markup
        is deliberate.

        It is absolutely positioned at the bottom edge of this box, so where it
        sits on screen does not depend on where it sits in the DOM. Where it
        sits in the DOM decides two other things: what a reader tabs to, and
        what `tests/prot-cursor.smoke.test.ts` finds. That test opens
        `[aria-expanded="false"]` blindly, one at a time, to reach an act's own
        seek control — so the first thing it meets has to be this bar (which
        opens and reveals the act rows) and not a card's `Full note` behind the
        panel, which an open drawer COVERS and Playwright then refuses to click.
        The act rows are the first thing inside, for the same reason.

        Never below a page scroll
        (`workbench/Chrome.tsx` · `RecordDrawer` argues the shape). Everything
        that was under the cards is in here, in the same four disclosures, plus
        the two sentences the removed panel used to fold: the dashboard's own
        declared summary and this desk's claim about itself. `record` is what the
        PAGE adds — its credit, its provenance and the static-build note.
      */}
      <RecordDrawer
        label={`open the record: ${state.commits.length.toLocaleString('en-US')} commits, ${state.gaps.length.toLocaleString('en-US')} refused requests, ${checks.length.toLocaleString('en-US')} data checks, the ${table} table at the cursor, the recorder’s own account, what this page does without, and this entry’s credit`}
        title={
          <>
            <Count>{state.commits.length.toLocaleString('en-US')}</Count> commits · <Count>{state.gaps.length.toLocaleString('en-US')}</Count> refused requests · <Count>{checks.length.toLocaleString('en-US')}</Count> data checks · the {table} table at the cursor · the
            recorder’s account · what this page does without · the credit
          </>
        }
      >
        {/*
          THE ACTS, FIRST IN THE DRAWER — every stage's, in dispatch order, each
          row seeking to its own commit. This is where the stepper's carets went.
        */}
        <div style={{ display: 'grid', gap: 14, marginBottom: 14 }}>
          {stages
            .filter((stage) => stage.acts.length > 0)
            .map((stage) => (
              <Disclosure key={stage.stage} shape="card" label={actsLabelOf(stage)} title={<>{`Stage ${stage.number.toLocaleString('en-US')} · ${stage.label}`} <Count>{stage.acts.length.toLocaleString('en-US')}</Count></>}>
                <StageDetail stage={stage} run={run} onSeek={seek} say={setSaid} />
              </Disclosure>
            ))}
        </div>
        <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 20rem), 1fr))' }}>
          <Disclosure shape="card" label={`the commit log, ${state.commits.length.toLocaleString('en-US')} commits`} title={<>Commit log <Count>{state.commits.length.toLocaleString('en-US')}</Count></>}>
            <CommitLog commits={state.commits} onSeek={(id) => void view.seek(id)} />
          </Disclosure>
          <Disclosure shape="card" label={`every request the session refused, ${state.gaps.length.toLocaleString('en-US')} of them`} title={<>Every request the session refused <Count>{state.gaps.length.toLocaleString('en-US')}</Count></>}>
            <GapsPanel gaps={state.gaps} heading={false} />
          </Disclosure>
          <Disclosure shape="card" label={`what the data checks said, ${checks.length.toLocaleString('en-US')} of them`} title={<>What the data checks said <Count>{checks.length.toLocaleString('en-US')}</Count></>}>
            {checks.length === 0 ? (
              <p style={{ margin: 0 }}>the definition&rsquo;s own checks and this surface&rsquo;s own found nothing to report on this entry</p>
            ) : (
              <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>
                {checks.map((check) => (
                  <li key={check}>{check}</li>
                ))}
              </ul>
            )}
          </Disclosure>
          <Disclosure shape="card" label={`the ${table} table at the cursor`} title={<>The {table} table at the cursor</>}>
            {/* READ-ONLY, and at the cursor: the version keys the grid's blocks, so a
                seek and a refresh both empty them rather than painting old rows */}
            <Sheet className="pw-scope" data={sheetPort} table={table} cursor={state.cursor} version={state.sources?.[table]?.version} height={320} />
          </Disclosure>
        </div>
        <div style={{ display: 'grid', gap: 14, marginTop: 14 }}>
          {/* THE RECORDER'S OWN ACCOUNT OF THE WHOLE RUN, in full and in order — the
              focused card quotes the first few of a stage's; this is all of them */}
          {narrativeTitle(run) === null ? null : (
            <Disclosure shape="card" label={narrativeTitle(run) ?? ''} title={narrativeTitle(run)}>
              <RunNarrative run={run} />
            </Disclosure>
          )}
          <Disclosure shape="card" label={ABOUT_TITLE} title={ABOUT_TITLE}>
            {summary === undefined ? null : (
              <p style={{ margin: '0 0 6px' }}>
                <span style={{ fontFamily: 'var(--pw-font-mono)', fontSize: 10.5, opacity: 0.6, marginRight: 4 }}>summary</span>{' '}
                <ProseText text={summary.text} refs={summary.refs} onSeek={(id) => void view.seek(id)} onBookmark={desk.seekBookmark} describeCommit={desk.describeCommit} />
              </p>
            )}
            <p style={{ margin: 0 }}>
              <span style={{ fontFamily: 'var(--pw-font-mono)', fontSize: 10.5, opacity: 0.6, marginRight: 4 }}>this desk</span> {claim}
            </p>
            {/*
              AND WHAT THE RECORDED ARRANGEMENT NAMES THAT THIS DESK HAS NO PANE
              FOR — said once, and the trace is never rewritten to match, because
              that would forge the record of an act
              (`./workbench/arrangement.ts` · `arrangementSaid`; the library's own
              sheet keeps the same law). Absent when there is nothing to say.
            */}
            {arrangementSaid(arranged.missing).map((sentence) => (
              <p key={sentence.slice(0, 40)} style={{ margin: '6px 0 0' }}>
                <span style={{ fontFamily: 'var(--pw-font-mono)', fontSize: 10.5, opacity: 0.6, marginRight: 4 }}>the arrangement</span> {sentence}
              </p>
            ))}
          </Disclosure>
          {/*
            THE BOOT'S OWN ACCOUNT — where the boot report's DETAIL went when the
            list stopped being the status display.

            The author's ruling put one centred line under the stepper and took
            the eight-row list off the boot screen; this is the other half of
            that sentence, and it is the half that keeps it honest. *335,217
            bytes read, no total — the content-length is the size of what came
            over the wire and these are the decoded bytes* is provenance, and
            the gzip trap in it cost a packet to learn; *3 gestures, 3 refused
            by the library* is how this desk knows its own pipeline claim is
            true. Detail belongs in the record, and **"we simplified the screen"
            is how honesty gets quietly dropped.**

            Absent where a host reports no boot — which is every build but the
            served one (`web/src/protServed.tsx`).
          */}
          {boot.length === 0 ? null : (
            <Disclosure shape="card" label={BOOT_TITLE} title={<>{BOOT_TITLE} <Count>{boot.length.toLocaleString('en-US')}</Count></>}>
              <BootLog steps={boot} label={BOOT_TITLE} />
            </Disclosure>
          )}
          <Disclosure shape="card" label={NOT_HERE_TITLE} title={NOT_HERE_TITLE}>
            <NotHere />
          </Disclosure>
          {record}
        </div>
      </RecordDrawer>
      {/*
        WHAT IS SELECTED — and only once something is.

        A live clause is information and the library's own two parts say it in
        their own words; an empty strip is an instruction, and an instruction
        between the stepper and the charts is the paragraph this desk keeps
        removing. So the row is absent at rest and returns the moment a reader
        selects anything, which is also the moment it has something to say.
      */}
      {state.selections.length === 0 && state.saved.length === 0 ? null : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', padding: '5px 24px 6px', background: 'var(--pw-glass-facts)', backdropFilter: 'var(--pw-blur-facts)', WebkitBackdropFilter: 'var(--pw-blur-facts)', borderBottom: '1px solid var(--pw-rule-faint)', minWidth: 0 }}>
          <span style={{ fontFamily: 'var(--pw-font-mono)', fontSize: 10, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--pw-soft)', flex: '0 0 auto' }}>selection</span>
          <span aria-hidden style={{ flex: '0 0 1px', alignSelf: 'stretch', background: 'var(--pw-rule-divider)' }} />
          <SelectionChips
            // `pw-scope` is how this desk's tokens reach INSIDE a library part
            // that re-roots `.vzf` on itself — the library's own `className`
            // door, never a selector into its markup (a finding, reported).
            className="pw-scope"
            selections={state.selections}
            cleared={state.cleared}
            links={state.links}
            labels={Object.fromEntries(state.views.map((v) => [v.viewId, desk.label(v.viewId)]))}
            onClear={(id) => void view.clear(id, `clear ${desk.label(id)}`)}
            // NOT point-free: the chip strip wires this straight to a DOM handler,
            // and a bare `view.clearAll` would receive the click EVENT as the
            // commit's own words.
            onClearAll={() => void view.clearAll()}
            onSetPolarity={(id, exclude) => void view.setPolarity(id, exclude, `${exclude ? 'exclude' : 'keep'} the ${desk.label(id)} selection`)}
            onSave={(id) => {
              const saved = window.prompt(`Save the ${desk.label(id)} selection as…`);
              if (saved !== null && saved.trim() !== '') desk.savePicture(saved.trim(), { viewId: id });
            }}
          />
          {state.saved.length === 0 ? null : (
            <SavedSelections className="pw-scope" saved={state.saved} selections={state.selections} labels={Object.fromEntries(state.views.map((v) => [v.viewId, desk.label(v.viewId)]))} onApply={desk.applyPicture} />
          )}
        </div>
      )}

      {/*
        THE INSTRUMENT, AS AN L — the focus centre-left, a strip of tiles along
        the bottom, a column of tiles down the right.

        The shape is ASPECT RATIO and nothing else: the design drew the surface
        run at 3.4 : 1 and the cross-chain bars at 3.9 : 1, and the Ramachandran
        at 1 : 1 — so what wants WIDTH waits along the bottom and what wants a
        SQUARE (or rows, which want height) waits down the side
        (`workbench/charts.ts` · `shapeOfView`, read off the def's own
        `chartKind`).

        `minHeight: 0` is load-bearing on every track and every scrollable
        child — the classic grid overflow trap. Without it a child's content
        height wins over its track's, the row grows past the window and the page
        scrolls, which is the one thing this layout may not do.

        THE FOCUS SLOT IS A FIXED SHAPE, deliberately: letting it follow the
        chart in it is the obvious next step and the author asked to see the
        fixed version first, because an area that moves under every press is
        disorienting. The report carries the measurement of what that costs the
        square-ish pictures.
      */}
      <div
        ref={instrument}
        style={{
          /*
            THE LAST ROW OF THE PAGE'S GRID, named from the end — and it has to
            be named.
            The page declares four row tracks and the band above this one comes
            and goes with the reader's own selection, so an implicitly placed
            child lands in whichever track is next: with no selection the
            instrument sat in an `auto` track and the `1fr` one below it took
            208px of empty space (measured: a 541px focus in a 749px gap).
            `-2 / -1` is the last track whatever is above it, and an empty
            `auto` track collapses to nothing.
          */
          gridRow: '-2 / -1',
          minHeight: 0,
          display: 'grid',
          /*
            THE RIGHT COLUMN SCALES BUT CANNOT BECOME USELESS: `clamp(16rem,
            22vw, 22.5rem)` — 256px at its floor, 360px at its ceiling, which is
            where the design drew it. A chart column narrowed past legibility is
            worse than one that stops shrinking, and the floor is the width at
            which a scatter still reads as a shape.
            DEGRADATION, stated: below about 700px of window the focus slot is
            narrower than this column and the instrument is cramped. It does NOT
            reflow — the column does not move under the strip and the strip does
            not wrap — because this is an instrument for a desk, and a second
            layout for a phone is a different product.
          */
          /*
            AND THE READER MAY MOVE IT. `columnTracks(null)` IS the expression
            above, spelled from its own numbers (`./workbench/charts.ts` ·
            `COLUMN_CLAMP`, the one owner of them) plus a 10px DIVIDER TRACK
            between the two columns; a share from the reader replaces the two
            outer tracks with fractions and leaves the divider alone. The `gap`
            is 0 because those ten pixels are now a track: the same ten pixels,
            so the page at rest is unchanged to the pixel and the viewport
            smoke test's numbers still hold.
          */
          gridTemplateColumns: columnTracks(railHeld.share),
          /*
            THE RECLAIMED HEIGHT GOES TO THE TILES, not to the focus slot: the
            author's call. The strip is a BAND of its own — about a third of the
            region, in `fr` and never in pixels, because a tile that draws its
            marks needs a picture's worth of height and every pane of this
            instrument resizes itself to its pane as the window changes. There
            is not one fixed pixel height in here.
          */
          gridTemplateRows: rowTracks(stripHeld.share),
          gap: 0,
          padding: `${String(REGION_PAD.top)}px ${String(REGION_PAD.x)}px ${String(REGION_PAD.bottom)}px`,
        }}
      >
        <div style={{ gridColumn: 1, gridRow: 1, minHeight: 0, minWidth: 0 }}>{promotedCard === null ? (hero === null ? null : card(hero, true, true)) : blockedCard(promotedCard, true)}</div>
        {/*
          THE BOUNDARY BETWEEN THE FOCUS AND THE STRIP BELOW IT — the row the
          `gap` used to be, now a control.

          Its floors: the strip stops where its bars stop being a band rather
          than a line, and the focus stops where it would lose its own axis
          labels — which are also this page's only encoding pickers. Neither is
          a number chosen here (`./workbench/charts.ts` · `dividerFloors`).
        */}
        <div style={{ gridColumn: 1, gridRow: 2, minHeight: 0, minWidth: 0 }}>
          <RegionDivider orientation="horizontal" {...dividerOf('strip')} />
        </div>
        {/*
          THE BOTTOM STRIP — the pictures that want width, as a row of controls.
          They are the wide charts' waiting room: one press puts one of them in
          the focus, where it has the width it was drawn for.
        */}
        {/*
          THE STRIP'S BOXES ARE SLOTS, NOT FLEX ITEMS — and this was a real
          defect, caught in a browser and not by any fold.

          It was `display: flex`, so each tile was sized by its CONTENT: the
          moment one of the strip's homes showed the marker instead of its
          picture, the marker took 141px and the two pictures beside it grew to
          307px each. Measured exactly that way — *pressing column 1 MOVED
          conservation: 24,610 307x150, was 24,610 141x150* — which is the swap
          law broken by the layout rather than by the model. Equal grid columns
          make a strip home the same box whatever is in it, which is what a slot
          has to be.
        */}
        {/* `minHeight: 0` is load-bearing on a grid track, which the `gap`-and-
            flex form did not need: without it a pane's own content height wins
            over the row's, the row grows past the window and the PAGE scrolls —
            and a page scrollbar narrows the whole instrument by its own width,
            which moves every pane. Measured exactly that way once the strip
            became a grid: a column pane at x=974 came back at x=962. */}
        <div style={{
          gridColumn: 1, gridRow: 3, minWidth: 0, minHeight: 0, overflow: 'auto',
          display: 'grid', gap: 10, alignItems: 'stretch',
          gridTemplateColumns: `repeat(${String(Math.max(1, wide.length))}, minmax(${String(stripSlotWidth)}px, 1fr))`,
          gridTemplateRows: `minmax(${String(floors.strip.far)}px, 1fr)`,
        }}>
          {wide.map((c) => tile(c, true))}
        </div>
        {/*
          AND THE BOUNDARY BETWEEN THE FOCUS AND THE RIGHT COLUMN — the one
          with the range, because the column is the pane a reader most often
          wants more or less of. It stops at the width where a scatter still
          reads as a shape (the page's own `16rem`), and at the other end where
          the focus would be no wider than the widest tile.
        */}
        <div style={{ gridColumn: 2, gridRow: '1 / -1', minHeight: 0, minWidth: 0 }}>
          <RegionDivider orientation="vertical" {...dividerOf('rail')} />
        </div>
        {/*
          THE RIGHT COLUMN — the pictures that want a square or rows, and the
          cards of the three steps that will not run here, at their own plan
          steps. It scrolls INSIDE itself: a column cannot hold six things at
          this budget, and growing the page is not an option.
        */}
        {/*
          THE RIGHT COLUMN'S ROWS ARE NOT EQUAL, and that is what makes it read
          as a designed column rather than a fluid one: THE DRAWINGS GET `1fr`
          EACH and the text cards get `auto` — content height and no more. Five
          equal rows gave the two real charts about 120px at 1280×800 while
          three sentences took height they did not need.
        */}
        <div
          style={{
            gridColumn: 3,
            gridRow: '1 / -1',
            minHeight: 0,
            minWidth: 0,
            display: 'grid',
            gap: 10,
            // the drawings get `1fr` each; the ONE card of blocked steps takes
            // its content's height and no more (it was three cards at 59px —
            // 177px of a 583px column for three sentences)
            gridTemplateRows: `${tall.map(columnTrack).join(' ')} ${waiting.length === 0 ? '' : 'auto'}`.trim().replace(/\s+/g, ' '),
            overflow: 'hidden',
          }}
        >
          {tall.map((c) => tile(c, false))}
          {/* NO MARKS TO DRAW AND NOTHING TO FILTER: three steps that will not
              run here, in one card of three rows — each row its own control,
              opening its own card where the whole reason is. */}
          {waiting.length === 0 ? null : (
            <BlockedGroup
              label={waiting.some((b) => b.recommendation !== undefined) ? 'the declared steps of the plan with no picture of their own — what a model said, and which kind of blocked the rest are' : 'the declared steps this build will not run, and which kind of blocked each one is'}
              heading={waiting.some((b) => b.recommendation !== undefined) ? 'declared \u00b7 one ran, the rest will not' : undefined}
              rows={waiting.map((b) => ({ id: b.id, name: b.name, tag: b.tag, short: b.short, promote: { label: promoteCardLabel(b.name, b.recommendation === undefined), onPress: () => setPromoted({ stage: here?.stage ?? null, id: b.id }) } }))}
            />
          )}
        </div>
      </div>

    </div>
  );
}

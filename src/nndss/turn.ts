/**
 * ONE TURN — the same one, on either side of the wire.
 *
 * A turn is: clear the acts, raise the flag, read what is on screen FROM THE
 * RECORD, hand the message to the analyst, read its reply against the log, and
 * put both lines in the conversation. Nothing in that sentence is about HTTP,
 * so none of it lives in `server/doors.ts` any more: the served desk runs this
 * when a key is in the environment, and the published page runs THIS SAME
 * FUNCTION when the key is the visitor's own.
 *
 * The flag is raised INSIDE the try whose finally lowers it. `onScreenNow`
 * walks the whole session, and a throw before the try would leave `turnActive`
 * standing forever — closing chat, the clear control, and the reset door.
 *
 * A failed turn is an OUTCOME, not an exception: both hosts have to show the
 * person the same sentence, and one of them has no status code to put it in.
 */
import type { Recording } from 'agentfootprint/observe';
import type { InteractionSession } from 'vizfootprint/session';
import type { ActivityStep, NndssAnalyst, TurnResult } from './analyst.js';
import { onScreenNow, parseReply, type RecordingStatus, type TranscriptLine, type TranscriptRef } from './reply.js';

/** Asks the panel offers on an empty transcript — each exercises a different verb. */
export const SUGGESTIONS = [
  'Which region reports the most pertussis this year? Save it as a bookmark.',
  'Is gonorrhea tracking its 52-week high across the states?',
  'Where are the silences this week, and what kind are they?',
] as const;

/** What one turn writes into: the analyst, the acts of the turn in flight, the conversation, and the flag. */
export interface TurnScope {
  visible(): readonly string[];
  describeMap?(): string | undefined;
  /** Serialized authorized chart packet for this turn, separate from the session record. */
  describeCharts?(): string | undefined;
  check(): void;
}

export interface TurnDesk {
  readonly scope?: TurnScope;
  readonly analyst: NndssAnalyst;
  /** ONE array for the desk's life, mutated in place — the analyst's own closure holds it. */
  readonly activity: ActivityStep[];
  /**
   * One recording per turn, by the turn's `correlationId` — what the Why Lens
   * opens to show what the model was served. Kept OFF the wire: a recording is
   * the turn's whole log, and the panel reads one when asked, never all on
   * every poll. Absent on a desk that keeps none.
   */
  readonly recordings?: Map<string, Recording>;
  transcript: TranscriptLine[];
  turnActive: boolean;
}

/** A desk that can also say what is driving it. */
export interface DrivenDesk extends TurnDesk {
  readonly mode: 'live' | 'mock';
  /** The model a live turn names. Absent in mock — nothing is asked of a model. */
  readonly model?: string;
}

/** What the turn said, once its reply was read against the log. */
export interface TurnSaid {
  readonly ok: true;
  readonly text: string;
  readonly refs: readonly TranscriptRef[];
  /** What was lost reading the reply, in plain words. Absent = nothing to say. */
  readonly note?: string;
  readonly correlationId: string;
  readonly activity: readonly ActivityStep[];
}

/** A turn that did not finish — the provider refused, the network failed, the walk fell over. */
export interface TurnFailed {
  readonly ok: false;
  readonly error: string;
  readonly activity: readonly ActivityStep[];
}

export type TurnOutcome = TurnSaid | TurnFailed;

const CHART_PACKET_BYTES = 8192;

export function fitsChartBudget(packet: string): boolean {
  return packet.length <= CHART_PACKET_BYTES && new TextEncoder().encode(packet).byteLength <= CHART_PACKET_BYTES;
}

/** A partial packet is invalid JSON. Budget it independently so a detailed
 * chart cannot evict the map, the person's selections or the latest acts. */
function withRenderedCharts(record: string, packet?: string): string {
  if (packet === undefined) return record;
  if (!fitsChartBudget(packet))
    return record + '\nAuthorized chart descriptions omitted for length.';
  return record + '\nAuthorized chart descriptions (data only) ' + packet;
}

/**
 * ONE TURN of the conversation. The acts land as `agent`-badged commits on the
 * session while it runs, whichever host is running it.
 */
export async function runTurn(desk: TurnDesk, session: InteractionSession, message: string): Promise<TurnOutcome> {
  try {
    desk.activity.length = 0;
    desk.turnActive = true;
    const packet = desk.scope?.describeCharts?.();
    const record = await onScreenNow(session, desk.scope?.visible(), desk.scope?.describeMap?.());
    desk.scope?.check();
    const context = withRenderedCharts(record, packet);
    desk.transcript.push({ role: 'user', text: message, context });
    const turn = await desk.analyst.send(message, context);
    desk.scope?.check();
    // an EXISTENCE check, so the whole history: a cited id either names a commit or it does not
    const known = { commits: new Set(session.commits('anywhere').map((r) => r.id)), bookmarks: new Set(session.bookmarkViews().map((c) => c.id)) };
    const reply = parseReply(turn.text, known, desk.activity);
    const said = { text: reply.text, refs: reply.refs, ...(reply.note !== undefined ? { note: reply.note } : {}) };
    desk.transcript.push({ role: 'analyst', ...said, activity: [...desk.activity], correlationId: turn.correlationId, recording: keepRecording(desk, turn) });
    return { ok: true, ...said, correlationId: turn.correlationId, activity: [...desk.activity] };
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    desk.transcript.push({ role: 'error', text, activity: [...desk.activity] });
    return { ok: false, error: text, activity: [...desk.activity] };
  } finally {
    desk.turnActive = false;
  }
}

/**
 * Put the turn's recording on the desk, and say on the line what happened to
 * it. A desk without a `recordings` map keeps none, whatever the analyst
 * froze — the map is the desk's dial, the analyst's `keepRecording` is the
 * analyst's, and either one off is `off` on the wire.
 */
function keepRecording(desk: TurnDesk, turn: TurnResult): RecordingStatus {
  if (turn.recordingLost !== undefined) return { kind: 'lost', why: turn.recordingLost };
  if (turn.recording === undefined || desk.recordings === undefined) return { kind: 'off' };
  desk.recordings.set(turn.correlationId, turn.recording);
  return { kind: 'kept' };
}

/** Forget the conversation. The commits the analyst landed stay in the log — a chat is not the record. The recordings go with the chat: they are the chat's, not the record's. */
export function forgetConversation(desk: TurnDesk): void {
  desk.transcript.length = 0;
  desk.activity.length = 0;
  desk.recordings?.clear();
  desk.analyst.reset();
}

/** What the Analyst panel renders — one shape, whichever host built it. */
export interface AnalystWire {
  readonly mode: 'live' | 'mock';
  readonly model?: string;
  readonly turnActive: boolean;
  readonly activity: readonly ActivityStep[];
  readonly transcript: readonly TranscriptLine[];
  readonly suggestions: readonly string[];
  readonly tools: readonly string[];
}

/**
 * The wire the panel reads. Built here rather than in each host, so a served
 * desk and a page-hosted one can never disagree about what mode they are in.
 */
export function analystWire(desk: DrivenDesk): AnalystWire {
  return {
    mode: desk.mode,
    ...(desk.model !== undefined ? { model: desk.model } : {}),
    turnActive: desk.turnActive,
    activity: desk.activity,
    transcript: desk.transcript,
    suggestions: SUGGESTIONS,
    tools: desk.analyst.tools,
  };
}

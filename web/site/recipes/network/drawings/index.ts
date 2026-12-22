import { drawOnCanvas } from './canvas';
import canvasCode from './canvas.ts?raw';
import type { Drawing } from './contract';
import { drawWithD3 } from './d3';
import d3Code from './d3.ts?raw';

export interface Tool {
  readonly title: string;
  readonly draw: () => Drawing;
  /** The file of `draw`, as it is in this folder. */
  readonly file: string;
  readonly code: string;
}
export const tools = {
  d3: { title: 'D3', draw: drawWithD3, file: 'drawings/d3.ts', code: d3Code },
  canvas: { title: 'Canvas', draw: drawOnCanvas, file: 'drawings/canvas.ts', code: canvasCode },
} satisfies Readonly<Record<string, Tool>>;
export type ToolName = keyof typeof tools;

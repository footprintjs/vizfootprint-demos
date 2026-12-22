import { lineAt, wordsOf, type Drawing } from './contract';

/** A canvas has no elements and no classes: every line, box and word is painted. */
export function drawOnCanvas(): Drawing {
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d')!;

  return {
    element: canvas,
    paint({ picture, width, height, box, look }) {
      const sharp = window.devicePixelRatio;
      Object.assign(canvas, { width: Math.ceil(width * sharp), height: Math.ceil(height * sharp) });
      Object.assign(canvas.style, { width: `${width}px`, height: `${height}px` });
      pen.setTransform(sharp, 0, 0, sharp, 0, 0);
      const style = getComputedStyle(canvas);
      const colour = (name: string) => style.getPropertyValue(`--${name}`);

      for (const line of picture.edges) {
        const on = look(line), is = (state: string) => on.includes(state);
        pen.strokeStyle = pen.fillStyle = colour(is('focused') ? 'ring' : is('chosen') ? 'accent' : is('faded') ? 'faint' : 'line');
        pen.lineWidth = is('focused') ? 5 : is('chosen') || is('pointed') ? 3 : 1.25;
        pen.stroke(new Path2D(line.path));
        pen.beginPath();
        for (const { x, y } of line.arrow!) pen.lineTo(x, y);
        pen.fill();
      }
      for (const thing of picture.nodes) {
        const on = look(thing), is = (state: string) => on.includes(state);
        const frame = (grow: number) => {
          pen.beginPath();
          pen.roundRect(thing.x - box.width / 2 - grow, thing.y - box.height / 2 - grow, box.width + 2 * grow, box.height + 2 * grow, 7 + grow);
        };
        frame(0);
        pen.fillStyle = colour(is('chosen') ? 'accent' : is('reached') ? 'tint' : 'card');
        pen.strokeStyle = colour(is('chosen') || is('reached') ? 'accent' : is('faded') ? 'faint' : 'line');
        pen.lineWidth = is('reached') || is('pointed') ? 2.5 : 1.25;
        pen.setLineDash(on.startsWith('faded') ? [4, 3] : []);
        pen.fill();
        pen.stroke();
        pen.setLineDash([]);
        if (is('focused')) {
          frame(4);
          pen.strokeStyle = colour('ring');
          pen.lineWidth = 3;
          pen.stroke();
        }
        Object.assign(pen, { font: `600 ${box.text}px ${style.fontFamily}`, textAlign: 'center', textBaseline: 'middle' });
        pen.fillStyle = colour(is('chosen') ? 'on-accent' : is('faded') ? 'soft' : 'ink');
        wordsOf(thing.key).forEach((word, i, all) => pen.fillText(word, thing.x, thing.y + lineAt(i, all.length, box.text)));
      }
    },
  };
}

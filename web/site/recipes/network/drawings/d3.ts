import { select } from 'd3-selection';
import { lineAt, wordsOf, type Drawing } from './contract';

/** D3 joins the marks to SVG. The colours are in the style sheet. */
export function drawWithD3(): Drawing {
  const svg = select(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
  const lines = svg.append('g'), boxes = svg.append('g');

  return {
    element: svg.node()!,
    paint({ picture, width, height, box, look }) {
      svg.attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height);

      const line = lines.selectAll('g').data(picture.edges).join((enter) => {
        const g = enter.append('g');
        g.append('path');
        g.append('polygon');
        return g;
      }).attr('class', (d) => `line ${look(d)}`);
      line.select('path').attr('d', (d) => d.path);
      line.select('polygon').attr('points', (d) => d.arrow!.map(({ x, y }) => `${x},${y}`).join(' '));

      const thing = boxes.selectAll('g').data(picture.nodes).join((enter) => {
        const g = enter.append('g');
        g.append('rect');
        return g;
      }).attr('class', (d) => `box ${look(d)}`).attr('transform', (d) => `translate(${d.x},${d.y})`);
      thing.select('rect').attr('rx', 7).attr('x', -box.width / 2).attr('y', -box.height / 2)
        .attr('width', box.width).attr('height', box.height);
      thing.selectAll('text').data((d) => wordsOf(d.key)).join('text').attr('font-size', box.text)
        .attr('y', (_, i, all) => lineAt(i, all.length, box.text)).text((word) => word);
    },
  };
}

import type { Draw } from './contract.js';
import { Share } from './share.js';

export default function Donut(props: Draw) {
  return <Share {...props} donut />;
}

import type { Draw } from './contract.js';
import { Smooth } from './smooth.js';

export default function AreaSpline(props: Draw) {
  return <Smooth {...props} area />;
}

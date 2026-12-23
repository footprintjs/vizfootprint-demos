import { createRoot } from 'react-dom/client';
import 'vizfootprint/ui/styles.css';
import '../network-page/look.css';
import './style.css';
import { Page } from './Page';
import { openFlights } from './session';

const page = openFlights();
void page.view.refresh().then(() => createRoot(document.getElementById('root')!).render(<Page page={page} />));

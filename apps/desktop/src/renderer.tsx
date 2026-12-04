/*apps/desktop/src/renderer.tsx*/

import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// renders the app with index.css (to avoid inline css) and 3rd party utf8 symbols

const container = document.getElementById('root');
if (!container) throw new Error('index.html has no #root element');
const root = createRoot(container);
root.render(<App />);
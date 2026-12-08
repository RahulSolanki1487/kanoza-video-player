import 'bootstrap/dist/css/bootstrap.min.css';
import '@kanoza/player/define';
import { createRoot } from 'react-dom/client';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<App />);

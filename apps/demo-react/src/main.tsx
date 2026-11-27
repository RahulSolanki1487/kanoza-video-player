import 'bootstrap/dist/css/bootstrap.min.css';
import '@kinora/player/define';
import { createRoot } from 'react-dom/client';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<App />);

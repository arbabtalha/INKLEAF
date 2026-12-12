import { createRoot } from 'react-dom/client';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/lora/600.css';
import '@fontsource/carlito/400.css';
import '@fontsource/carlito/700.css';
import '@fontsource/caladea/400.css';
import '@fontsource/caladea/700.css';
import '@fontsource/arimo/400.css';
import '@fontsource/arimo/700.css';
import '@fontsource/tinos/400.css';
import '@fontsource/tinos/700.css';
import '@fontsource/cousine/400.css';
import '@fontsource/cousine/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/noto-nastaliq-urdu/400.css';
import '@fontsource/noto-naskh-arabic/400.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/shell.css';
import './styles/start-screen.css';
import './styles/ribbon.css';
import './styles/editor.css';
import './styles/panes.css';
import './styles/dialogs.css';
import './styles/print.css';
import App from './app/App';

const root = document.getElementById('root');
if (!root) throw new Error('INKLEAF needs a #root element');

createRoot(root).render(
  <App />,
);

import { language, setLanguage } from './i18n';
import { applyAppearance } from './appearance';
import '@fontsource-variable/inter';
import '@fontsource-variable/manrope';
import '@fontsource-variable/noto-sans-devanagari';
import '@fontsource-variable/newsreader';
import { render } from 'solid-js/web';
import App from './App';
import './tokens.css';
import './styles.css';
import './parity.css';
import './refinements.css';
import './round4.css';
import './layout-fixes.css';
setLanguage(language());
render(() => <App />, document.getElementById('root')!);

if ('serviceWorker' in navigator && import.meta.env.PROD)
  void navigator.serviceWorker.register('/sw.js');

applyAppearance();
matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyAppearance);

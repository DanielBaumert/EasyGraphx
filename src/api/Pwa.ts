/** Installing EasyGraphx as an app (PWA) and offline use through the service worker in public/sw.js. */

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

let deferred: InstallEvent | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

export function registerServiceWorker() {
  // Only the built app (the dev server serves modules that change all the time) and only over http(s).
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(err => console.warn('Service worker not registered', err)); });
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e as InstallEvent; emit(); });
  window.addEventListener('appinstalled', () => { deferred = undefined; emit(); });
}

/** The browser offers installing (Chrome, Edge, …). */
export const canInstall = () => !!deferred;
export const onInstallChange = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export async function install(): Promise<boolean> {
  const d = deferred;
  if (!d) return false;
  await d.prompt();
  const { outcome } = await d.userChoice;
  deferred = undefined;
  emit();
  return outcome === 'accepted';
}

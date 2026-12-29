interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredPrompt: InstallPromptEvent | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
  });
}

export async function installAsApp(): Promise<{ ok: boolean; message: string }> {
  let registered = false;
  if ('serviceWorker' in navigator) {
    try {
      await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
      registered = true;
    } catch {
      registered = false;
    }
  }
  if (deferredPrompt) {
    const prompt = deferredPrompt;
    deferredPrompt = null;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    return choice.outcome === 'accepted'
      ? { ok: true, message: 'INKLEAF was installed as an app.' }
      : { ok: false, message: 'The install prompt was dismissed; no app was installed.' };
  }
  if (!registered) return { ok: false, message: 'This browser could not register the offline app shell. Try a current browser with service workers enabled.' };
  return { ok: false, message: 'The offline app shell is registered. Use the browser menu → Install app / Add to Home Screen to finish installation.' };
}

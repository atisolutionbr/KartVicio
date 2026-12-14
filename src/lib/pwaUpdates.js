const interval = 5 * 60 * 1000;
const versionSelector = 'meta[name="kartvicio-version"]';
let writes = 0;

export async function trackWrite(send) {
  writes++;
  try {
    return await send();
  } finally {
    writes--;
  }
}

export function startPwaUpdates() {
  const current = document.querySelector(versionSelector)?.content;
  if (!current) return;

  let checking = false;
  let reloading = false;
  let retry;
  let registration;
  const edited = new Set();
  const editable = 'input, textarea, select, [contenteditable="true"]';
  function remember(event) {
    if (event.target.matches?.(editable)) edited.add(event.target);
  }
  document.addEventListener('input', remember, true);
  document.addEventListener('change', remember, true);

  function busy() {
    for (const field of edited) {
      if (!field.isConnected) edited.delete(field);
    }
    return writes || edited.size || document.activeElement?.matches(editable) ||
      document.querySelector('[role="dialog"], [role="alertdialog"], [aria-busy="true"]');
  }

  async function check() {
    if (checking || reloading || document.hidden || !navigator.onLine) return;
    checking = true;
    clearTimeout(retry);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const options = { cache: 'no-store', signal: controller.signal };
    try {
      const result = await fetch('/version.json', options);
      if (!result.ok || !result.headers.get('content-type')?.includes('application/json')) return;
      const { version } = await result.json();
      if (!version || version === current) return;
      // A rolling deployment can briefly serve HTML from a different release.
      const html = await fetch('/index.html', options);
      if (!html.ok) return;
      const next = new DOMParser().parseFromString(await html.text(), 'text/html');
      if (next.querySelector(versionSelector)?.content !== version) return;
      if (document.hidden || !navigator.onLine) return;
      if (busy()) {
        retry = setTimeout(check, 30000);
        return;
      }
      const key = 'kartvicio:reload-version';
      try {
        if (sessionStorage.getItem(key) === version) return;
        sessionStorage.setItem(key, version);
      } catch { /* Storage may be disabled in private browsing. */ }
      reloading = true;
      registration?.update().catch(() => {});
      window.location.reload();
    } catch {
      // Keep the running page usable on a slow network or during deployment.
    } finally {
      clearTimeout(timeout);
      checking = false;
    }
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', check);
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
      .then(value => { registration = value; })
      .catch(error => console.warn('Atualização do PWA indisponível', error.message));
  }
  window.addEventListener('pageshow', check);
  window.addEventListener('online', check);
  document.addEventListener('visibilitychange', check);
  window.setInterval(check, interval);
  check();
}

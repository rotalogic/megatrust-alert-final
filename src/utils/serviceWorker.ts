/** The worker is built only for production, so the dev server never has one to confuse hot reload. */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('[sw] Gagal mendaftar:', err));
  });
}

/** The cached login answer must not outlive the login, or a shared phone stays signed in offline. */
export async function clearCachedSession(): Promise<void> {
  if (!('caches' in window)) return;
  await caches.delete('megat-session');
}

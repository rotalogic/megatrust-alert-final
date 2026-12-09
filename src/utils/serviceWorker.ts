/** The worker is built only for production, so the dev server never has one to confuse hot reload. */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('[sw] Gagal mendaftar:', err));
  });
}

/** Called before sign-out: a shared phone must not keep receiving this account's quake alerts. */
export async function dropPushSubscription(): Promise<void> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    await fetch('/api/push/subscription', {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
      signal: AbortSignal.timeout(5000),
    }).catch(() => undefined);
    await subscription.unsubscribe();
  } catch {
    // signing out must never be blocked by a push cleanup that failed
  }
}

/** The cached login answer must not outlive the login, or a shared phone stays signed in offline. */
export async function clearCachedSession(): Promise<void> {
  if (!('caches' in window)) return;
  await caches.delete('megat-session');
}

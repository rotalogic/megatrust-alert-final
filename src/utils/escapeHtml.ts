const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/**
 * Leaflet popups, tooltips and div icons take an HTML string. Place names come from OpenStreetMap
 * and the quake feeds, which anyone can influence, so every value put into such a string goes through here.
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ENTITIES[ch]);
}

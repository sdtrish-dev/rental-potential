/**
 * Formats booked-viewing timestamps in the visitor's own local timezone.
 * Must run client-side, not at build time - the static build happens on a
 * server in an arbitrary (usually UTC) timezone, which would otherwise bake
 * in the wrong local time for whoever's actually looking at the page.
 */
export function initViewingTimes(): void {
  document.querySelectorAll<HTMLElement>("[data-viewing-at]").forEach((el) => {
    const iso = el.dataset.viewingAt;
    if (!iso) return;

    const formatted = new Date(iso).toLocaleString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });

    el.textContent = `📅 ${formatted}`;
    el.hidden = false;
  });
}

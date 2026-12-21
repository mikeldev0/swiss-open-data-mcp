export const release = {
  startedAt: '2026-12-21T20:17:00Z',
  tools: [
    'swiss_basel_rhine_level',
    'swiss_basel_parking',
    'swiss_zurich_parking',
    'swiss_zurich_lake_weather',
    'swiss_elevation_profile',
    'swiss_pollen',
    'swiss_federal_vote_results',
    'swiss_fso_find_table',
    'swiss_fso_read_table',
  ],
};

/** Later additions share the first tool's cutoff, even across daylight saving changes. */
export function remainingMs(startedAt = release.startedAt, now = Date.now()): number {
  const age = now - Date.parse(startedAt);
  return age >= 0 ? Math.max(0, 7 * 24 * 60 * 60 * 1000 - age) : 0;
}

function unreadTools() {
  try {
    const stored = (localStorage.getItem('seen-actions') ?? '').split(',');
    const seen = release.tools.filter((id) => stored.includes(id));
    const current = release.tools.find((id) => location.pathname.endsWith(`/docs/actions/${id}/`));
    if (current && !seen.includes(current)) {
      seen.push(current);
      localStorage.setItem('seen-actions', seen.join(','));
    }
    return release.tools.filter((tool) => !seen.includes(tool));
  } catch {
    // Without storage, leave the catalogue unmarked.
    return [];
  }
}

export function markNewActions(): void {
  const marker = document.querySelector<HTMLTemplateElement>('#new-action');
  const delay = remainingMs();
  if (!marker || !delay) return;
  const refresh = () => {
    for (const dot of document.querySelectorAll('.new-action')) dot.remove();
    if (!remainingMs()) return;
    for (const tool of unreadTools()) {
      const links = `[data-action-list] a[href$="/docs/actions/${tool}/"]`;
      for (const link of document.querySelectorAll(links))
        link.appendChild(marker.content.cloneNode(true));
    }
    for (const count of document.querySelectorAll('[data-action-count]')) {
      if (count.closest('details')?.querySelector('.new-action'))
        count.appendChild(marker.content.cloneNode(true));
    }
  };
  window.addEventListener('pageshow', refresh);
  window.addEventListener('storage', refresh);
  setTimeout(refresh, delay);
}

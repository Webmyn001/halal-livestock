import { request } from './apiClient';

const VISITOR_KEY = 'hl.visitor.id';
const SENT_KEY = 'hl.visitor.sent';

function visitorId(): string | null {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `visitor-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

/**
 * Sends one anonymous visit beacon per tab. The API dedupes by browser and day, so a
 * refresh or a second tab cannot inflate the admin visitor graph.
 */
export function trackVisit(): void {
  try {
    if (sessionStorage.getItem(SENT_KEY)) return;
    const id = visitorId();
    if (!id) return;
    sessionStorage.setItem(SENT_KEY, '1');
    void request<{ recorded: boolean }>({
      method: 'POST',
      url: '/analytics/visit',
      data: { visitorId: id },
    }).catch(() => {
      // Analytics must never block the app if the API is briefly unavailable.
    });
  } catch {
    // Private browsing can deny storage; skip tracking rather than failing startup.
  }
}

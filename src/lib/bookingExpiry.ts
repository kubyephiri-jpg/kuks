// Same rule as the backend: a request lapses after 24 hours or once its check-in day has passed.
export function isOpenRequest(b: { status: string; checkIn: string; heldAt?: any; createdAt?: any }) {
  if (b.status !== "awaiting_business_response") return false;
  const since = (b.heldAt ?? b.createdAt)?.toMillis?.();
  return b.checkIn >= new Date().toLocaleDateString("en-CA") && (!since || Date.now() - since <= 24 * 3600e3);
}

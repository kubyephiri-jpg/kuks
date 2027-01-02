import { BACKEND_URL } from "@/lib/config";

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Same rule as the backend: free until the business accepts, or 48 hours or more before check-in.
export function cancelFee(b: { status: string; checkIn?: string; totalPrice?: number; nights?: number }) {
  if (b.status !== "confirmed" || Date.parse(`${b.checkIn}T00:00:00+02:00`) - Date.now() >= 48 * 3600e3) return 0;
  return Math.round((b.totalPrice ?? 0) / Math.max(2, b.nights ?? 1));
}

export async function bookingAction(id: string, action: "cancel" | "seen-cancel" | "checkin/confirm", token?: string) {
  const res = await fetch(`${BACKEND_URL}/api/bookings/${id}/${action}`, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? `Action failed (${res.status})`);
  }
}

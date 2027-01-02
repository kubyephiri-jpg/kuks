import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { playSound } from "@/lib/sounds";
import { bookingAction } from "@/lib/cancel";

// Shows until the owner taps OK, including at the next login.
export default function BusinessCancelAlert({ bookings, user }: { bookings: any[]; user: { getIdToken: () => Promise<string> } | null }) {
  const [closed, setClosed] = useState<string[]>([]);
  const item = bookings.find((b) => b.status === "cancelled" && b.businessSeenCancel === false && !closed.includes(b.id));
  useEffect(() => (item ? playSound("bcancel") : undefined), [item?.id]);
  if (!item) return null;
  return createPortal(
    <div style={{ position: "fixed", inset: 0, zIndex: 10500, background: "rgba(0,0,0,0.8)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ background: "#0e140e", borderRadius: 16, padding: 20, textAlign: "center", color: "#fff", width: "100%", maxWidth: 340 }}>
        <strong>Booking cancelled</strong>
        <p style={{ margin: "10px 0 16px", fontSize: "0.82rem" }}>{item.guestName} cancelled {item.roomName} for {item.checkIn}.</p>
        <button style={{ width: "100%", height: 42, borderRadius: 12, background: "#3a7d44", border: "none", color: "#fff", fontWeight: 700 }}
          onClick={async () => { setClosed((c) => [...c, item.id]); bookingAction(item.id, "seen-cancel", await user?.getIdToken()).catch(console.error); }}>OK</button>
      </div>
    </div>, document.body);
}

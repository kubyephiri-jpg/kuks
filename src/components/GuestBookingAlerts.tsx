import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, query, updateDoc, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { playSound } from "@/lib/sounds";

type Update = { id: string; status: string; roomName?: string; roomsRequested?: number; expired?: boolean };

// Shows unseen accept / reject / cancel updates to the guest who made the booking.
export default function GuestBookingAlerts() {
  const { user } = useAuth();
  const [updates, setUpdates] = useState<(Update & { guestId: string })[]>([]);
  // Popups already closed with OK, so they stay closed even if saving that fails.
  const [dismissed, setDismissed] = useState<string[]>([]);

  useEffect(() => {
    setUpdates([]);
    if (!user) return;
    const q = query(collection(db, "bookings"), where("guestId", "==", user.uid));
    return onSnapshot(q, (snap) => setUpdates(snap.docs
      .map((d) => ({ ...(d.data() as any), id: d.id }))
      .filter((b) => b.guestSeenUpdate === false && ["confirmed", "rejected", "cancelled"].includes(b.status))),
      (err) => console.error("Guest alerts failed:", err));
  }, [user]);

  const item = updates.find((b) => b.guestId === user?.uid && !dismissed.includes(`${b.id}:${b.status}`));
  const key = item ? `${item.id}:${item.status}` : "";

  useEffect(() => {
    if (!item) return;
    return playSound(item.status === "confirmed" ? "accept" : item.status === "rejected" ? "noroom" : "bcancel");
  }, [key]);

  if (!item) return null;
  const many = (item.roomsRequested ?? 1) > 1;
  const message = item.status === "confirmed" ? "Your booking request was accepted."
    : item.status === "cancelled" ? "The business cancelled your booking. You will get a full refund."
    : item.expired ? "The business did not respond in time. Your payment will be refunded."
    : item.status === "rejected" ? `${many ? "Rooms" : "Room"} not available. Your payment will be refunded.`
    : "The business cancelled your booking.";

  return (
    <div role="alertdialog" style={{ position: "fixed", inset: 0, zIndex: 10001, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ width: "100%", maxWidth: 360, background: "#0e140e", borderRadius: 18, padding: 20, color: "#fff", textAlign: "center" }}>
        <p style={{ fontWeight: 700, marginBottom: 6 }}>{item.roomName ?? "Your booking"}</p>
        <p style={{ fontSize: "0.85rem", marginBottom: 16 }}>{message}</p>
        <button
          onClick={() => {
            setDismissed((seen) => [...seen, key]);
            updateDoc(doc(db, "bookings", item.id), { guestSeenUpdate: true }).catch((e) => console.error("Could not mark alert as seen:", e));
          }}
          style={{ width: "100%", height: 44, borderRadius: 12, border: "none", background: "#3a7d44", color: "#fff", fontWeight: 700 }}
        >OK</button>
      </div>
    </div>
  );
}

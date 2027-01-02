import BusinessCancelAlert from "@/components/BusinessCancelAlert";
import { BACKEND_URL } from "@/lib/config";
import { isOpenRequest } from "@/lib/bookingExpiry";
import { useEffect, useState } from "react";
import ReactDOM from "react-dom";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { CalendarCheck, Loader2, Users, X } from "lucide-react";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { playSound } from "@/lib/sounds";

interface PendingBooking {
  id: string;
  guestName: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  nights?: number;
  numAdults?: number;
  numChildren?: number;
  totalPrice: number;
  roomsRequested?: number;
  createdAt?: { seconds: number };
  businessId: string;
  guestPhotoUrl?: string;
  status: string;
  businessCheckedIn?: boolean;
  notificationMessage?: string;
}

export default function GlobalBookingRequestListener() {
  const { user, firebaseUser } = useAuth();
  const [pending, setPending] = useState<PendingBooking[]>([]);
  const [processing, setProcessing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [silenced, setSilenced] = useState<string | null>(null);

  const [open, setOpen] = useState(true);
  const [drag, setDrag] = useState<{ start: number; dy: number } | null>(null);

  useEffect(() => {
    setPending([]);
    if (!user || user.role !== "business") return;
    try {
      const q = query(
        collection(db, "bookings"),
        where("businessId", "==", user.uid),
        orderBy("createdAt", "desc"),
      );
      return onSnapshot(q, (snap) => {
        setPending(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PendingBooking)));
      }, (err) => {
        console.error("Booking listener failed:", err);
        setPending([]);
      });
    } catch (err) {
      console.error("Booking listener failed:", err);
      return undefined;
    }
  }, [user]);

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const mine = user?.role === "business" ? pending.filter((b) => b.businessId === user.uid) : [];
  const requests = mine.filter((b) => isOpenRequest(b));
  const arrivals = mine
    .filter((b) => b.status === "confirmed" && !b.businessCheckedIn && b.checkOut >= today)
    .sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  const booking = requests[0] ?? arrivals[0];
  const isRequest = requests.length > 0;
  const count = isRequest ? requests.length : arrivals.length;

  // Ring until the owner taps Accept or Reject.
  useEffect(() => {
    if (!isRequest || silenced === booking?.id) return;
    return playSound("request", true);
  }, [isRequest, booking?.id, silenced]);

  useEffect(() => { setError(""); if (isRequest) setOpen(true); }, [isRequest, booking?.id]);

  // Slide up as soon as a request is accepted, and start up on reopen.
  useEffect(() => { if (!isRequest) setOpen(false); }, [isRequest, booking?.id]);

  if (!booking) return <BusinessCancelAlert bookings={mine} user={firebaseUser} />;

  const checkIn = async () => {
    setError("");
    setProcessing("checkin");
    try {
      const token = await firebaseUser?.getIdToken();
      const response = await fetch(`${BACKEND_URL}/api/bookings/${booking.id}/checkin/confirm`, {
        method: "POST", headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error();
    } catch {
      setError("Could not check in. Please try again.");
    } finally {
      setProcessing(null);
    }
  };
  const respond = async (decision: "confirmed" | "rejected") => {
    setError("");
    setProcessing(decision);
    setSilenced(booking.id);
    try {
      if (!user) throw new Error("You must be signed in.");
      const token = await firebaseUser?.getIdToken();
      if (!token) throw new Error("Your session has expired. Please sign in again.");
      const response = await fetch(`${BACKEND_URL}/api/bookings/${booking.id}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ decision }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(`Action failed (${response.status}) at ${response.url}: ${body?.message ?? body?.error ?? "please try again."}`);
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Action failed. Please try again.";
      setError(msg);
    } finally {
      setProcessing(null);
    }
  };

  const nights = booking.nights ?? Math.max(1, Math.round(
    (new Date(booking.checkOut).getTime() - new Date(booking.checkIn).getTime()) / 86400000,
  ));
  const partySize = (booking.numAdults ?? 1) + (booking.numChildren ?? 0);

  const modal = (
    <div
      style={{
        position: "fixed", top: 0, left: "50%", zIndex: 10000, width: "100%", maxWidth: 430,
        maxHeight: "100dvh", display: "flex", flexDirection: "column",
        background: "#0e140e", borderRadius: "0 0 20px 20px", boxShadow: "0 8px 40px rgba(0,0,0,0.7)",
        transform: `translate(-50%, calc(${open ? "0px" : "-100% + 36px + env(safe-area-inset-top, 0px)"} + ${drag?.dy ?? 0}px))`,
        transition: drag ? "none" : "transform 0.3s ease",
      }}
    >
      <div style={{ overflowY: "auto", padding: "calc(16px + env(safe-area-inset-top, 0px)) 20px 8px" }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#f5a623", boxShadow: "0 0 6px #f5a623" }} className="animate-pulse" />
            <span style={{ color: "#fff", fontSize: "0.92rem", fontWeight: 700 }}>{isRequest ? "New Booking Request" : "Accepted Booking"}</span>
          </div>
          {count > 1 && (
            <span style={{ background: "rgba(245,166,35,0.15)", color: "#f5a623", fontSize: "0.65rem", fontWeight: 600, padding: "3px 8px", borderRadius: "20px" }}>
              +{count - 1} more
            </span>
          )}
        </div>

        {/* Booking card */}
        <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "14px", padding: "14px", marginBottom: "14px" }}>
          {booking.notificationMessage && <p style={{ color: "#7fd88a", fontSize: "0.78rem", lineHeight: 1.5, marginBottom: "12px" }}>{booking.notificationMessage}</p>}
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
            <div style={{ width: "42px", height: "42px", borderRadius: "50%", background: "rgba(58,125,68,0.2)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              {booking.guestPhotoUrl ? <img src={booking.guestPhotoUrl} alt="" style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }} /> : <span style={{ color: "#7fd88a", fontSize: "0.75rem", fontWeight: 700 }}>
                {booking.guestName.split(" ").filter(Boolean).slice(0, 2).map((n) => n[0]?.toUpperCase()).join("")}
              </span>}
            </div>
            <div className="min-w-0 flex-1">
              <p style={{ color: "#fff", fontSize: "0.88rem", fontWeight: 700 }}>{booking.guestName}</p>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.72rem" }}>{booking.roomName}</p>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            <InfoChip icon={<CalendarCheck size={11} />} label="Check-in" value={booking.checkIn} />
            <InfoChip icon={<CalendarCheck size={11} />} label="Check-out" value={booking.checkOut} />
            <InfoChip icon={<Users size={11} />} label="Party" value={`${partySize} guest${partySize !== 1 ? "s" : ""}`} />
            <InfoChip icon={null} label="Nights" value={`${nights} night${nights !== 1 ? "s" : ""}`} />
          </div>

          <div style={{ marginTop: "10px", borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "10px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ color: "rgba(255,255,255,0.45)", fontSize: "0.72rem" }}>Total (in escrow)</span>
            <span style={{ color: "#fff", fontSize: "0.95rem", fontWeight: 700 }}>K{booking.totalPrice?.toLocaleString()} ZMW</span>
          </div>
        </div>

        {error && (
          <p style={{ color: "#e05a5a", fontSize: "0.7rem", marginBottom: "10px", padding: "6px 10px", background: "rgba(224,90,90,0.1)", borderRadius: "8px" }}>
            {error}
          </p>
        )}

        {isRequest ? (<>
        {/* Action buttons */}
        <div style={{ display: "flex", gap: "10px" }}>
          <button
            onClick={() => respond("rejected")}
            disabled={!!processing}
            style={{
              flex: 1, height: "46px", borderRadius: "12px",
              background: "rgba(224,90,90,0.12)", border: "1px solid rgba(224,90,90,0.35)",
              color: "#e05a5a", fontWeight: 700, fontSize: "0.82rem",
              cursor: processing ? "not-allowed" : "pointer", opacity: processing ? 0.6 : 1,
              display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
            }}
          >
            {processing === "rejected" && <Loader2 size={14} className="animate-spin" />}
            <X size={14} />
            Reject
          </button>
          <button
            onClick={() => respond("confirmed")}
            disabled={!!processing}
            style={{
              flex: 2, height: "46px", borderRadius: "12px",
              background: processing ? "rgba(58,125,68,0.5)" : "#3a7d44",
              border: "none", color: "#fff", fontWeight: 700, fontSize: "0.88rem",
              cursor: processing ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
            }}
          >
            {processing === "confirmed" && <Loader2 size={14} className="animate-spin" />}
            Accept Booking
          </button>
        </div>

        </>) : (
          <button onClick={checkIn} disabled={!!processing || booking.checkIn > today}
            style={{ width: "100%", height: 46, borderRadius: 12, border: "none", background: "#3a7d44", color: "#fff", fontWeight: 700, opacity: booking.checkIn > today ? 0.5 : 1 }}>
            {booking.checkIn > today ? `Check in opens ${booking.checkIn}` : "Check in"}
          </button>
        )}
      </div>
      {/* Panel handle: tap or swipe */}
      <button aria-label={open ? "Slide panel up" : "Pull panel down"}
        // The panel follows the finger; a tap still toggles it.
        onClick={(e) => { if (e.detail === 0) setOpen(!open); }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag({ start: e.clientY, dy: 0 }); }}
        onPointerMove={(e) => { if (drag) setDrag({ ...drag, dy: open ? Math.min(0, e.clientY - drag.start) : Math.max(0, e.clientY - drag.start) }); }}
        onPointerUp={(e) => {
          if (!drag) return;
          const moved = e.clientY - drag.start;
          if (Math.abs(moved) < 8) setOpen(!open);
          else if (Math.abs(drag.dy) > 60) setOpen(!open);
          setDrag(null);
        }}
        onPointerCancel={() => setDrag(null)}
        style={{ height: 36, flexShrink: 0, background: "none", border: "none", touchAction: "none", cursor: "pointer" }}>
        <span style={{ display: "block", width: 48, height: 5, borderRadius: 3, background: "#7fd88a", margin: "0 auto" }} />
      </button>
    </div>
  );

  return <>{ReactDOM.createPortal(modal, document.body)}<BusinessCancelAlert bookings={mine} user={firebaseUser} /></>;
}

// ─── Helper ────────────────────────────────────────────────────────────────────

function InfoChip({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: "8px", padding: "6px 8px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "rgba(255,255,255,0.35)", marginBottom: "2px" }}>
        {icon}
        <span style={{ fontSize: "0.6rem" }}>{label}</span>
      </div>
      <p style={{ color: "rgba(255,255,255,0.75)", fontSize: "0.72rem", fontWeight: 600 }}>{value}</p>
    </div>
  );
}

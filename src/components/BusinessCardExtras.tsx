import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { bookingAction } from "@/lib/cancel";

const btn = { flex: 1, padding: 8, borderRadius: 10, fontSize: "0.72rem", fontWeight: 700, border: "1px solid rgba(58,125,68,0.5)", background: "rgba(58,125,68,0.18)", color: "#7fd88a" } as const;
const overlay = { position: "fixed", inset: 0, zIndex: 11000, background: "rgba(0,0,0,0.85)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 } as const;

export default function BusinessCardExtras({ b, user }: { b: any; user: { getIdToken: () => Promise<string> } | null }) {
  const [photos, setPhotos] = useState<string[]>([]);
  const [viewing, setViewing] = useState<number | null>(null);
  const [info, setInfo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!b.roomId) return;
    getDoc(doc(db, "rooms", b.roomId)).then((s) => {
      const r = s.data();
      const media = (r?.media ?? []).filter((m: any) => m.type !== "video").map((m: any) => m.url);
      setPhotos([...new Set<string>([...(r?.photoUrls ?? []), ...media])]);
    }).catch(() => {});
  }, [b.roomId]);

  const act = async (action: "cancel" | "checkin/confirm", question?: string) => {
    if (question && !window.confirm(question)) return;
    setBusy(true); setError("");
    try { await bookingAction(b.id, action, await user?.getIdToken()); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const today = new Date().toLocaleDateString("en-CA");

  return (
    <>
      {photos.length > 0 && (
        <div style={{ display: "flex", gap: 6, overflowX: "auto", justifyContent: "flex-end" }}>
          {photos.map((url, i) => <img key={url} src={url} alt="Room" onClick={() => setViewing(i)} style={{ width: 44, height: 34, borderRadius: 6, objectFit: "cover", flexShrink: 0 }} />)}
        </div>
      )}
      <p style={{ color: "rgba(255,255,255,0.6)", fontSize: "0.68rem" }}>Luggage: {b.hasLuggage ? "Yes" : "No"}</p>
      <div style={{ display: "flex", gap: 8 }}>
        <button style={btn} onClick={() => setInfo(true)}>Special request{b.specialRequests ? " •" : ""}</button>
        {b.status === "confirmed" && !b.businessCheckedIn && (
          <button style={{ ...btn, opacity: busy || b.checkIn > today ? 0.5 : 1 }} disabled={busy || b.checkIn > today} onClick={() => act("checkin/confirm")}>
            {b.checkIn > today ? `Check in opens ${b.checkIn}` : "Check in"}
          </button>
        )}
        {b.status === "confirmed" && !b.guestCheckedIn && (
          <button style={{ ...btn, color: "#e05a5a", borderColor: "rgba(224,90,90,0.4)", background: "rgba(224,90,90,0.12)" }} disabled={busy}
            onClick={() => act("cancel", "Are you sure you want to cancel this booking? The guest gets a full refund.")}>Cancel</button>
        )}
      </div>
      {error && <p style={{ color: "#e05a5a", fontSize: "0.68rem" }}>{error}</p>}
      {viewing !== null && createPortal(
        <div style={{ ...overlay, padding: 0 }} onClick={() => setViewing(null)}>
          <div style={{ display: "flex", width: "100%", maxWidth: 430, overflowX: "auto", scrollSnapType: "x mandatory" }}>
            {photos.map((url, i) => <img key={url} src={url} alt="Room" ref={(el) => { if (el && i === viewing) el.scrollIntoView({ block: "nearest", inline: "center" }); }} style={{ width: "100%", flexShrink: 0, objectFit: "contain", maxHeight: "80dvh", scrollSnapAlign: "center" }} />)}
          </div>
        </div>, document.body)}
      {info && createPortal(
        <div style={overlay} onClick={() => setInfo(false)}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 380, background: "#0e140e", borderRadius: 16, padding: 16, color: "#fff", fontSize: "0.8rem", lineHeight: 1.8 }}>
            <strong>{b.guestName}</strong>
            <p>Special request: {b.specialRequests || "None"}</p>
            <p>Luggage: {b.hasLuggage ? "Yes" : "No"}</p>
            <p>Adults: {b.numAdults ?? 1} · Children: {b.numChildren ?? 0}</p>
          </div>
        </div>, document.body)}
    </>
  );
}

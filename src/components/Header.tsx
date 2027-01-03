import { BrandLogo } from "@/components/Brand";
import { useInbox } from "@/lib/inbox";
import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";

export default function Header() {
  const inbox = useInbox();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user || user.role !== "guest") {
      setUnreadCount(0);
      return;
    }
    const q = query(
      collection(db, "bookings"),
      where("guestId", "==", user.uid),
      where("guestSeenUpdate", "==", false),
    );
    return onSnapshot(q, (snap) => setUnreadCount(snap.size), (err) => { console.error("Unread booking query failed:", err); setUnreadCount(0); });
  }, [user]);

  return (
    <div
      className="glass-header fixed top-0 left-0 right-0 z-50 px-4 pt-2 pb-1"
      style={{ maxWidth: "430px", margin: "0 auto" }}
    >
      <div className="flex items-center justify-between">
        <div>
          <BrandLogo>
          <div className="flex items-baseline gap-1">
            <span
              className="logo-font text-white leading-none"
              style={{ fontSize: "2.1rem", lineHeight: 1.1 }}
            >
              Zambia
            </span>
            <span
              className="text-white font-light tracking-wide"
              style={{ fontSize: "0.95rem" }}
            >
              Kuchalo
            </span>
          </div>
          <img
            src={`${import.meta.env.BASE_URL}images/flag.png`}
            alt=""
            style={{ display: "block", width: "200px", marginTop: "-8px", pointerEvents: "none", filter: "drop-shadow(0 0 1px rgba(255,255,255,0.6))" }}
          />
          </BrandLogo>
        </div>

        <div style={{ position: "relative" }}>
          <button
            data-testid="button-notification"
            className="glass-card flex items-center justify-center"
            style={{ width: "38px", height: "38px", borderRadius: "50%" }}
            onClick={() => navigate(unreadCount > 0 && !inbox.unread ? "/my-bookings" : "/notifications")}
          >
            <Bell size={16} className="text-white" />
          </button>
          {unreadCount + inbox.unread > 0 && (
            <span style={{ position: "absolute", top: "-4px", right: "-5px", minWidth: "16px", height: "16px", padding: "0 4px", borderRadius: "10px", background: "#c8102e", border: "1.5px solid #000", color: "#fff", fontSize: "0.58rem", fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>
              {unreadCount + inbox.unread > 99 ? "99+" : unreadCount + inbox.unread}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

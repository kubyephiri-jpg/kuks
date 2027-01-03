import { BrandLogo } from "@/components/Brand";
import { useInbox } from "@/lib/inbox";
import { useLocation } from "wouter";
import { Bell } from "lucide-react";

export default function ContributorHeader() {
  const inbox = useInbox();
  const [, navigate] = useLocation();
  return (
    <div
      className="glass-header fixed top-0 left-0 right-0 z-50 px-4 pt-2 pb-1"
      style={{ maxWidth: "430px", margin: "0 auto" }}
    >
      <div className="flex items-center justify-between">
        <div>
          <BrandLogo>
          <div className="flex items-baseline gap-1">
            <span className="logo-font text-white leading-none" style={{ fontSize: "2.1rem", lineHeight: 1.1 }}>
              Zambia
            </span>
            <span className="text-white font-light tracking-wide" style={{ fontSize: "0.95rem" }}>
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
            onClick={() => navigate("/contributor/notifications")}
            className="glass-card flex items-center justify-center"
            style={{ width: "38px", height: "38px", borderRadius: "50%" }}
          >
            <Bell size={16} className="text-white" />
          </button>
          {inbox.unread > 0 && <span style={{ position: "absolute", top: -4, right: -5, minWidth: 16, height: 16, borderRadius: 10, background: "#c8102e", color: "#fff", fontSize: 10, textAlign: "center" }}>{inbox.unread}</span>}
        </div>
      </div>
    </div>
  );
}

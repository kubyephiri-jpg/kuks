import { useSettings } from "@/components/Brand";
import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import { addDoc, collection, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { ArrowLeft } from "lucide-react";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { useInbox } from "@/lib/inbox";

const box = { background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 14, padding: 14 } as const;
const field = { width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 10, background: "#1a211a", color: "#fff", border: "1px solid rgba(255,255,255,0.15)", fontSize: 16 } as const;
const button = { padding: "10px 14px", borderRadius: 10, border: "none", background: "#3a7d44", color: "#fff", fontWeight: 700, fontSize: "0.8rem" } as const;
const when = (t: any) => t?.toDate?.().toLocaleString() ?? "";
const nameOf = (u: any) => u?.businessName || u?.displayName || u?.email || "User";

function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div style={{ height: "100%", overflowY: "auto", maxWidth: 430, margin: "0 auto", background: "#0d120e", color: "#fff", padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button aria-label="Back" onClick={() => window.history.back()} style={{ ...button, padding: 8 }}><ArrowLeft size={16} /></button>
        <h1 style={{ fontSize: "1.2rem", fontWeight: 700 }}>{title}</h1>
      </div>
      {children}
    </div>
  );
}

export function Inbox() {
  const [location] = useLocation();
  const { user } = useAuth();
  const { items, unread, markSeen } = useInbox();
  const messagesOnly = location.endsWith("messages");
  useEffect(() => { if (unread) markSeen(); }, [unread]);
  const shown = messagesOnly ? items.filter((m) => m.to === user?.uid) : items;
  return (
    <Page title={messagesOnly ? "Messages" : "Notifications"}>
      {!shown.length && <p style={{ opacity: 0.6 }}>Nothing here yet.</p>}
      {shown.map((m) => (
        <div key={m.id} style={box}>
          {m.to === user?.uid && <strong>Dear {m.toName},</strong>}
          <p style={{ whiteSpace: "pre-wrap", margin: "6px 0" }}>{m.text}</p>
          <small style={{ opacity: 0.5 }}>Zambia Kuchalo · {when(m.createdAt)}</small>
        </div>
      ))}
    </Page>
  );
}

const READY: Record<string, string[]> = {
  guest: ["I need help with a booking.", "I have not received my refund.", "I paid but my booking does not show."],
  business: ["I have not received my payout.", "I need help with a booking request.", "I need to change my business details."],
  contributor: ["I cannot upload my photos.", "Please change my password or email.", "I need help with a destination."],
};

export function Support() {
  const { user } = useAuth();
  const contacts = useSettings("support");
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const send = async () => {
    if (!user || !text.trim()) return;
    try {
      await addDoc(collection(db, "support"), { fromUid: user.uid, fromName: nameOf(user), email: user.email ?? "", role: user.role, text: text.trim(), createdAt: serverTimestamp() });
      setText(""); setNote("Sent. The admin will reply in your messages.");
    } catch { setNote("Could not send. Please try again."); }
  };
  if (!user) return <Page title="Help & Support"><p>Sign in to contact support.</p></Page>;
  return (
    <Page title="Help & Support">
      {(READY[String(user.role)] ?? READY.guest).map((t) => <button key={t} style={{ ...box, textAlign: "left", color: "#fff" }} onClick={() => setText(t)}>{t}</button>)}
      <textarea rows={5} style={field} value={text} placeholder="Type your message" onChange={(e) => setText(e.target.value)} />
      <button style={button} onClick={send}>Send to admin</button>
      {note && <p>{note}</p>}
      {(contacts.email || contacts.phone) && <p style={{ opacity: 0.7 }}>Or reach us: {[contacts.email, contacts.phone].filter(Boolean).join(" · ")}</p>}
    </Page>
  );
}

export function About() {
  const [text, setText] = useState("");
  useEffect(() => onSnapshot(doc(db, "settings", "about"), (s) => setText(s.data()?.text ?? ""), console.error), []);
  return <Page title="About Zambia Kuchalo"><p style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>{text || "Information coming soon."}</p></Page>;
}


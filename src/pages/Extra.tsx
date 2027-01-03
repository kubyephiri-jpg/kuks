import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import { addDoc, collection, doc, getDocs, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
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
    </Page>
  );
}

export function About() {
  const [text, setText] = useState("");
  useEffect(() => onSnapshot(doc(db, "settings", "about"), (s) => setText(s.data()?.text ?? ""), console.error), []);
  return <Page title="About Zambia Kuchalo"><p style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>{text || "Information coming soon."}</p></Page>;
}

const GROUPS = [["guest", "Clients"], ["business", "Businesses"], ["contributor", "Contributors"]];

export function Admin() {
  const { user, signOut } = useAuth();
  const [tab, setTab] = useState("Send");
  const [role, setRole] = useState("guest");
  const [people, setPeople] = useState<any[]>([]);
  const [to, setTo] = useState("all");
  const [text, setText] = useState("");
  const [about, setAbout] = useState("");
  const [support, setSupport] = useState<any[]>([]);
  const [note, setNote] = useState("");
  const isAdmin = (user?.role as string) === "admin";

  useEffect(() => {
    if (!isAdmin) return;
    getDocs(collection(db, "users")).then((s) => setPeople(s.docs.map((d) => ({ ...d.data(), uid: d.id })))).catch(console.error);
    const a = onSnapshot(doc(db, "settings", "about"), (s) => setAbout(s.data()?.text ?? ""), console.error);
    const b = onSnapshot(collection(db, "support"), (s) => setSupport(s.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }) as any)
      .sort((x, y) => y.createdAt.toMillis() - x.createdAt.toMillis())), console.error);
    return () => { a(); b(); };
  }, [isAdmin]);

  if (!isAdmin) return <Page title="Admin"><p>Sign in with the admin account.</p></Page>;
  const run = (work: Promise<unknown>, done: string) => work.then(() => setNote(done)).catch((e) => setNote(e.message));
  const send = () => {
    if (!text.trim()) return;
    const person = people.find((p) => p.uid === to);
    run(addDoc(collection(db, "messages"), { to: to === "all" ? `all_${role}` : to, toName: person ? nameOf(person) : "", text: text.trim(), createdAt: serverTimestamp() }).then(() => setText("")), "Sent");
  };

  return (
    <Page title="Zambia Kuchalo Admin">
      <div style={{ display: "flex", gap: 6 }}>
        {["Send", "Support", "About"].map((t) => <button key={t} onClick={() => { setTab(t); setNote(""); }} style={{ ...button, flex: 1, opacity: tab === t ? 1 : 0.5 }}>{t}</button>)}
      </div>
      {tab !== "About" && (
        <div style={{ display: "flex", gap: 6 }}>
          {GROUPS.map(([key, label]) => <button key={key} onClick={() => { setRole(key); setTo("all"); }} style={{ ...box, flex: 1, padding: 8, color: "#fff", borderColor: role === key ? "#7fd88a" : undefined }}>{label}</button>)}
        </div>
      )}
      {tab === "Send" && <>
        <select style={field} value={to} onChange={(e) => setTo(e.target.value)}>
          <option value="all">Everyone in this group (notification)</option>
          {people.filter((p) => p.role === role).map((p) => <option key={p.uid} value={p.uid}>{nameOf(p)}</option>)}
        </select>
        <textarea rows={6} style={field} value={text} placeholder="Message" onChange={(e) => setText(e.target.value)} />
        <button style={button} onClick={send}>Send</button>
      </>}
      {tab === "Support" && support.filter((s) => s.role === role).map((s) => (
        <div key={s.id} style={box}>
          <strong>{s.fromName}</strong> <small style={{ opacity: 0.6 }}>{s.email}</small>
          <p style={{ whiteSpace: "pre-wrap", margin: "6px 0" }}>{s.text}</p>
          <small style={{ opacity: 0.5 }}>{when(s.createdAt)}</small>
          <button style={{ ...button, display: "block", marginTop: 8 }} onClick={() => { setTo(s.fromUid); setTab("Send"); }}>Reply</button>
        </div>
      ))}
      {tab === "About" && <>
        <textarea rows={12} style={field} value={about} onChange={(e) => setAbout(e.target.value)} />
        <button style={button} onClick={() => run(setDoc(doc(db, "settings", "about"), { text: about }), "Saved")}>Save</button>
      </>}
      {note && <p>{note}</p>}
      <button style={{ ...button, background: "#8a1f2d" }} onClick={() => { if (window.confirm("Are you sure you want to log out?")) signOut().then(() => window.location.assign("/")); }}>Log out</button>
    </Page>
  );
}

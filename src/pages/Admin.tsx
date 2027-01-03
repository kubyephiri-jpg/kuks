import { useEffect, useState } from "react";
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword, verifyBeforeUpdateEmail } from "firebase/auth";
import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { Headphones, Home, Info, LogOut, MessageSquare, Settings as Cog } from "lucide-react";
import { auth, db } from "@/lib/firebase";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { useAuth } from "@/context/AuthContext";
import { BrandLogo, useSettings } from "@/components/Brand";
import "./admin.css";

const GROUPS = [["guest", "Clients", "client"], ["business", "Businesses", "business"], ["contributor", "Contributors", "contributor"]];
const nameOf = (u: any) => u?.businessName || u?.displayName || u?.email || "User";
const millis = (x: any) => x.createdAt?.toMillis?.() ?? 0;

function Avatar({ p }: { p: any }) {
  return p?.profileImageUrl ? <img className="adm-av" src={p.profileImageUrl} alt="" /> : <span className="adm-av">{nameOf(p).charAt(0).toUpperCase()}</span>;
}

function useList(name: string, on: boolean) {
  const [list, setList] = useState<any[]>([]);
  useEffect(() => {
    if (!on) return;
    return onSnapshot(collection(db, name), (s) => setList(s.docs.map((d) => ({ ...d.data({ serverTimestamps: "estimate" }), id: d.id }) as any).sort((a, b) => millis(b) - millis(a))), console.error);
  }, [name, on]);
  return list;
}

function SendCard({ role, title, one, people, preset }: { role: string; title: string; one: string; people: any[]; preset?: any }) {
  const [search, setSearch] = useState("");
  const [person, setPerson] = useState<any>(null);
  const [all, setAll] = useState(false);
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const pick = (p: any) => { setPerson(p); setSearch(nameOf(p)); setNote(""); };
  useEffect(() => { if (preset) { pick(preset); setAll(false); } }, [preset]);

  const q = search.trim().toLowerCase();
  // Matches the start of the first name, surname or whole name.
  const matches = q && !person ? people.filter((p) => p.role === role && [nameOf(p), ...nameOf(p).split(/\s+/)].some((w) => w.toLowerCase().startsWith(q))) : [];

  const send = async () => {
    if (!text.trim() || (!all && !person)) return setNote(all || person ? "Type a message first." : `Choose a ${one} from the list, or tick Send to all.`);
    if (all && !window.confirm(`Send this to all ${title.toLowerCase()}?`)) return;
    try {
      await addDoc(collection(db, "messages"), { to: all ? `all_${role}` : person.id, toName: all ? "" : nameOf(person), role, text: text.trim(), createdAt: serverTimestamp() });
      setText(""); setNote("Message sent.");
    } catch (e) { setNote((e as Error).message); }
  };

  return (
    <section className="adm-card">
      <h2>{title}</h2>
      <p className="adm-dim">Search for a {one} to send a message</p>
      <input value={search} disabled={all} placeholder={`Search ${title.toLowerCase()}...`} onChange={(e) => { setSearch(e.target.value); setPerson(null); }} />
      <div className="adm-results">
        {matches.map((p) => <button key={p.id} className="adm-row" onClick={() => pick(p)}><Avatar p={p} />{nameOf(p)}</button>)}
        {q && !person && !matches.length && <p className="adm-dim">No {one} found with that name. Try a different name or check the spelling.</p>}
      </div>
      <textarea rows={4} maxLength={500} value={text} placeholder="Type your message here..." onChange={(e) => setText(e.target.value)} />
      <small className="adm-dim">{text.length}/500</small>
      <div className="adm-line">
        <label><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Send to all</label>
        <button className="adm-btn" onClick={send}>Send</button>
      </div>
      {note && <p role="status">{note}</p>}
    </section>
  );
}

function SupportPanel({ support, people, onReply }: { support: any[]; people: any[]; onReply: (role: string, p: any) => void }) {
  const [role, setRole] = useState("guest");
  const list = support.filter((s) => s.role === role);
  return (
    <section className="adm-card">
      <h2>Help and Support</h2>
      <div className="adm-line">
        <div>{GROUPS.map(([key, label]) => <button key={key} className={`adm-tab ${role === key ? "on" : ""}`} onClick={() => setRole(key)}>{label}</button>)}</div>
        <small className="adm-dim">{list.length} requests</small>
      </div>
      <div className="adm-scroll">
        {!list.length && <p className="adm-dim">No requests yet.</p>}
        {list.map((s) => {
          const p = people.find((x) => x.id === s.fromUid) ?? { id: s.fromUid, displayName: s.fromName };
          return (
            <div key={s.id} className="adm-request">
              <Avatar p={p} />
              <strong>{s.fromName}</strong>
              <span>{s.text}</span>
              <small className="adm-dim">{s.createdAt.toDate().toLocaleString()}</small>
              <button className="adm-btn ghost" onClick={() => onReply(role, p)}>Reply</button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function SettingsPage({ user, refresh }: { user: any; refresh: () => unknown }) {
  const brand = useSettings("brand");
  const contacts = useSettings("support");
  const [form, setForm] = useState<Record<string, string>>({});
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const loginEmail: string = auth.currentUser?.email ?? user.email;
  const val = (k: string, saved?: string) => form[k] ?? saved ?? "";
  const set = (k: string) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true); setNote("");
    try { await work(); setNote(done); } catch (e) { setNote((e as Error).message); }
    setBusy(false);
  };
  const upload = (file: File | undefined, save: (url: string) => Promise<unknown>) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setNote("The image must be 2MB or smaller.");
    run(async () => save((await uploadToCloudinary(file, "kuchalo_business_photos")).url), "Image updated.");
  };

  const saveAll = () => run(async () => {
    const email = val("email", loginEmail).trim();
    const newEmail = email !== loginEmail;
    if (form.next || newEmail) {
      if (!form.current) throw new Error("Enter your current password to change your email or password.");
      if (form.next && (form.next.length < 8 || form.next !== form.confirm)) throw new Error("New passwords must match and have at least 8 characters.");
      await reauthenticateWithCredential(auth.currentUser!, EmailAuthProvider.credential(loginEmail, form.current));
      if (form.next) await updatePassword(auth.currentUser!, form.next);
      if (newEmail) await verifyBeforeUpdateEmail(auth.currentUser!, email);
    }
    await setDoc(doc(db, "settings", "brand"), { name: val("brand", brand.name || "Zambia Kuchalo") }, { merge: true });
    await setDoc(doc(db, "settings", "support"), { email: val("sEmail", contacts.email), phone: val("sPhone", contacts.phone) });
    await updateDoc(doc(db, "users", user.uid), { displayName: val("name", user.displayName) });
    setForm({}); await refresh();
  }, form.email && form.email !== loginEmail ? "Saved. Open the link sent to your new email to finish changing it." : "Changes saved.");

  const field = (label: string, k: string, saved?: string, type = "text") => (
    <label className="adm-field">{label}<input type={type} value={val(k, saved)} onChange={set(k)} /></label>
  );
  const filePicker = (label: string, save: (url: string) => Promise<unknown>) => (
    <label className="adm-btn">{label}<input type="file" accept="image/png,image/jpeg,image/svg+xml" hidden onChange={(e) => { upload(e.target.files?.[0], save); e.target.value = ""; }} /></label>
  );

  return (
    <>
      <section className="adm-card">
        <h2>Brand</h2>
        <div className="adm-grid">
          <div><BrandLogo height={90}><p className="adm-dim">Built-in logo in use</p></BrandLogo></div>
          <div>
            {filePicker("Upload new logo", (url) => setDoc(doc(db, "settings", "brand"), { logoUrl: url }, { merge: true }))}
            <p className="adm-dim">Include the wording in the image. PNG, JPG or SVG, max 2MB.</p>
            {brand.logoUrl && <button className="adm-btn ghost" onClick={() => window.confirm("Remove the uploaded logo?") && run(() => setDoc(doc(db, "settings", "brand"), { logoUrl: "" }, { merge: true }), "Logo removed.")}>Use built-in logo</button>}
          </div>
          {field("Platform name", "brand", brand.name || "Zambia Kuchalo")}
        </div>
      </section>
      <section className="adm-card">
        <h2>Admin profile</h2>
        <div className="adm-grid">
          <div className="adm-line"><Avatar p={user} />{filePicker("Change photo", async (url) => { await updateDoc(doc(db, "users", user.uid), { profileImageUrl: url }); await refresh(); })}</div>
          {field("Name", "name", user.displayName)}
          {field("Email", "email", loginEmail, "email")}
        </div>
      </section>
      <section className="adm-card">
        <h2>Security</h2>
        <label><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show passwords</label>
        <div className="adm-grid">
          {field("Current password", "current", "", show ? "text" : "password")}
          {field("New password", "next", "", show ? "text" : "password")}
          {field("Confirm password", "confirm", "", show ? "text" : "password")}
        </div>
      </section>
      <section className="adm-card">
        <h2>Support contacts</h2>
        <div className="adm-grid">{field("Support email", "sEmail", contacts.email, "email")}{field("Support phone", "sPhone", contacts.phone, "tel")}</div>
      </section>
      <div className="adm-line"><span role="status">{note}</span><button className="adm-btn" disabled={busy} onClick={saveAll}>{busy ? "Saving..." : "Save changes"}</button></div>
    </>
  );
}

const MENU = [["Dashboard", Home], ["Messages", MessageSquare], ["Support", Headphones], ["About", Info]] as const;

export default function Admin() {
  const { user, signOut, refreshUser } = useAuth();
  const admin = (user?.role as string) === "admin";
  const [page, setPage] = useState("Dashboard");
  const [reply, setReply] = useState<{ role: string; p: any } | null>(null);
  const [about, setAbout] = useState("");
  const [note, setNote] = useState("");
  const people = useList("users", admin);
  const support = useList("support", admin);
  const sent = useList("messages", admin);
  useEffect(() => (admin ? onSnapshot(doc(db, "settings", "about"), (s) => setAbout(s.data()?.text ?? ""), console.error) : undefined), [admin]);

  if (!admin) return <div className="adm adm-main">Sign in with the admin account.</div>;
  const go = (p: string) => { setPage(p); setReply(null); setNote(""); };
  const panel = <SupportPanel support={support} people={people} onReply={(role, p) => { setReply({ role, p }); setPage("Dashboard"); }} />;

  return (
    <div className="adm">
      <aside className="adm-side">
        <BrandLogo height={90}><h2 style={{ textAlign: "center" }}>Zambia Kuchalo</h2></BrandLogo>
        <nav>{MENU.map(([label, Icon]) => <button key={label} className={page === label ? "on" : ""} onClick={() => go(label)}><Icon size={18} />{label}</button>)}</nav>
        <button className="adm-out" onClick={() => window.confirm("Are you sure you want to log out?") && signOut().then(() => window.location.assign("/"))}><LogOut size={18} />Log out</button>
      </aside>
      <main className="adm-main">
        <header className="adm-line">
          <h1>{page}</h1>
          <div className="adm-line">
            <button className={`adm-btn ghost ${page === "Settings" ? "on" : ""}`} aria-label="Settings" onClick={() => go("Settings")}><Cog size={18} /></button>
            <Avatar p={user} /><strong>{user?.displayName || "Admin"}</strong>
          </div>
        </header>
        {page === "Dashboard" && <>
          <div className="adm-cards">
            {GROUPS.map(([role, title, one]) => <SendCard key={role} role={role} title={title} one={one} people={people} preset={reply?.role === role ? reply.p : undefined} />)}
          </div>
          {panel}
        </>}
        {page === "Support" && panel}
        {page === "Messages" && (
          <section className="adm-card">
            <h2>Sent messages</h2>
            {sent.map((m) => (
              <div key={m.id} className="adm-line adm-sent">
                <div><strong>{m.toName || `All ${GROUPS.find((g) => `all_${g[0]}` === m.to)?.[1] ?? ""}`}</strong><p>{m.text}</p><small className="adm-dim">{m.createdAt.toDate().toLocaleString()}</small></div>
                <button className="adm-btn ghost" onClick={() => window.confirm("Are you sure you want to delete this message?") && deleteDoc(doc(db, "messages", m.id))}>Delete</button>
              </div>
            ))}
          </section>
        )}
        {page === "About" && (
          <section className="adm-card">
            <h2>About Zambia Kuchalo</h2>
            <textarea rows={14} value={about} onChange={(e) => setAbout(e.target.value)} />
            <button className="adm-btn" onClick={() => setDoc(doc(db, "settings", "about"), { text: about }).then(() => setNote("Saved."), (e) => setNote(e.message))}>Save</button>
            <p role="status">{note}</p>
          </section>
        )}
        {page === "Settings" && user && <SettingsPage user={user} refresh={refreshUser} />}
      </main>
    </div>
  );
}

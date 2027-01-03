import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";

// Messages from the admin. "Seen" is one timestamp, so the bell and the profile card clear together.
export function useInbox() {
  const { user } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [seenAt, setSeenAt] = useState<number | null>(null);
  useEffect(() => {
    setItems([]); setSeenAt(null);
    if (!user) return;
    const stopSeen = onSnapshot(doc(db, "users", user.uid), (s) =>
      setSeenAt(s.data({ serverTimestamps: "estimate" })?.inboxSeenAt?.toMillis?.() ?? 0), console.error);
    const stopItems = onSnapshot(query(collection(db, "messages"), where("to", "in", [user.uid, `all_${user.role}`])), (snap) =>
      setItems(snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }) as any)
        .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis())), console.error);
    return () => { stopSeen(); stopItems(); };
  }, [user?.uid, user?.role]);
  const unread = seenAt === null ? 0 : items.filter((m) => m.createdAt.toMillis() > seenAt).length;
  const markSeen = () => { if (user) updateDoc(doc(db, "users", user.uid), { inboxSeenAt: serverTimestamp() }).catch(console.error); };
  return { items, unread, markSeen };
}

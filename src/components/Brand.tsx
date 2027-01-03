import { useEffect, useState, type ReactNode } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";

// To set a logo by hand instead: put the file in public/images and write e.g. "images/logo.png" here.
// A logo uploaded on the admin Settings page takes priority.
const LOCAL_LOGO = "";

export function useSettings(id: "brand" | "support") {
  const [data, setData] = useState<any>({});
  useEffect(() => onSnapshot(doc(db, "settings", id), (s) => setData(s.data() ?? {}), console.error), [id]);
  return data;
}

// Shows the custom logo (image and wording in one); otherwise the built-in design.
export function BrandLogo({ children, height = 58 }: { children: ReactNode; height?: number }) {
  const brand = useSettings("brand");
  const src = brand.logoUrl || (LOCAL_LOGO && `${import.meta.env.BASE_URL}${LOCAL_LOGO}`);
  if (!src) return <>{children}</>;
  return <img src={src} alt={brand.name || "Zambia Kuchalo"} style={{ height, maxWidth: 220, objectFit: "contain", display: "block" }} />;
}

// Both values are visible in any browser app, so they are not secrets.
// A VITE_ variable, if set, takes priority.
export const BACKEND_URL: string = (import.meta.env.VITE_BACKEND_URL || "https://zambia-kuchalo-backend.onrender.com").replace(/\/+$/, "");
export const GEOAPIFY_KEY: string = import.meta.env.VITE_GEOAPIFY_KEY || "8d0450d96b5748e89e46afaaf976f890";

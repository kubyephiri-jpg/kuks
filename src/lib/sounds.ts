// Replace the placeholder files in public/sounds/ with real audio (same names).
export function playSound(name: string, loop = false) {
  const audio = new Audio(`${import.meta.env.BASE_URL}sounds/${name}.mp3`);
  audio.loop = loop;
  // Browsers block sound until the user has tapped the page, so retry on the first tap.
  const retry = () => { audio.play().catch(() => {}); };
  audio.play().catch(() => window.addEventListener("pointerdown", retry, { once: true }));
  return () => { window.removeEventListener("pointerdown", retry); audio.pause(); };
}

// Replace the placeholder files in public/sounds/ with real audio (same names).
export function playSound(name: string, loop = false) {
  const audio = new Audio(`${import.meta.env.BASE_URL}sounds/${name}.mp3`);
  audio.loop = loop;
  // Browsers block sound until the user has tapped the page, so retry on the first tap.
  let stopped = false;
  const retry = () => { if (!stopped) audio.play().catch(() => {}); };
  // A stopped sound must never re-arm itself (play() can fail after we pause it).
  audio.play().catch(() => { if (!stopped) window.addEventListener("pointerdown", retry, { once: true }); });
  return () => { stopped = true; window.removeEventListener("pointerdown", retry); audio.pause(); };
}

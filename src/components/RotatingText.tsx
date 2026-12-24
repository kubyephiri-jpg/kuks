import { useEffect, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "framer-motion";

// Shows one line at a time, popping in the next one every `ms` milliseconds.
export default function RotatingText({ lines, ms, style }: { lines: string[]; ms: number; style?: CSSProperties }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
  const line = lines[i % lines.length];
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={line}
        initial={{ opacity: 0, y: 8, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        style={{ display: "inline-block", ...style }}
      >
        {line}
      </motion.span>
    </AnimatePresence>
  );
}

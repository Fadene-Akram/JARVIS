import { useEffect, useState } from "react";

const LINES = [
  { t: "INITIALIZING J.A.R.V.I.S. CORE", s: "OK" },
  { t: "LOADING NEURAL MODULES", s: "OK" },
  { t: "CALIBRATING VOICE INTERFACE", s: "OK" },
  { t: "SYNCING SUBSYSTEMS", s: "OK" },
  { t: "ESTABLISHING SECURE CHANNEL", s: "OK" },
  { t: "SECURITY PROTOCOL ENGAGED", s: "LOCKED", warn: true },
];

export default function BootSequence({ onDone }) {
  const [done, setDone] = useState([]);
  const [typing, setTyping] = useState("");
  const [idx, setIdx] = useState(0);

  // type one line at a time
  useEffect(() => {
    if (idx >= LINES.length) {
      const t = setTimeout(onDone, 900);
      return () => clearTimeout(t);
    }
    const text = LINES[idx].t;
    let i = 0;
    let pause;
    const iv = setInterval(() => {
      i += 1;
      setTyping(text.slice(0, i));
      if (i >= text.length) {
        clearInterval(iv);
        pause = setTimeout(() => {
          setDone((d) => [...d, idx]);
          setTyping("");
          setIdx((n) => n + 1);
        }, 280);
      }
    }, 22);
    return () => {
      clearInterval(iv);
      clearTimeout(pause);
    };
  }, [idx]);

  // any key or click skips the animation
  useEffect(() => {
    const skip = () => onDone();
    window.addEventListener("keydown", skip);
    window.addEventListener("click", skip);
    return () => {
      window.removeEventListener("keydown", skip);
      window.removeEventListener("click", skip);
    };
  }, [onDone]);

  return (
    <div className="w-full max-w-2xl font-mono text-sm sm:text-base">
      <p className="mb-6 font-hud text-xs tracking-[0.4em] text-cyan-500">
        SYSTEM ACTIVATION
      </p>

      <div className="space-y-2">
        {done.map((i) => (
          <p key={i} className="flex justify-between gap-4 text-cyan-300">
            <span>&gt; {LINES[i].t}</span>
            <span
              className={LINES[i].warn ? "text-amber-400" : "text-emerald-400"}
            >
              [ {LINES[i].s} ]
            </span>
          </p>
        ))}
        {idx < LINES.length && (
          <p className="text-cyan-100">
            &gt; {typing}
            <span className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 animate-pulse bg-cyan-300" />
          </p>
        )}
      </div>

      <div className="mt-8 h-1 overflow-hidden rounded-full bg-cyan-950">
        <div
          className="h-full bg-gradient-to-r from-cyan-500 to-sky-400 shadow-[0_0_12px_rgba(34,211,238,0.8)] transition-all duration-500"
          style={{ width: `${(done.length / LINES.length) * 100}%` }}
        />
      </div>
      <p className="mt-3 text-[11px] tracking-widest text-cyan-700">
        PRESS ANY KEY TO SKIP
      </p>
    </div>
  );
}

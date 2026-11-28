import { useEffect, useRef } from "react";
import { ShieldCheck } from "lucide-react";
import { apiFetch } from "../../apis";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIN_SHOW_MS = 2400;

export default function AccessGranted({ name, onDone }) {
  const ran = useRef(false); // React StrictMode runs effects twice in development

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    (async () => {
      const started = Date.now();
      try {
        // speak the announcement; the screen opens even if the voice fails
        const res = await apiFetch("/api/text-to-speech/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: `Access authorized. Welcome back${name ? `, ${name}` : ", sir"}.`,
          }),
        });
        if (res.ok) {
          const url = URL.createObjectURL(await res.blob());
          const audio = new Audio(url);
          await audio.play();
          await new Promise((resolve) => {
            audio.onended = resolve;
            audio.onerror = resolve;
            setTimeout(resolve, 6000);
          });
          URL.revokeObjectURL(url);
        }
      } catch {
        /* no voice: continue silently */
      }
      await sleep(Math.max(0, MIN_SHOW_MS - (Date.now() - started)));
      onDone();
    })();
  }, []);

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <div className="relative flex h-32 w-32 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400/20" />
        <span className="absolute inset-0 rounded-full border-2 border-emerald-400 shadow-[0_0_50px_rgba(52,211,153,0.7)]" />
        <ShieldCheck className="h-16 w-16 text-emerald-300" />
      </div>
      <div>
        <h2 className="font-hud text-2xl font-black tracking-[0.3em] text-emerald-300 sm:text-3xl">
          ACCESS AUTHORIZED
        </h2>
        <p className="mt-3 text-sm text-cyan-400">
          Welcome back{name ? `, ${name}` : ""}
        </p>
      </div>
      <div className="h-1 w-64 overflow-hidden rounded-full bg-cyan-950">
        <div className="h-full animate-[load_2.2s_ease-in-out_forwards] bg-gradient-to-r from-emerald-400 to-cyan-400" />
      </div>
      <p className="text-[11px] tracking-[0.3em] text-cyan-700">
        LOADING INTERFACE
      </p>
      <style>{`@keyframes load { from { width: 0 } to { width: 100% } }`}</style>
    </div>
  );
}

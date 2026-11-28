import { useMemo } from "react";
import { GROUPS, metaFor } from "./tools";

export default function ToolsPanel({ activeTools, messages }) {
  const running = useMemo(
    () => new Set(Object.values(activeTools).map((n) => metaFor(n).group)),
    [activeTools],
  );

  const counts = useMemo(() => {
    const c = {};
    for (const m of messages)
      for (const t of m.tools ?? []) {
        const g = metaFor(t.name).group;
        c[g] = (c[g] ?? 0) + 1;
      }
    return c;
  }, [messages]);

  return (
    <div className="hud-scroll flex shrink-0 gap-2 overflow-x-auto md:grid md:grid-cols-5">
      {GROUPS.map(({ key, label, desc, Icon }) => {
        const active = running.has(key);
        return (
          <div
            key={key}
            className={`flex min-w-[9.5rem] flex-col gap-1 rounded-xl border p-2.5 backdrop-blur transition-all duration-300 md:min-w-0 ${
              active
                ? "border-amber-400 bg-amber-400/10 shadow-[0_0_25px_rgba(251,191,36,0.4)]"
                : "border-cyan-500/25 bg-cyan-950/30"
            }`}
          >
            <div className="flex items-center gap-2">
              <Icon
                className={`h-4 w-4 shrink-0 ${active ? "animate-pulse text-amber-300" : "text-cyan-300"}`}
              />
              <p className="flex-1 truncate font-hud text-[11px] font-bold tracking-wider">
                {label}
              </p>
              <span className="relative flex h-2 w-2">
                {active && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                )}
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${active ? "bg-amber-400" : "bg-emerald-400"}`}
                />
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className={active ? "text-amber-300" : "text-cyan-500"}>
                {active ? "Running…" : desc}
              </span>
              {counts[key] > 0 && (
                <span className="tabular-nums text-cyan-400/60">
                  {counts[key]}×
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

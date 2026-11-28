import { MessageSquare, Pencil, Plus, Trash2 } from "lucide-react";

export default function ConversationList({
  conversations,
  activeId,
  onSelect,
  onNew,
  onRename,
  onDelete,
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-cyan-500/25 bg-cyan-950/30 p-3 backdrop-blur max-lg:max-h-48">
      <div className="mb-2 flex items-center justify-between">
        <p className="font-hud text-[10px] font-bold tracking-[0.25em] text-cyan-500">
          CONVERSATIONS
        </p>
        <button
          onClick={onNew}
          title="New conversation"
          className="rounded-md border border-cyan-500/40 p-1 text-cyan-300 transition hover:bg-cyan-500/15"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <ul className="hud-scroll -mr-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto pr-1">
        {conversations.map((c) => {
          const active = c.id === activeId;
          const show = active
            ? "opacity-100"
            : "opacity-0 group-hover:opacity-100";
          return (
            <li key={c.id} className="group">
              <div
                onClick={() => onSelect(c.id)}
                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-sm transition ${
                  active
                    ? "border-cyan-400/40 bg-cyan-500/15 text-cyan-50"
                    : "border-transparent text-cyan-200/80 hover:bg-cyan-500/10"
                }`}
              >
                <MessageSquare className="h-4 w-4 shrink-0 opacity-70" />
                <span dir="auto" className="flex-1 truncate">
                  {c.title}
                </span>
                <button
                  title="Rename"
                  className={`${show} text-cyan-400 transition hover:text-cyan-200`}
                  onClick={(e) => {
                    e.stopPropagation();
                    const t = window.prompt("Rename conversation", c.title);
                    if (t?.trim()) onRename(c.id, t.trim());
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  title="Delete"
                  className={`${show} text-red-400 transition hover:text-red-300`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (
                      window.confirm(
                        "Delete this conversation and its documents?",
                      )
                    )
                      onDelete(c.id);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

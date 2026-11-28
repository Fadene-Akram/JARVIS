import { useRef, useState } from "react";
import { FileText, Globe, Loader2, Upload, X } from "lucide-react";

export default function DocumentsPanel({
  documents,
  uploading,
  error,
  onUpload,
  onDelete,
}) {
  const inputRef = useRef(null);
  const [shared, setShared] = useState(false);

  return (
    <div className="shrink-0 rounded-xl border border-cyan-500/25 bg-cyan-950/30 p-3 backdrop-blur">
      <div className="flex items-center justify-between">
        <p className="font-hud text-[10px] font-bold tracking-[0.25em] text-cyan-500">
          DOCUMENTS
        </p>
        <button
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          title="Upload a document"
          className="rounded-md border border-cyan-500/40 p-1 text-cyan-300 transition hover:bg-cyan-500/15 disabled:opacity-50"
        >
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Upload className="h-3.5 w-3.5" />
          )}
        </button>
        <input
          ref={inputRef}
          type="file"
          hidden
          accept=".pdf,.docx,.txt,.md,.csv,.json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUpload(f, shared ? "global" : "conversation");
            e.target.value = "";
          }}
        />
      </div>

      <label className="mt-2 flex cursor-pointer items-center gap-2 text-[11px] text-cyan-500">
        <input
          type="checkbox"
          checked={shared}
          onChange={(e) => setShared(e.target.checked)}
          className="accent-cyan-400"
        />
        Share with all conversations
      </label>

      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}

      <ul className="hud-scroll mt-2 max-h-36 space-y-1 overflow-y-auto">
        {documents.map((d) => (
          <li
            key={d.id}
            className="flex items-center gap-2 rounded-md bg-cyan-500/5 px-2 py-1.5 text-xs text-cyan-100"
          >
            <FileText className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
            <span
              className="flex-1 truncate"
              title={`${d.filename} · ${d.chunks} parts`}
            >
              {d.filename}
            </span>
            {d.scope === "global" && (
              <Globe
                className="h-3 w-3 shrink-0 text-cyan-500"
                title="Shared"
              />
            )}
            <button
              onClick={() => onDelete(d.id)}
              title="Remove"
              className="text-red-400/80 hover:text-red-300"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
        {documents.length === 0 && (
          <p className="text-xs text-cyan-700">
            Upload a PDF, DOCX, TXT or MD file, then ask about it.
          </p>
        )}
      </ul>
    </div>
  );
}

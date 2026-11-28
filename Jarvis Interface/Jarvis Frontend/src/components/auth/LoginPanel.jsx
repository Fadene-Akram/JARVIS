import { useState } from "react";
import { KeyRound, Loader2, Lock, User } from "lucide-react";
import { login } from "../../apis";

const field =
  "w-full rounded-xl border border-cyan-500/30 bg-cyan-950/40 py-3 pl-11 pr-4 text-[15px] text-cyan-50 placeholder:text-cyan-700 focus:border-cyan-300 focus:outline-none";

export default function LoginPanel({ onSuccess }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const data = await login(username.trim(), password);
      onSuccess(data.username);
    } catch (err) {
      setError(err.message || "Login failed");
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="w-full max-w-md rounded-2xl border border-cyan-500/30 bg-[rgba(0,26,26,0.65)] p-8 shadow-[0_0_50px_rgba(6,182,212,0.2)] backdrop-blur-xl"
    >
      <div className="mb-6 flex items-center gap-3">
        <KeyRound className="h-6 w-6 text-cyan-300" />
        <div>
          <h2 className="font-hud text-base font-bold tracking-[0.2em] text-cyan-200">
            AUTHENTICATION
          </h2>
          <p className="text-xs text-cyan-600">
            Enter your credentials to continue
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="relative">
          <User className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-600" />
          <input
            autoFocus
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username"
            className={field}
          />
        </div>
        <div className="relative">
          <Lock className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-600" />
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className={field}
          />
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy || !username.trim() || !password}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400 bg-cyan-500/10 py-3 font-hud text-sm font-bold tracking-[0.25em] text-cyan-200 transition hover:bg-cyan-500/20 hover:shadow-[0_0_25px_rgba(34,211,238,0.5)] disabled:opacity-40"
      >
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        {busy ? "VERIFYING" : "AUTHENTICATE"}
      </button>
    </form>
  );
}

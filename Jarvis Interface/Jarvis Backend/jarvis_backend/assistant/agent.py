
import json
import logging
import time
from datetime import datetime
from zoneinfo import ZoneInfo

from django.conf import settings
from litellm import completion

from .tools.context import tool_ctx

log = logging.getLogger(__name__)

MAX_STEPS = 5
MAX_HISTORY = 30
HIDDEN_ARGS = {"body", "description"}  # long/private fields are not sent to the UI


def _emit(on_event, **event):
    if on_event:
        try:
            on_event(event)
        except Exception:
            log.exception("on_event callback failed")


def ui_args(args: dict) -> dict:
    return {
        k: (v[:120] if isinstance(v, str) else v)
        for k, v in args.items()
        if k not in HIDDEN_ARGS
    }


class Agent:
    """Stateless: the conversation history is passed in and the new messages are returned."""

    def __init__(self, name, model, tools, system_prompt):
        self.name, self.model = name, model
        self.tools = {t.__name__: t for t in tools}
        self.schemas = [
            {"type": "function", "function": t.llm_schema()} for t in self.tools.values()
        ] or None
        self.system_prompt = system_prompt  # contains {now} and {documents}

    def run(self, history, text, on_event=None, context=None, prompt_vars=None):
        """history: earlier messages (LLM format). Returns (reply, new_messages), where
        new_messages holds everything produced this turn, starting with the user message."""
        token = tool_ctx.set(context or {})
        new = [{"role": "user", "content": text}]
        try:
            for _ in range(MAX_STEPS):
                msg = self._call_llm(history + new, prompt_vars or {})

                entry = {"role": "assistant", "content": msg.content or ""}
                if msg.tool_calls:
                    entry["tool_calls"] = [
                        {
                            "id": c.id,
                            "type": "function",
                            "function": {"name": c.function.name, "arguments": c.function.arguments},
                        }
                        for c in msg.tool_calls
                    ]
                new.append(entry)

                if not msg.tool_calls:
                    return entry["content"], new
                for call in msg.tool_calls:
                    new.append(self._run_tool(call, on_event))

            fallback = "I'm afraid that took too many steps, sir."
            new.append({"role": "assistant", "content": fallback})
            return fallback, new
        finally:
            tool_ctx.reset(token)

    # ----------------------------------------------------------------- private
    def _call_llm(self, messages, prompt_vars):
        system = {
            "role": "system",
            "content": self.system_prompt.format(
                now=datetime.now(ZoneInfo(settings.TIME_ZONE)).isoformat(),
                documents=prompt_vars.get("documents", "none"),
            ),
        }
        msgs = messages[-MAX_HISTORY:]
        while msgs and msgs[0]["role"] != "user":  # never start on an orphaned tool result
            msgs = msgs[1:]
        resp = completion(
            model=self.model,
            messages=[system, *msgs],
            tools=self.schemas,
            temperature=0.1,
            timeout=30,
            num_retries=2,
        )
        return resp.choices[0].message

    def _run_tool(self, call, on_event=None):
        name = call.function.name
        tool_cls = self.tools.get(name)

        try:
            args = json.loads(call.function.arguments or "{}")
            if not isinstance(args, dict):
                args = {}
        except json.JSONDecodeError:
            args = {}

        _emit(on_event, type="tool_start", id=call.id, name=name, args=ui_args(args))
        started = time.perf_counter()
        ok = True

        if tool_cls is None:
            ok = False
            output = f"Error: unknown tool {name}. Available: {list(self.tools)}"
        else:
            try:
                output = tool_cls(**args).run()
            except Exception as e:
                ok = False
                log.exception("Tool %s failed", name)
                output = f"Error: {e}"

        _emit(on_event, type="tool_end", id=call.id, name=name, ok=ok,
              ms=int((time.perf_counter() - started) * 1000))

        return {"role": "tool", "tool_call_id": call.id, "name": name, "content": str(output)}
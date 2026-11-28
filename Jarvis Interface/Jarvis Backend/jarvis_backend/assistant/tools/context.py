from contextvars import ContextVar

# Set by Agent.run(): {"user_id": ..., "conversation_id": ...}
# Lets tools know who is asking without the model having to pass it.
tool_ctx: ContextVar[dict] = ContextVar("tool_ctx", default={})
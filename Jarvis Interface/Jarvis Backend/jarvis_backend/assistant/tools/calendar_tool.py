
from datetime import datetime, timedelta
from typing import ClassVar
from zoneinfo import ZoneInfo
from django.conf import settings
from pydantic import Field
from .base_tool import BaseTool
from .google_auth import service

TZ = lambda: ZoneInfo(settings.TIME_ZONE)

class CreateEventTool(BaseTool):
    """Create an event in the user's Google Calendar."""
    requires_confirmation: ClassVar[bool] = True
    title: str
    start: datetime = Field(description="ISO 8601 start time, e.g. 2026-11-23T14:00:00")
    duration_minutes: int = Field(60, ge=5, le=1440)
    description: str = ""

    def run(self) -> str:
        start = self.start if self.start.tzinfo else self.start.replace(tzinfo=TZ())
        end = start + timedelta(minutes=self.duration_minutes)
        body = {
            "summary": self.title,
            "description": self.description,
            "start": {"dateTime": start.isoformat(), "timeZone": settings.TIME_ZONE},
            "end": {"dateTime": end.isoformat(), "timeZone": settings.TIME_ZONE},
        }
        ev = service("calendar", "v3").events().insert(calendarId="primary", body=body).execute()
        return f"Event created: {self.title} at {start:%a %d %b %H:%M} (id {ev['id']})"

class ListEventsTool(BaseTool):
    """List the user's upcoming calendar events."""
    days_ahead: int = Field(7, ge=1, le=60)

    def run(self) -> str:
        now = datetime.now(TZ())
        res = service("calendar", "v3").events().list(
            calendarId="primary", timeMin=now.isoformat(),
            timeMax=(now + timedelta(days=self.days_ahead)).isoformat(),
            singleEvents=True, orderBy="startTime", maxResults=20,
        ).execute()
        lines = [f"{e['start'].get('dateTime', e['start'].get('date'))} | {e.get('summary', '(untitled)')}"
                 for e in res.get("items", [])]
        return "\n".join(lines) or "No upcoming events."
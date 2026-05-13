function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function formatStartTime(startAt: number, now: number = Date.now()): string {
  const diff = startAt - now;
  const start = new Date(startAt);

  if (diff <= -60_000 * 60) {
    const hrs = Math.floor(-diff / 3_600_000);
    return `started ${hrs}h ago`;
  }
  if (diff <= 0) {
    const mins = Math.floor(-diff / 60_000);
    return mins <= 1 ? "starting now" : `started ${mins}m ago`;
  }
  if (diff < 60_000 * 60) {
    const mins = Math.max(1, Math.floor(diff / 60_000));
    return `in ${mins}m`;
  }

  const nowDate = new Date(now);
  const todayLabel = `${pad(start.getHours())}:${pad(start.getMinutes())}`;

  if (sameDay(start, nowDate)) return `today ${todayLabel}`;

  const tomorrow = new Date(nowDate);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (sameDay(start, tomorrow)) return `tomorrow ${todayLabel}`;

  return start.toLocaleString(undefined, {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

// Helpers for the <input type="datetime-local"> field.
export function toLocalInput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(s: string): number {
  return new Date(s).getTime();
}

// Default suggested start = now + 30 min, rounded up to the next 5 min.
export function defaultStartInput(): string {
  const d = new Date(Date.now() + 30 * 60_000);
  d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5, 0, 0);
  return toLocalInput(d);
}

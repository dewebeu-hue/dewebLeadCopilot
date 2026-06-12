export const dayMs = 24 * 60 * 60 * 1000;

export function addDays(timestamp: number, days: number): number {
  return timestamp + days * dayMs;
}

export function startOfUtcDay(timestamp = Date.now()): number {
  const date = new Date(timestamp);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function endOfUtcDay(timestamp = Date.now()): number {
  return startOfUtcDay(timestamp) + dayMs - 1;
}

export function isSameUtcDay(leftTimestamp: number, rightTimestamp: number): boolean {
  return startOfUtcDay(leftTimestamp) === startOfUtcDay(rightTimestamp);
}

export function isOverdue(timestamp: number, now = Date.now()): boolean {
  return timestamp < startOfUtcDay(now);
}

export function isDueToday(timestamp: number, now = Date.now()): boolean {
  const start = startOfUtcDay(now);
  return timestamp >= start && timestamp < start + dayMs;
}

export function formatDateTime(timestamp: number | null): string {
  if (!timestamp) {
    return "Not scheduled";
  }
  return new Date(timestamp).toLocaleString();
}

export function formatDateInputValue(timestamp: number): string {
  const date = new Date(timestamp);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function parseDateInputValue(value: string, fallback = Date.now()): number {
  if (!value) {
    return fallback;
  }
  const parsed = Date.parse(`${value}T09:00:00`);
  return Number.isNaN(parsed) ? fallback : parsed;
}

export function formatRelativeDueDate(timestamp: number, now = Date.now()): string {
  if (isOverdue(timestamp, now)) {
    return "Overdue";
  }
  if (isDueToday(timestamp, now)) {
    return "Today";
  }
  const days = Math.ceil((startOfUtcDay(timestamp) - startOfUtcDay(now)) / dayMs);
  if (days === 1) {
    return "Tomorrow";
  }
  return `In ${days} days`;
}

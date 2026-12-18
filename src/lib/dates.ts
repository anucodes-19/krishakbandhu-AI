export function getTodayIso(): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(new Date());
}

export function addDaysIso(baseDate: string, days: number): string {
  const dt = new Date(`${baseDate}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return getTodayIso();
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

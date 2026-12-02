export const taiwanDate = (now: number = Date.now()) => new Date(now + 8 * 3600000).toISOString().slice(0, 10);
export const dateAfter = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
export const weekMonday = (date: string) => dateAfter(date, -((new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7));
export const lowStock = (item: { quantity: number; low_stock_threshold: number | null; is_used_up: boolean }) => !item.is_used_up && item.low_stock_threshold != null && item.quantity < item.low_stock_threshold;
export const bookingSoon = (start: string, finished: string | null, now = Date.now()) => !finished && Date.parse(start) >= now && Date.parse(start) <= now + 60 * 60000;
export function clippedHours(start: string, end: string, from: string, to: string) {
  return Math.max(0, Math.min(Date.parse(end), Date.parse(to)) - Math.max(Date.parse(start), Date.parse(from))) / 3600000;
}
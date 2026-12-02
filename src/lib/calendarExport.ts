import * as XLSX from 'xlsx';
export function exportTable(rows: Record<string, unknown>[], filename: string) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Schedule');
  XLSX.writeFile(wb, `${filename}.xlsx`);
}
type CalendarEvent = { id: string; title: string; date: string; time?: string | null; note?: string };
const text = (v: string) => v.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
export function buildCalendar(events: CalendarEvent[]) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lab Online//Schedule//EN', 'CALSCALE:GREGORIAN'];
  for (const e of events) {
    lines.push('BEGIN:VEVENT', `UID:${text(e.id)}@lab-online`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`);
    if (e.time) {
      const start = new Date(`${e.date}T${e.time.slice(0, 5)}:00+08:00`);
      lines.push(`DTSTART:${start.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`);
    } else lines.push(`DTSTART;VALUE=DATE:${e.date.replace(/-/g, '')}`);
    lines.push(`SUMMARY:${text(e.title)}`, `DESCRIPTION:${text(e.note || '')}`, 'END:VEVENT');
  }
  return [...lines, 'END:VCALENDAR', ''].join('\r\n');
}
export function exportCalendar(events: CalendarEvent[], filename: string) {
  const url = URL.createObjectURL(new Blob([buildCalendar(events)], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = `${filename}.ics`; a.click(); URL.revokeObjectURL(url);
}
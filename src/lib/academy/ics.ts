import type { Booking } from "./api";

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (t: string) => t.replace(/[\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");

/** Downloads a calendar invite (.ics) for a 1:1 class; works with Google, Apple and Outlook calendars. */
export function downloadIcs(b: Booking) {
  const join = b.meetingLink ? `Join: ${b.meetingLink}` : "The join link appears in RoboCoders Academy before the class.";
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//RoboCoders Academy//Classes//EN",
    "BEGIN:VEVENT",
    `UID:${b.id}@robocoders-academy`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(b.startsAt)}`,
    `DTEND:${stamp(b.endsAt)}`,
    `SUMMARY:${esc(`1:1 class with ${b.tutorName ?? "your tutor"}`)}`,
    `DESCRIPTION:${esc(join)}`,
    ...(b.meetingLink ? [`URL:${b.meetingLink}`] : []),
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Class starts in 15 minutes",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = "robocoders-class.ics";
  a.click();
  URL.revokeObjectURL(a.href);
}

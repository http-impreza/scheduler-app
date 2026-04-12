export const mockSchedules = [
  { id: 1, month: 10, year: 2025, status: "draft" },
  { id: 2, month: 10, year: 2025, status: "published" },
  { id: 3, month: 11, year: 2025, status: "draft" },
];

export const monthNames = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function formatScheduleLabel(schedule) {
  if (!schedule) {
    return "Unknown Schedule";
  }

  return `${monthNames[schedule.month - 1]} ${schedule.year}`;
}

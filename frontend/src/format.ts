const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function shortDate(text: string) {
  const date = new Date(text);
  return months[date.getMonth()] + " " + date.getDate();
}

export function longDate(text: string) {
  const date = new Date(text);
  return shortDate(text) + ", " + date.getFullYear();
}

export function hourText(hour: number) {
  const whole = Math.floor(hour);
  const minutes = Math.round((hour - whole) * 60);
  let shown = whole === 0 ? 12 : whole;
  if (whole > 12) {
    shown = whole - 12;
  }
  let minutesText = String(minutes);
  if (minutes < 10) {
    minutesText = "0" + minutes;
  }
  let suffix = "AM";
  if (whole >= 12) {
    suffix = "PM";
  }
  return shown + ":" + minutesText + " " + suffix;
}

export function greetingText() {
  const hour = new Date().getHours();
  if (hour < 12) {
    return "Good morning";
  }
  if (hour < 18) {
    return "Good afternoon";
  }
  return "Good evening";
}

export function firstName(name: string) {
  const parts = name.split(" ");
  if (parts[0] === "Dr." || parts[0] === "Prof.") {
    return parts[1];
  }
  return parts[0];
}

export function lastName(name: string) {
  const parts = name.split(" ");
  return parts[parts.length - 1];
}

// The API accepts a calendar date for membership changes.
export function localDate() {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

export function searchText(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 1632));
}

export function matchesStudent(
  student: {
    fullName: string;
    fullNameAr: string | null;
    universityId: string;
  },
  text: string,
) {
  return searchText(
    [student.fullName, student.fullNameAr, student.universityId].join(" "),
  ).includes(searchText(text));
}

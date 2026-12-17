import { hourText, localDate } from "./format";
import { Course, CourseOffering } from "./types";
import {
  Group,
  ScheduleSlot,
  MyEnrollment,
  TeachingGroup,
  Term,
} from "./backendAcademic";

export type CourseInfo = {
  offering: CourseOffering;
  course: Course;
};

// ---------- Real backend → the shapes the screens already use ----------
// The doctor and student cards are built on CourseInfo.
// These helpers turn the backend's /me/teaching-groups and /me/enrollments
// answers into CourseInfo so the same cards and pages keep working.

export type BackendCourse = CourseInfo & {
  termLabel: string;
  groups: Group[];
  doctorNames: string[];
  enrolledCount: number;
  enrollmentId: number;
  programName: string;
};

const dayShortNames: Record<string, string> = {
  SATURDAY: "Sat",
  SUNDAY: "Sun",
  MONDAY: "Mon",
  TUESDAY: "Tue",
  WEDNESDAY: "Wed",
  THURSDAY: "Thu",
  FRIDAY: "Fri",
};

const emojis = ["📘", "🧮", "💾", "🧪", "🌐", "📐", "🤖", "📊"];

export function dayShort(dayOfWeek: string) {
  const name = dayShortNames[dayOfWeek];
  return name !== undefined ? name : dayOfWeek;
}

// "10:30" → 10.5 (the screens use hours as numbers)
export function hourNumber(time: string) {
  const parts = time.split(":");
  return Number(parts[0]) + Number(parts[1]) / 60;
}

export function groupTypeName(groupType: string) {
  return groupType === "LECTURE" ? "Lecture" : "Lab";
}

export function groupCode(type: string, label: string) {
  const prefix = type === "LECTURE" ? /^lecture\s+/i : /^lab\s+/i;
  const code = label.trim().replace(prefix, "").trim();
  return /^[a-z]+\d*$/i.test(code) && code.length <= 4
    ? code.toUpperCase()
    : code;
}
export function groupName(group: ScheduleSlot) {
  return (
    groupTypeName(group.groupType) +
    " " +
    groupCode(group.groupType, group.label)
  );
}

type TimedSlot = { dayOfWeek: string; startTime: string; endTime: string };
export function scheduled(
  slot: ScheduleSlot,
): slot is ScheduleSlot & TimedSlot {
  return !!(
    slot.dayOfWeek &&
    slot.startTime &&
    slot.endTime &&
    slot.startTime < slot.endTime
  );
}
export function scheduleText(slot: ScheduleSlot) {
  if (!scheduled(slot)) return "Not scheduled";
  return (
    dayShort(slot.dayOfWeek) +
    " " +
    slot.startTime.slice(0, 5) +
    " - " +
    slot.endTime.slice(0, 5)
  );
}
export function groupText(group: ScheduleSlot) {
  return groupName(group) + " \u00b7 " + scheduleText(group);
}

export function overlaps(a: ScheduleSlot, b: ScheduleSlot) {
  return (
    scheduled(a) &&
    scheduled(b) &&
    a.dayOfWeek === b.dayOfWeek &&
    hourNumber(a.startTime) < hourNumber(b.endTime) &&
    hourNumber(b.startTime) < hourNumber(a.endTime)
  );
}

export function scheduleWarnings(
  courses: BackendCourse[],
  offeringId?: number,
) {
  const entries = courses.flatMap((c) =>
    c.groups.map((group) => ({ group, course: c })),
  );
  const warnings: string[] = [];
  for (let index = 0; index < entries.length; index++) {
    const a = entries[index];
    const name = a.course.course.course_code + " " + groupName(a.group);
    const here = !offeringId || a.course.offering.id === offeringId;
    if (here && !scheduled(a.group))
      warnings.push(name + " has no confirmed time.");
    for (const b of entries.slice(index + 1)) {
      if (!here && b.course.offering.id !== offeringId) continue;
      if (
        a.course.termLabel === b.course.termLabel &&
        overlaps(a.group, b.group)
      ) {
        warnings.push(
          "Schedule conflict between " +
            name +
            " (" +
            scheduleText(a.group) +
            ") and " +
            b.course.course.course_code +
            " " +
            groupText(b.group) +
            ". Contact the department.",
        );
      }
    }
  }
  return warnings.join(" ");
}
// Every group has its own start time (a lab can start later than a lecture).
export function nextClass(groups: Group[]) {
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const now = new Date();
  const time = now.getHours() + now.getMinutes() / 60;
  let nearest = Infinity;
  let result = "Not scheduled";
  for (const group of groups) {
    if (!scheduled(group)) continue;
    const day = dayShort(group.dayOfWeek);
    const start = hourNumber(group.startTime);
    let days = (names.indexOf(day) - now.getDay() + 7) % 7;
    if (days === 0 && start < time) days = 7;
    const distance = days * 24 + start - time;
    if (distance < nearest) {
      nearest = distance;
      const label = days === 0 ? "Today" : days === 1 ? "Tomorrow" : day;
      result = label + " \u00b7 " + hourText(start);
    }
  }
  return result;
}

function makeCourse(
  offeringId: number,
  courseCode: string,
  courseTitle: string,
  capacity: number | null,
): CourseInfo {
  return {
    offering: {
      id: offeringId,
      capacity: capacity ?? 0,
      emoji: emojis[offeringId % emojis.length],
    },
    course: { course_code: courseCode, title: courseTitle },
  };
}

// Doctor: one entry per course, with the groups this doctor teaches in it.
export function teachingToCourses(list: TeachingGroup[]) {
  const result: BackendCourse[] = [];
  list.forEach((item) => {
    const found = result.find((c) => c.offering.id === item.offeringId);
    if (found !== undefined) {
      found.groups.push(item.group);
      return;
    }
    result.push({
      ...makeCourse(
        item.offeringId,
        item.courseCode,
        item.courseTitle,
        item.capacity,
      ),
      termLabel: item.termLabel,
      groups: [item.group],
      doctorNames: [],
      enrolledCount: item.enrolledCount,
      enrollmentId: 0,
      programName: "",
    });
  });
  return result;
}

// Student: one entry per enrollment.
export function enrollmentsToCourses(list: MyEnrollment[]) {
  return list.map((item) => {
    const course: BackendCourse = {
      ...makeCourse(item.offeringId, item.courseCode, item.courseTitle, null),
      termLabel: item.termLabel,
      groups: item.groups,
      doctorNames: item.doctorNames,
      enrolledCount: 0,
      enrollmentId: item.enrollmentId,
      programName: item.programName,
    };
    return course;
  });
}

// "Fall 2026/2027 · Week 4 of 18" from a backend term.
export function termWeekText(term: Term | undefined) {
  if (term === undefined) {
    return "";
  }
  const label = termLabelOf(term);
  const day = 24 * 60 * 60 * 1000;
  const start = new Date(term.startDate).getTime();
  const total = Math.round(
    (new Date(term.endDate).getTime() - start) / (7 * day),
  );
  let week = Math.floor((Date.now() - start) / (7 * day)) + 1;
  if (week < 1) {
    week = 1;
  }
  if (week > total) {
    week = total;
  }
  return label + " · Week " + week + " of " + total;
}

export function termLabelOf(term: Term) {
  const type = term.termType.charAt(0) + term.termType.slice(1).toLowerCase();
  return type + " " + term.academicYear;
}

// The term running today, or undefined between terms.
export function currentTerm(terms: Term[]) {
  const now = localDate();
  return terms.find((t) => t.startDate <= now && now <= t.endDate);
}

export function termStatus(term: Term) {
  const now = localDate();
  if (term.endDate < now) {
    return "Ended";
  }
  if (term.startDate > now) {
    return "Scheduled";
  }
  return "Active";
}

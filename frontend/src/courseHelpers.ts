import {
  Course,
  CourseOffering,
  StudentGroup,
  TeachingAssignment,
  User,
} from "./types";
import {
  Group,
  MyEnrollment,
  TeachingGroup,
  Term,
} from "./backendAcademic";

export type CourseInfo = {
  offering: CourseOffering;
  course: Course;
};

export function getDoctorOfferingIds(
  doctorId: number,
  teaching: TeachingAssignment[],
  groups: StudentGroup[],
) {
  const ids: number[] = [];
  teaching.forEach((item) => {
    if (item.doctor_user_id !== doctorId) {
      return;
    }
    const group = groups.find((g) => g.id === item.group_id);
    if (group !== undefined && !ids.includes(group.offering_id)) {
      ids.push(group.offering_id);
    }
  });
  return ids;
}

export function getCourseInfo(
  offeringIds: number[],
  offerings: CourseOffering[],
  courses: Course[],
) {
  const list: CourseInfo[] = [];
  offeringIds.forEach((id) => {
    const offering = offerings.find((o) => o.id === id);
    if (offering === undefined) {
      return;
    }
    const course = courses.find((c) => c.id === offering.course_id);
    if (course !== undefined) {
      list.push({ offering: offering, course: course });
    }
  });
  return list;
}

export function getLectureDoctor(
  offeringId: number,
  groups: StudentGroup[],
  teaching: TeachingAssignment[],
  users: User[],
) {
  const group = groups.find(
    (g) => g.offering_id === offeringId && g.group_type === "lecture",
  );
  if (group === undefined) {
    return undefined;
  }
  const assignment = teaching.find((t) => t.group_id === group.id);
  if (assignment === undefined) {
    return undefined;
  }
  return users.find((u) => u.id === assignment.doctor_user_id);
}

// ---------- Real backend → the shapes the screens already use ----------
// The doctor and student screens were built on CourseInfo (mock data).
// These helpers turn the backend's /me/teaching-groups and /me/enrollments
// answers into CourseInfo so the same cards and pages keep working.

export type BackendCourse = CourseInfo & {
  termLabel: string;
  groups: Group[];
  doctorNames: string[];
  attendancePercent: number | null;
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

// "Lecture A · Sun 10:00–12:00"
export function groupText(group: Group) {
  return (
    groupTypeName(group.groupType) +
    " " +
    group.label +
    " · " +
    dayShort(group.dayOfWeek) +
    " " +
    group.startTime +
    "–" +
    group.endTime
  );
}

function makeCourse(
  offeringId: number,
  courseCode: string,
  courseTitle: string,
  groups: Group[],
  capacity: number | null,
): CourseInfo {
  let main = groups.find((g) => g.groupType === "LECTURE");
  if (main === undefined && groups.length > 0) {
    main = groups[0];
  }
  const days: string[] = [];
  groups.forEach((g) => {
    if (!days.includes(dayShort(g.dayOfWeek))) {
      days.push(dayShort(g.dayOfWeek));
    }
  });
  return {
    offering: {
      id: offeringId,
      course_id: 0,
      term_id: 0,
      section: "",
      capacity: capacity !== null ? capacity : 0,
      coursework_max: 0,
      days: days,
      start_hour: main !== undefined ? hourNumber(main.startTime) : 0,
      end_hour: main !== undefined ? hourNumber(main.endTime) : 0,
      room_id: 0,
      emoji: emojis[offeringId % emojis.length],
      syllabus_progress: 0,
    },
    course: {
      id: 0,
      course_code: courseCode,
      title: courseTitle,
      credit_hours: 0,
      dept: "",
      prereqs: [],
      syllabus: "",
      topics: [],
    },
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
        [item.group],
        item.capacity,
      ),
      termLabel: item.termLabel,
      groups: [item.group],
      doctorNames: [],
      attendancePercent: item.avgAttendancePercent,
      enrolledCount: item.enrolledCount,
      enrollmentId: 0,
      programName: "",
    });
  });
  // Recalculate days and times now that every group is in.
  return result.map((c) => {
    const fixed = makeCourse(
      c.offering.id,
      c.course.course_code,
      c.course.title,
      c.groups,
      c.offering.capacity,
    );
    return { ...c, offering: fixed.offering };
  });
}

// Student: one entry per enrollment.
export function enrollmentsToCourses(list: MyEnrollment[]) {
  return list.map((item) => {
    const course: BackendCourse = {
      ...makeCourse(
        item.offeringId,
        item.courseCode,
        item.courseTitle,
        item.groups,
        null,
      ),
      termLabel: item.termLabel,
      groups: item.groups,
      doctorNames: item.doctorNames,
      attendancePercent: item.attendancePercent,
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
  const now = new Date().toISOString().slice(0, 10);
  return terms.find((t) => t.startDate <= now && now <= t.endDate);
}

export function termStatus(term: Term) {
  const now = new Date().toISOString().slice(0, 10);
  if (term.endDate < now) {
    return "Ended";
  }
  if (term.startDate > now) {
    return "Scheduled";
  }
  return "Active";
}

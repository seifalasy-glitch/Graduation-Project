import { localDate } from "./format";
import { backend, BulkImportResult, ApiUser } from "./backendApi";

// The academic part of the real backend: programs, terms, courses, offerings,
// rooms, enrollments, groups, teaching assignments, course registration and
// the home-screen numbers. Names and fields follow docs/openapi.yaml.

// ---------- Types (same names as the API contract) ----------

export type TermType = "FALL" | "SPRING" | "SUMMER";
export type GroupType = "LECTURE" | "PRACTICAL";
export type NetworkMode = "LOCAL_ROUTER" | "CAMPUS_WIFI";

export type Program = {
  programId: number;
  code: string;
  name: string;
  department: string;
  active: boolean;
  studentCount: number;
  courseCount: number;
};

export type Term = {
  termId: number;
  academicYear: string;
  termType: TermType;
  startDate: string;
  endDate: string;
};

export type Course = {
  courseId: number;
  courseCode: string;
  title: string;
  creditHours: number;
};

export type Offering = {
  offeringId: number;
  course: Course;
  term: Term;
  section: string;
  capacity: number | null;
  courseworkMax: number;
  enrolledCount: number;
};

export type Room = {
  roomId: number;
  roomCode: string;
  name: string;
  building: string;
  capacity: number;
  networkMode: NetworkMode;
  ssid: string | null;
  routerMac: string | null;
  subnet: string | null;
};

export type StudentRef = {
  userId: number;
  universityId: string;
  fullName: string;
  fullNameAr: string | null;
};

export type DoctorRef = {
  userId: number;
  fullName: string;
};

export type Enrollment = {
  enrollmentId: number;
  offeringId: number;
  student: StudentRef;
  programId: number;
  programName: string;
  status: "ACTIVE" | "WITHDRAWN" | "COMPLETED";
  seatNo: string | null;
};

export type Group = {
  groupId: number;
  offeringId: number;
  groupType: GroupType;
  label: string;
  dayOfWeek: string | null;
  startTime: string | null;
  endTime: string | null;
  memberCount: number;
};

export type Membership = {
  membershipId: number;
  groupId: number;
  enrollmentId: number;
  student: StudentRef;
  startsAt: string;
  endsAt: string | null;
};

export type TeachingAssignment = {
  assignmentId: number;
  groupId: number;
  doctor: DoctorRef;
  startsAt: string;
  endsAt: string | null;
};

export type MyEnrollment = {
  enrollmentId: number;
  offeringId: number;
  courseCode: string;
  courseTitle: string;
  termLabel: string;
  programName: string;
  doctorNames: string[];
  groups: Group[];
};

export type TeachingGroup = {
  teachingAssignmentId: number;
  group: Group;
  offeringId: number;
  courseCode: string;
  courseTitle: string;
  termLabel: string;
  enrolledCount: number;
  capacity: number | null;
};

export type AdminStats = {
  activeUsers: number;
  students: number;
  doctors: number;
  admins: number;
  currentTermLabel: string | null;
  currentTermOfferings: number;
  rooms: number;
  pendingRegistrations: number;
};

export type StudentProfile = {
  userId: number;
  programId: number;
  programName: string;
  level: number;
  maxCreditHours: number;
  advisor: DoctorRef | null;
};

export type PlanCourse = {
  planCourseId: number;
  programId: number;
  course: Course;
  level: number;
  termType: TermType;
};

export type ScheduleSlot = {
  groupType: GroupType;
  label: string;
  dayOfWeek: string | null;
  startTime: string | null;
  endTime: string | null;
};

export type AvailableOffering = {
  offeringId: number;
  course: Course;
  section: string;
  capacity: number | null;
  seatsLeft: number;
  doctorNames: string[];
  schedule: ScheduleSlot[];
  alreadyChosen: boolean;
};

export type RegistrationStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "ADVISOR_APPROVED"
  | "APPROVED"
  | "RETURNED";

export type RegistrationItem = {
  itemId: number;
  offeringId: number;
  courseCode: string;
  courseTitle: string;
  section: string;
  creditHours: number;
  status: "PENDING" | "ENROLLED";
};

export type Registration = {
  requestId: number;
  student: StudentRef;
  termId: number;
  status: RegistrationStatus;
  totalCredits: number;
  maxCreditHours: number;
  advisor: DoctorRef | null;
  note: string | null;
  submittedAt: string | null;
  advisorDecidedAt: string | null;
  adminDecidedAt: string | null;
  items: RegistrationItem[];
};

// ---------- Small helpers ----------

// Saves a file the backend sent (Excel template, PDF list...).
export function saveBlob(data: Blob, fileName: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(data);
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(link.href);
}

// ---------- Admin home ----------

export async function getAdminStats() {
  const response = await backend.get<AdminStats>("/admin/stats");
  return response.data;
}

// ---------- Programs ----------

export async function getPrograms() {
  const response = await backend.get<Program[]>("/programs", {
    params: { activeOnly: false },
  });
  return response.data;
}

export async function addProgram(body: {
  code: string;
  name: string;
  department: string;
  active: boolean;
}) {
  const response = await backend.post<Program>("/programs", body);
  return response.data;
}

export async function updateProgram(
  programId: number,
  changes: {
    code?: string;
    name?: string;
    department?: string;
    active?: boolean;
  },
) {
  const response = await backend.patch<Program>(
    `/programs/${programId}`,
    changes,
  );
  return response.data;
}

export async function getPlanCourses(programId: number) {
  const response = await backend.get<PlanCourse[]>(
    `/programs/${programId}/plan-courses`,
  );
  return response.data;
}

export async function addPlanCourse(
  programId: number,
  body: { courseId: number; level: number; termType: TermType },
) {
  const response = await backend.post<PlanCourse>(
    `/programs/${programId}/plan-courses`,
    body,
  );
  return response.data;
}

export async function deletePlanCourse(planCourseId: number) {
  await backend.delete(`/plan-courses/${planCourseId}`);
}

// ---------- Terms ----------

export async function getTerms() {
  const response = await backend.get<Term[]>("/terms");
  return response.data;
}

export async function addTerm(body: {
  academicYear: string;
  termType: TermType;
  startDate: string;
  endDate: string;
}) {
  const response = await backend.post<Term>("/terms", body);
  return response.data;
}

export async function updateTerm(
  id: number,
  changes: {
    academicYear: string;
    termType: TermType;
    startDate: string;
    endDate: string;
  },
) {
  const response = await backend.patch<Term>("/terms/" + id, changes);
  return response.data;
}

// ---------- Courses (catalog) ----------

export async function getCourses() {
  const response = await backend.get<Course[]>("/courses");
  return response.data;
}

export async function addCourse(body: {
  courseCode: string;
  title: string;
  creditHours: number;
}) {
  const response = await backend.post<Course>("/courses", body);
  return response.data;
}

export async function updateCourse(
  id: number,
  changes: {
    courseCode: string;
    title: string;
    creditHours: number;
  },
) {
  const response = await backend.patch<Course>("/courses/" + id, changes);
  return response.data;
}

// ---------- Offerings ----------

export async function getOfferings(termId?: number) {
  const params: Record<string, number> = {};
  if (termId !== undefined) {
    params.termId = termId;
  }
  const response = await backend.get<Offering[]>("/offerings", {
    params: params,
  });
  return response.data;
}

export async function getOffering(offeringId: number) {
  const response = await backend.get<Offering>(`/offerings/${offeringId}`);
  return response.data;
}

export async function addOffering(body: {
  courseId: number;
  termId: number;
  section: string;
  capacity: number | null;
  courseworkMax: number;
}) {
  const response = await backend.post<Offering>("/offerings", body);
  return response.data;
}

export async function updateOffering(
  id: number,
  changes: {
    section: string;
    capacity?: number;
    courseworkMax: number;
  },
) {
  const response = await backend.patch<Offering>("/offerings/" + id, changes);
  return response.data;
}

// ---------- Rooms ----------

export async function getRooms() {
  const response = await backend.get<Room[]>("/rooms");
  return response.data;
}

export async function addRoom(body: {
  roomCode: string;
  name: string;
  building: string;
  capacity: number;
  networkMode: NetworkMode;
  ssid: string;
  routerMac: string;
  subnet: string;
}) {
  const response = await backend.post<Room>("/rooms", body);
  return response.data;
}

export async function updateRoom(
  id: number,
  changes: {
    roomCode: string;
    name: string;
    building: string;
    capacity: number;
    networkMode: NetworkMode;
    ssid: string;
    routerMac: string;
    subnet: string;
  },
) {
  const response = await backend.patch<Room>("/rooms/" + id, changes);
  return response.data;
}

// ---------- Enrollments ----------

export async function getOfferingEnrollments(offeringId: number) {
  const response = await backend.get<Enrollment[]>(
    `/offerings/${offeringId}/enrollments`,
  );
  return response.data;
}

export async function addEnrollment(
  offeringId: number,
  body: { studentUserId: number; programId: number; seatNo: string },
) {
  const payload: Record<string, unknown> = {
    studentUserId: body.studentUserId,
    programId: body.programId,
  };
  if (body.seatNo.trim() !== "") {
    payload.seatNo = body.seatNo.trim();
  }
  const response = await backend.post<Enrollment>(
    `/offerings/${offeringId}/enrollments`,
    payload,
  );
  return response.data;
}

export async function updateEnrollment(
  enrollmentId: number,
  changes: { programId?: number; status?: string; seatNo?: string },
) {
  const response = await backend.patch<Enrollment>(
    `/enrollments/${enrollmentId}`,
    changes,
  );
  return response.data;
}

export async function downloadEnrollmentsTemplate(offeringId: number) {
  const response = await backend.get<Blob>(
    "/admin/imports/enrollments/template",
    { params: { offeringId: offeringId }, responseType: "blob" },
  );
  saveBlob(response.data, "enrollments-template.xlsx");
}

export async function importEnrollments(
  offeringId: number,
  file: File,
  mode: "PREVIEW" | "COMMIT",
) {
  const form = new FormData();
  form.append("offeringId", String(offeringId));
  form.append("file", file);
  form.append("mode", mode);
  const response = await backend.post<BulkImportResult>(
    "/admin/imports/enrollments",
    form,
  );
  return response.data;
}

// ---------- Groups, members and teaching assignments ----------

export async function getGroups(offeringId: number) {
  const response = await backend.get<Group[]>(
    `/offerings/${offeringId}/groups`,
  );
  return response.data;
}

export async function addGroup(
  offeringId: number,
  body: {
    groupType: GroupType;
    label: string;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
  },
) {
  const response = await backend.post<Group>(
    `/offerings/${offeringId}/groups`,
    body,
  );
  return response.data;
}

export async function updateGroup(
  id: number,
  changes: {
    groupType: GroupType;
    label: string;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
  },
) {
  const response = await backend.patch<Group>("/groups/" + id, changes);
  return response.data;
}

export async function getMembers(groupId: number) {
  const response = await backend.get<Membership[]>(
    `/groups/${groupId}/members`,
  );
  return response.data;
}

export async function addMember(groupId: number, enrollmentId: number) {
  const response = await backend.post<Membership>(
    `/groups/${groupId}/members`,
    { enrollmentId: enrollmentId, startsAt: localDate() },
  );
  return response.data;
}

// A membership is never deleted, it gets an end date (today).
export async function endMembership(membershipId: number) {
  const response = await backend.patch<Membership>(
    `/group-memberships/${membershipId}`,
    { endsAt: localDate() },
  );
  return response.data;
}

export async function getTeachingAssignments(groupId: number) {
  const response = await backend.get<TeachingAssignment[]>(
    `/groups/${groupId}/teaching-assignments`,
  );
  return response.data;
}

export async function addTeachingAssignment(
  groupId: number,
  doctorUserId: number,
) {
  const response = await backend.post<TeachingAssignment>(
    `/groups/${groupId}/teaching-assignments`,
    { doctorUserId: doctorUserId, startsAt: localDate() },
  );
  return response.data;
}

export async function endTeachingAssignment(assignmentId: number) {
  const response = await backend.patch<TeachingAssignment>(
    `/teaching-assignments/${assignmentId}`,
    { endsAt: localDate() },
  );
  return response.data;
}

// All active users with one role. The list is paged (at most 100 per page),
// so read page after page.
export async function getUsersWithRole(role: "STUDENT" | "DOCTOR") {
  let all: ApiUser[] = [];
  let page = 0;
  let totalPages = 1;
  while (page < totalPages) {
    const response = await backend.get<{
      items: ApiUser[];
      page: { totalPages: number };
    }>("/admin/users", {
      params: { role: role, status: "ACTIVE", page: page, size: 100 },
    });
    all = [...all, ...response.data.items];
    totalPages = response.data.page.totalPages;
    page = page + 1;
  }
  return all;
}

// ---------- Student profile (program, level, credit limit, advisor) ----------

export async function getStudentProfile(userId: number) {
  const response = await backend.get<StudentProfile>(
    `/admin/students/${userId}/profile`,
  );
  return response.data;
}

export async function saveStudentProfile(
  userId: number,
  body: {
    programId: number;
    level: number;
    maxCreditHours: number;
    advisorId: number | null;
  },
) {
  const response = await backend.put<StudentProfile>(
    `/admin/students/${userId}/profile`,
    body,
  );
  return response.data;
}

// ---------- Home screens ----------

export async function getMyEnrollments() {
  const response = await backend.get<MyEnrollment[]>("/me/enrollments");
  return response.data;
}

export async function getMyTeachingGroups() {
  const response = await backend.get<TeachingGroup[]>("/me/teaching-groups");
  return response.data;
}

// ---------- Course registration ----------

export async function getAvailableOfferings(termId: number) {
  const response = await backend.get<AvailableOffering[]>(
    "/me/registration/available",
    { params: { termId: termId } },
  );
  return response.data;
}

export async function getMyRegistration(termId: number) {
  const response = await backend.get<Registration>("/me/registration", {
    params: { termId: termId },
  });
  return response.data;
}

export async function saveMyRegistration(
  termId: number,
  offeringIds: number[],
) {
  const response = await backend.put<Registration>("/me/registration", {
    termId: termId,
    offeringIds: offeringIds,
  });
  return response.data;
}

export async function submitMyRegistration(termId: number) {
  const response = await backend.post<Registration>("/me/registration/submit", {
    termId: termId,
  });
  return response.data;
}

export async function getAdvisorRegistrations(status: string) {
  const params: Record<string, string> = {};
  if (status !== "") {
    params.status = status;
  }
  const response = await backend.get<Registration[]>("/advisor/registrations", {
    params: params,
  });
  return response.data;
}

export async function getAdminRegistrations(status: string) {
  const params: Record<string, string> = {};
  if (status !== "") {
    params.status = status;
  }
  const response = await backend.get<Registration[]>("/admin/registrations", {
    params: params,
  });
  return response.data;
}

export async function decideRegistration(
  requestId: number,
  who: "advisor" | "admin",
  decision: "APPROVE" | "RETURN",
  note: string,
) {
  const response = await backend.post<Registration>(
    `/registrations/${requestId}/${who}-decision`,
    { decision: decision, note: note },
  );
  return response.data;
}

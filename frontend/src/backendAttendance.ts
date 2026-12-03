import { backend } from "./backendApi";
import { DoctorRef, GroupType, saveBlob, StudentRef } from "./backendAcademic";

// Attendance and absence warnings from the real backend (docs/openapi.yaml).

export type AttendanceMethod = "LOCAL_WIFI_QR" | "INTERNET_QR" | "MANUAL";
export type AttendanceStatus = "PRESENT" | "LATE" | "ABSENT";
export type CorrectionReason =
  | "QR_FAILED"
  | "MANUAL_MARKING_ERROR"
  | "STUDENT_ATTENDANCE_VERIFIED_LATER"
  | "TECHNICAL_ISSUE";

export type AttendanceSession = {
  sessionId: number;
  groupId: number;
  roomId: number | null;
  teachingAssignmentId: number;
  method: AttendanceMethod;
  state: "QR_OPEN" | "MANUAL_ONLY" | "FINISHED";
  startsAt: string;
  qrWindowEndsAt: string | null;
  endsAt: string | null;
  lateAfterMinutes: number | null;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  unmarkedCount: number;
};

export type QrChallenge = {
  token: string;
  expiresAt: string;
};

export type RosterEntry = {
  enrollmentId: number;
  recordId: number | null;
  student: StudentRef;
  status: AttendanceStatus | null;
  method: string | null;
  markedAt: string | null;
  corrected: boolean;
};

export type AttendanceChange = {
  changeId: number;
  recordId: number;
  doctor: DoctorRef;
  oldStatus: string | null;
  newStatus: AttendanceStatus;
  reason: CorrectionReason;
  changedAt: string;
};

export type SummaryRow = {
  enrollmentId: number;
  student: StudentRef;
  sessionsTotal: number;
  present: number;
  late: number;
  absent: number;
  unmarked: number;
  attendancePercent: number | null;
};

export type MyAttendance = {
  offeringId: number;
  present: number;
  late: number;
  absent: number;
  attendancePercent: number | null;
  sessions: {
    sessionId: number;
    startsAt: string;
    groupType: GroupType;
    groupLabel: string;
    status: AttendanceStatus | null;
  }[];
};

export type WarningRule = {
  ruleId: number | null;
  offeringId: number;
  groupType: GroupType;
  enabled: boolean;
  absenceLimit: number | null;
  updatedAt: string;
};

export type AttendanceWarning = {
  warningId: number;
  enrollmentId: number;
  student: StudentRef;
  programName: string;
  courseCode: string;
  groupType: GroupType;
  groupLabel: string;
  groupSchedule: string;
  absenceCount: number;
  lateCount: number;
  absentWeeks: number[];
  absenceLimit: number;
  issuedAt: string;
  emailedAt: string | null;
};

export type CheckInResult = {
  sessionId: number;
  courseCode: string;
  status: AttendanceStatus;
  markedAt: string;
};

export const statusNames: Record<string, string> = {
  PRESENT: "Present",
  LATE: "Late",
  ABSENT: "Absent",
};

export const reasonNames: Record<CorrectionReason, string> = {
  QR_FAILED: "QR scan failed",
  MANUAL_MARKING_ERROR: "Manual marking error",
  STUDENT_ATTENDANCE_VERIFIED_LATER: "Attendance verified later",
  TECHNICAL_ISSUE: "Technical issue",
};

// ---------- Doctor: live session ----------

export async function startSession(body: {
  groupId: number;
  roomId: number | null;
  method: AttendanceMethod;
  qrWindowMinutes: number;
  lateAfterMinutes: number | null;
}) {
  const response = await backend.post<AttendanceSession>(
    "/attendance/sessions",
    body,
  );
  return response.data;
}

export async function getSession(sessionId: number) {
  const response = await backend.get<AttendanceSession>(
    `/attendance/sessions/${sessionId}`,
  );
  return response.data;
}

export async function getGroupSessions(groupId: number) {
  const response = await backend.get<AttendanceSession[]>(
    `/groups/${groupId}/attendance-sessions`,
  );
  return response.data;
}

export async function getQr(sessionId: number) {
  const response = await backend.get<QrChallenge>(
    `/attendance/sessions/${sessionId}/qr`,
  );
  return response.data;
}

export async function getRoster(sessionId: number) {
  const response = await backend.get<RosterEntry[]>(
    `/attendance/sessions/${sessionId}/roster`,
  );
  return response.data;
}

export async function markStudent(
  sessionId: number,
  enrollmentId: number,
  status: AttendanceStatus,
) {
  await backend.put(`/attendance/sessions/${sessionId}/records/${enrollmentId}`, {
    status: status,
  });
}

export async function finishSession(
  sessionId: number,
  markUnmarkedAsAbsent: boolean,
) {
  const response = await backend.post<{
    session: AttendanceSession;
    absentMarkedCount: number;
  }>(`/attendance/sessions/${sessionId}/finish`, {
    markUnmarkedAsAbsent: markUnmarkedAsAbsent,
  });
  return response.data;
}

// ---------- Doctor: after the session ----------

export async function correctRecord(
  sessionId: number,
  enrollmentId: number,
  newStatus: AttendanceStatus,
  reason: CorrectionReason,
) {
  await backend.post(
    `/attendance/sessions/${sessionId}/records/${enrollmentId}/correction`,
    { newStatus: newStatus, reason: reason },
  );
}

export async function getRecordChanges(recordId: number) {
  const response = await backend.get<AttendanceChange[]>(
    `/attendance/records/${recordId}/changes`,
  );
  return response.data;
}

export async function getAttendanceSummary(offeringId: number) {
  const response = await backend.get<SummaryRow[]>(
    `/offerings/${offeringId}/attendance-summary`,
  );
  return response.data;
}

// ---------- Doctor: absence warnings ----------

export async function getWarningRules(offeringId: number) {
  const response = await backend.get<WarningRule[]>(
    `/offerings/${offeringId}/attendance-warning-rules`,
  );
  return response.data;
}

export async function saveWarningRule(
  offeringId: number,
  groupType: GroupType,
  enabled: boolean,
  absenceLimit: number,
) {
  const response = await backend.put<WarningRule>(
    `/offerings/${offeringId}/attendance-warning-rules/${groupType}`,
    { enabled: enabled, absenceLimit: absenceLimit },
  );
  return response.data;
}

export async function getWarnings(offeringId: number) {
  const response = await backend.get<AttendanceWarning[]>(
    `/offerings/${offeringId}/attendance-warnings`,
  );
  return response.data;
}

export async function downloadWarningsPdf(
  offeringId: number,
  groupType: GroupType,
) {
  const response = await backend.get<Blob>(
    `/offerings/${offeringId}/attendance-warnings/report`,
    { params: { groupType: groupType }, responseType: "blob" },
  );
  saveBlob(response.data, "absence-list-" + groupType.toLowerCase() + ".pdf");
}

// ---------- Student ----------

export async function checkIn(qrToken: string) {
  const response = await backend.post<CheckInResult>("/attendance/check-in", {
    qrToken: qrToken,
  });
  return response.data;
}

export async function getMyAttendance(offeringId: number) {
  const response = await backend.get<MyAttendance>("/me/attendance", {
    params: { offeringId: offeringId },
  });
  return response.data;
}

export async function getMyWarnings() {
  const response = await backend.get<AttendanceWarning[]>(
    "/me/attendance-warnings",
  );
  return response.data;
}

import { useEffect, useState } from "react";
import Icon from "../Shared_components/Icon";
import CourseRoster from "./CourseRoster";
import CourseMaterials from "./CourseMaterials";
import StudentGroups from "./StudentGroups";
import KnowledgeBase from "./KnowledgeBase";
import CourseAttendance from "./CourseAttendance";
import AttendanceWarnings from "./AttendanceWarnings";
import {
  Enrollment,
  getGroups,
  getOfferingEnrollments,
  Group,
} from "../../backendAcademic";
import { getAttendanceSummary, SummaryRow } from "../../backendAttendance";
import { errorText } from "../../backendApi";
import { getMaterials } from "../../learningApi";
import { BackendCourse, groupText } from "../../courseHelpers";
import { CourseMaterial } from "../../types";
import { nextClass } from "../../format";

// Real backend: enrollments, groups and the attendance summary of the course.
// "Syllabus & Materials" and "AI Knowledge Base" still use the mock data
// (the materials endpoints are in the contract but not built in the backend yet).

type CourseManageProps = {
  info: BackendCourse;
  color: string;
  onBack: () => void;
  onNavigate: (page: string) => void;
};

export type RosterRow = {
  enrollment: Enrollment;
  attended: number;
  total: number;
  percent: number | null;
};

function CourseManage({ info, color, onBack, onNavigate }: CourseManageProps) {
  const offeringId = info.offering.id;
  const [tab, setTab] = useState("roster");
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [summary, setSummary] = useState<SummaryRow[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [materials, setMaterials] = useState<CourseMaterial[]>([]);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    async function loadData() {
      try {
        setEnrollments(await getOfferingEnrollments(offeringId));
        setGroups(await getGroups(offeringId));
        setSummary(await getAttendanceSummary(offeringId));
      } catch (err) {
        setError(errorText(err));
      }
      try {
        setMaterials(await getMaterials(offeringId));
      } catch (err) {
        setMaterials([]);
      }
    }
    loadData();
  }, [offeringId, reload]);

  const rows: RosterRow[] = [];
  enrollments.forEach((enrollment) => {
    if (enrollment.status !== "ACTIVE") {
      return;
    }
    const line = summary.find((s) => s.enrollmentId === enrollment.enrollmentId);
    let attended = 0;
    let total = 0;
    let percent: number | null = null;
    if (line !== undefined) {
      attended = line.present + line.late;
      total = line.sessionsTotal;
      if (line.attendancePercent !== null) {
        percent = Math.round(Number(line.attendancePercent));
      }
    }
    rows.push({
      enrollment: enrollment,
      attended: attended,
      total: total,
      percent: percent,
    });
  });

  const atRisk = rows.filter((row) => row.percent !== null && row.percent < 75)
    .length;

  let attendance = "—";
  if (info.attendancePercent !== null) {
    attendance = Math.round(Number(info.attendancePercent)) + "%";
  }

  const stats = [
    { label: "Enrolled", value: String(rows.length) },
    { label: "Avg. attendance", value: attendance },
    { label: "Below 75%", value: String(atRisk) },
    { label: "Groups", value: String(groups.length) },
  ];

  const tabs = [
    { id: "roster", label: "Course Roster · " + rows.length },
    { id: "groups", label: "Student Groups" },
    { id: "attendance", label: "Attendance Sessions" },
    { id: "warnings", label: "Absence Warnings" },
    { id: "materials", label: "Syllabus & Materials" },
    { id: "knowledge", label: "AI Knowledge Base" },
  ];

  let firstGroup = 0;
  if (info.groups.length > 0) {
    firstGroup = info.groups[0].groupId;
  }

  return (
    <div className="dcourses">
      <button className="dmanage-back" onClick={onBack}>
        ← All courses
      </button>
      <p className="dcourses-code dmanage-code">
        <span className="dcourses-dot" style={{ backgroundColor: color }} />
        <b>{info.course.course_code}</b> · {info.termLabel}
      </p>
      <h1 className="dcourses-title">{info.course.title}</h1>
      <p className="dmanage-meta">
        {info.groups.map((g) => groupText(g)).join("  ·  ")} · Next session{" "}
        {nextClass(info.offering.days, info.offering.start_hour)}
      </p>

      {error !== "" && <p className="msg-error">{error}</p>}

      <section className="dmanage-actions">
        <button
          className="dmanage-action primary"
          onClick={() => onNavigate("attendance?group=" + firstGroup)}
        >
          <span className="dmanage-action-icon">
            <Icon name="qr" />
          </span>
          <span className="dmanage-action-text">
            <b>Start QR Attendance</b>
            <span>Launch a live session for one of your groups</span>
          </span>
          <span className="dmanage-action-arrow">
            <Icon name="arrow" />
          </span>
        </button>
        <button
          className="dmanage-action"
          onClick={() => onNavigate("assignments")}
        >
          <span className="dmanage-action-icon light">
            <Icon name="file" />
          </span>
          <span className="dmanage-action-text">
            <b>Create Assignment</b>
            <span>Instructions, files and a due date</span>
          </span>
          <span className="dmanage-action-arrow">
            <Icon name="arrow" />
          </span>
        </button>
      </section>

      <section className="dmanage-stats">
        {stats.map((stat) => (
          <div key={stat.label} className="dmanage-stat">
            <p className="dcourses-stat-label">{stat.label}</p>
            <p className="dmanage-stat-value">{stat.value}</p>
          </div>
        ))}
      </section>

      <div className="tabs dmanage-tabs">
        {tabs.map((item) => (
          <button
            key={item.id}
            className={tab === item.id ? "tab active" : "tab"}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "roster" && <CourseRoster rows={rows} />}
      {tab === "groups" && (
        <StudentGroups
          offeringId={offeringId}
          rows={rows}
          groups={groups}
          onChanged={() => setReload(reload + 1)}
        />
      )}
      {tab === "attendance" && <CourseAttendance groups={groups} />}
      {tab === "warnings" && <AttendanceWarnings offeringId={offeringId} />}
      {tab === "materials" && (
        <CourseMaterials
          offeringId={offeringId}
          materials={materials}
          onChange={setMaterials}
        />
      )}
      {tab === "knowledge" && (
        <KnowledgeBase
          offeringId={offeringId}
          materials={materials}
          onChange={setMaterials}
        />
      )}
    </div>
  );
}

export default CourseManage;

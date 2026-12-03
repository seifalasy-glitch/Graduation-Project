import { useEffect, useState } from "react";
import "./StudentCourses.css";
import Icon from "../Shared_components/Icon";
import { PendingTask } from "./StudentCourses";
import { getMaterials } from "../../learningApi";
import {
  AttendanceWarning,
  getMyAttendance,
  getMyWarnings,
  MyAttendance,
} from "../../backendAttendance";
import { errorText } from "../../backendApi";
import { BackendCourse, groupText } from "../../courseHelpers";
import { CourseMaterial } from "../../types";
import { shortDate, timeText } from "../../format";

// Real backend: GET /me/attendance and /me/attendance-warnings.
// Materials still come from the mock data (not in the backend yet).

type StudentCourseHubProps = {
  info: BackendCourse;
  doctorName: string;
  tasks: PendingTask[];
  onBack: () => void;
  onOpenAI: () => void;
};

const statusLabels: Record<string, string> = {
  PRESENT: "Present",
  LATE: "Late",
  ABSENT: "Absent",
};

function StudentCourseHub({
  info,
  doctorName,
  tasks,
  onBack,
  onOpenAI,
}: StudentCourseHubProps) {
  const [tab, setTab] = useState("lectures");
  const [materials, setMaterials] = useState<CourseMaterial[]>([]);
  const [mine, setMine] = useState<MyAttendance | null>(null);
  const [warnings, setWarnings] = useState<AttendanceWarning[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setMine(await getMyAttendance(info.offering.id));
        const all = await getMyWarnings();
        setWarnings(all.filter((w) => w.enrollmentId === info.enrollmentId));
      } catch (err) {
        setError(errorText(err));
      }
      try {
        setMaterials(await getMaterials(info.offering.id));
      } catch (err) {
        setMaterials([]);
      }
    }
    loadData();
  }, [info.offering.id, info.enrollmentId]);

  let attended = 0;
  let held = 0;
  let attendance = 0;
  if (mine !== null) {
    attended = mine.present + mine.late;
    held = mine.present + mine.late + mine.absent;
    if (mine.attendancePercent !== null) {
      attendance = Math.round(Number(mine.attendancePercent));
    }
  }
  const sessions = mine !== null ? mine.sessions : [];

  const weeks: number[] = [];
  materials.forEach((m) => {
    if (!weeks.includes(m.lecture_no)) {
      weeks.push(m.lecture_no);
    }
  });
  weeks.sort((a, b) => a - b);

  const tabs = [
    {
      id: "lectures",
      label: "Lectures & Materials",
      icon: "book",
      count: weeks.length,
    },
    { id: "attendance", label: "Attendance Tracker", icon: "users", count: -1 },
    { id: "tasks", label: "Pending Tasks", icon: "file", count: tasks.length },
  ];

  return (
    <div className="scourses">
      <button className="scourses-back" onClick={onBack}>
        ← My Courses
      </button>
      <p className="hub-emoji">{info.offering.emoji}</p>
      <h1 className="hub-title">
        {info.course.course_code}: {info.course.title}
      </h1>
      <p className="hub-meta">
        <span>
          <Icon name="users" size={14} /> {doctorName}
        </span>
        <span>
          <Icon name="clock" size={14} />{" "}
          {info.groups.map((g) => groupText(g)).join("  ·  ")}
        </span>
      </p>

      {error !== "" && <p className="msg-error">{error}</p>}

      <div className="hub-stats">
        <div className="hub-stat">
          <p className="hub-stat-label">Your groups</p>
          <p className="hub-stat-value">{info.groups.length}</p>
          <p className="hub-stat-label">{info.programName}</p>
        </div>
        <div className="hub-stat">
          <p className="hub-stat-label">Attendance</p>
          <p className="hub-stat-value">
            {mine !== null && mine.attendancePercent !== null
              ? attendance + "%"
              : "—"}
          </p>
          <p className="hub-stat-label">
            {attended}/{held} sessions attended
          </p>
        </div>
        <div className="hub-stat">
          <p className="hub-stat-label">Absence warnings</p>
          <p className="hub-stat-value">{warnings.length}</p>
          <p className="hub-stat-label">
            {tasks.length} pending task{tasks.length === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      <button className="hub-ai" onClick={onOpenAI}>
        <span className="hub-ai-icon">
          <Icon name="spark" />
        </span>
        <span className="hub-ai-text">
          <b>Course AI Assistant</b>
          <span>
            Ask anything about {info.course.course_code}. Answers cite lecture
            sources, and you can escalate to {doctorName}.
          </span>
        </span>
        <span className="hub-ai-btn">
          Open Assistant <Icon name="arrow" size={14} />
        </span>
      </button>

      <div className="tabs hub-tabs">
        {tabs.map((item) => (
          <button
            key={item.id}
            className={tab === item.id ? "tab active" : "tab"}
            onClick={() => setTab(item.id)}
          >
            <Icon name={item.icon} size={14} /> {item.label}
            {item.count >= 0 && <span className="hub-count">{item.count}</span>}
          </button>
        ))}
      </div>

      {tab === "lectures" && (
        <ul className="hub-list">
          {weeks.map((w) => (
            <li key={w} className="hub-lecture">
              <span className="hub-week">{"W" + w}</span>
              <span className="hub-lecture-text">
                <b>{w === 0 ? "Course documents" : "Week " + w}</b>
                {materials
                  .filter((m) => m.lecture_no === w)
                  .map((m) => (
                    <span key={m.id} className="hub-file">
                      <Icon name="download" size={14} /> {m.title}{" "}
                      <span className="subtle">{m.size}</span>
                    </span>
                  ))}
              </span>
            </li>
          ))}
          {weeks.length === 0 && (
            <li className="empty">
              Materials are released after each lecture.
            </li>
          )}
        </ul>
      )}

      {tab === "attendance" && (
        <div className="hub-att">
          <div className="hub-att-left">
            <p className="hub-stat-label">Sessions attended</p>
            <p className="hub-att-big">
              {attended}
              <span className="subtle">/{held}</span>
            </p>
            <div className="progress">
              <div
                className="progress-fill"
                style={{ width: attendance + "%" }}
              />
            </div>
            <p className="hub-att-pct">{attendance}% attendance</p>
            {warnings.length > 0 ? (
              <p className="hub-att-note low">
                You have an absence warning ({warnings[0].absenceCount} of{" "}
                {warnings[0].absenceLimit} allowed in{" "}
                {warnings[0].groupType === "LECTURE" ? "lectures" : "labs"}).
              </p>
            ) : (
              <p
                className={
                  attendance >= 80 || held === 0
                    ? "hub-att-note ok"
                    : "hub-att-note low"
                }
              >
                {attendance >= 80 || held === 0
                  ? "Late counts as attended · 2 lates = 1 absence for warnings"
                  : "Below 80%. Attend upcoming sessions to recover."}
              </p>
            )}
            {["PRESENT", "LATE", "ABSENT"].map((status) => (
              <p key={status} className="hub-legend">
                <span
                  className={"hub-legend-box " + status.toLowerCase()}
                />
                {statusLabels[status]}
                <b>{sessions.filter((s) => s.status === status).length}</b>
              </p>
            ))}
          </div>
          <div className="hub-att-right">
            <p className="hub-att-head">Session record</p>
            <p className="hub-stat-label">{sessions.length} sessions this term</p>
            <div className="hub-cells">
              {sessions.map((session, index) => (
                <span
                  key={session.sessionId}
                  className={
                    "hub-cell " +
                    (session.status !== null
                      ? session.status.toLowerCase()
                      : "")
                  }
                  title={
                    (session.groupType === "LECTURE" ? "Lecture " : "Lab ") +
                    session.groupLabel +
                    " · " +
                    shortDate(session.startsAt) +
                    ": " +
                    (session.status !== null
                      ? statusLabels[session.status]
                      : "Not marked")
                  }
                >
                  {index + 1}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "tasks" &&
        (tasks.length > 0 ? (
          <ul className="hub-list">
            {tasks.map((task) => (
              <li key={task.key} className="hub-task">
                <span className="hub-task-icon">
                  <Icon name={task.kind === "Quiz" ? "quiz" : "file"} />
                </span>
                <span className="hub-task-text">
                  <span className="hub-stat-label">
                    {task.kind} · {task.points} pts
                  </span>
                  <b>{task.title}</b>
                </span>
                <span className="hub-task-right">
                  <span className="muted">
                    <Icon name="clock" size={14} /> {shortDate(task.due)} ·{" "}
                    {timeText(task.due)}
                  </span>
                  <span className={task.daysLeft <= 1 ? "pill amber" : "pill"}>
                    {task.daysLeft <= 1
                      ? "Due soon"
                      : "In " + task.daysLeft + " days"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">No pending tasks for this course.</p>
        ))}
    </div>
  );
}

export default StudentCourseHub;

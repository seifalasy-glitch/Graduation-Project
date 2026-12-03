import { useEffect, useState } from "react";
import "./DoctorHome.css";
import Icon from "../Shared_components/Icon";
import { getAlerts } from "../../learningApi";
import { getMyTeachingGroups } from "../../backendAcademic";
import { errorText } from "../../backendApi";
import {
  BackendCourse,
  dayShort,
  groupTypeName,
  hourNumber,
  teachingToCourses,
} from "../../courseHelpers";
import { Alert, User } from "../../types";
import { hourText, lastName, timeAgo } from "../../format";

// Real backend: GET /me/teaching-groups (courses, groups, students, attendance).
// "Faculty Smart Alerts" are still mock data (no alerts in the API contract yet).

type DoctorHomeProps = {
  user: User;
  onNavigate: (page: string) => void;
};

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function DoctorHome({ user, onNavigate }: DoctorHomeProps) {
  const [myCourses, setMyCourses] = useState<BackendCourse[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setMyCourses(teachingToCourses(await getMyTeachingGroups()));
      } catch (err) {
        setError(errorText(err));
      }
      try {
        setAlerts(await getAlerts(user.id));
      } catch (err) {
        setAlerts([]);
      }
    }
    loadData();
  }, [user.id]);

  let students = 0;
  let groupCount = 0;
  let attendanceSum = 0;
  let attendanceCount = 0;
  myCourses.forEach((info) => {
    students = students + info.enrolledCount;
    groupCount = groupCount + info.groups.length;
    if (info.attendancePercent !== null) {
      attendanceSum = attendanceSum + Number(info.attendancePercent);
      attendanceCount = attendanceCount + 1;
    }
  });
  let attendance = "—";
  if (attendanceCount > 0) {
    attendance = Math.round(attendanceSum / attendanceCount) + "%";
  }

  const stats = [
    {
      label: "Total enrolled students",
      value: String(students),
      note: "across " + myCourses.length + " courses",
    },
    {
      label: "Groups you teach",
      value: String(groupCount),
      note: "lectures and labs",
    },
    {
      label: "Avg. attendance",
      value: attendance,
      note: "finished sessions this term",
    },
    {
      label: "Courses this term",
      value: String(myCourses.length),
      note: myCourses.length > 0 ? myCourses[0].termLabel : "",
    },
  ];

  // The next weekly meeting of one of my groups.
  let next: {
    info: BackendCourse;
    day: string;
    hour: number;
    groupId: number;
    kind: string;
  } | null = null;
  let bestDistance = 99999;
  const now = new Date();
  const nowValue = now.getDay() * 24 + now.getHours() + now.getMinutes() / 60;
  myCourses.forEach((info) => {
    info.groups.forEach((group) => {
      const day = dayShort(group.dayOfWeek);
      const hour = hourNumber(group.startTime);
      let value = dayNames.indexOf(day) * 24 + hour;
      if (value < nowValue) {
        value = value + 7 * 24;
      }
      if (value - nowValue < bestDistance) {
        bestDistance = value - nowValue;
        next = {
          info: info,
          day: day,
          hour: hour,
          groupId: group.groupId,
          kind: groupTypeName(group.groupType) + " " + group.label,
        };
      }
    });
  });

  let dateLine = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  let termLabel = "";
  if (myCourses.length > 0) {
    termLabel = myCourses[0].termLabel;
    dateLine = dateLine + " · " + termLabel;
  }

  const nextSession = next as {
    info: BackendCourse;
    day: string;
    hour: number;
    groupId: number;
    kind: string;
  } | null;

  return (
    <div className="dhome">
      <main className="dhome-main">
        <p className="dhome-date">{dateLine}</p>
        <h1 className="dhome-title">
          Welcome, Professor {lastName(user.name)}
        </h1>
        {nextSession !== null && (
          <p className="dhome-intro">
            Your next class is {nextSession.info.course.course_code} (
            {nextSession.kind}) on {nextSession.day} at{" "}
            {hourText(nextSession.hour)}.
          </p>
        )}

        {error !== "" && <p className="msg-error">{error}</p>}

        <div className="dhome-stats">
          {stats.map((stat) => (
            <div key={stat.label} className="dhome-stat">
              <p className="dhome-stat-label">{stat.label}</p>
              <p className="dhome-stat-value">{stat.value}</p>
              <p className="dhome-stat-note">{stat.note}</p>
            </div>
          ))}
        </div>

        {nextSession !== null && (
          <section className="dhome-next">
            <p className="dhome-next-small">Next session</p>
            <p className="dhome-next-title">
              {nextSession.info.course.course_code} ·{" "}
              {nextSession.info.course.title}
            </p>
            <p className="dhome-next-sub">
              {nextSession.kind} · {nextSession.day}{" "}
              {hourText(nextSession.hour)} · {nextSession.info.enrolledCount}{" "}
              students in the course
            </p>
            <button
              className="dhome-next-btn"
              onClick={() =>
                onNavigate("attendance?group=" + nextSession.groupId)
              }
            >
              <Icon name="qr" size={20} />
              <span className="dhome-next-btn-text">
                Start Live QR Attendance
              </span>
            </button>
          </section>
        )}

        <div className="dhome-courses-head">
          <h2 className="dhome-h2">My Teaching Courses</h2>
          <span className="dhome-courses-count">
            {termLabel} · {myCourses.length} courses
          </span>
        </div>
        <div className="dhome-courses">
          {myCourses.map((info) => (
            <article key={info.offering.id} className="dhome-course">
              <span className="dhome-emoji">{info.offering.emoji}</span>
              <span className="dhome-code">{info.course.course_code}</span>
              <h3 className="dhome-course-title">{info.course.title}</h3>
              <p className="dhome-course-sub">
                {info.groups
                  .map(
                    (g) =>
                      groupTypeName(g.groupType) +
                      " " +
                      g.label +
                      " " +
                      dayShort(g.dayOfWeek) +
                      " " +
                      g.startTime,
                  )
                  .join(" · ")}
              </p>
              <p className="dhome-course-numbers">
                <span>
                  <b>{info.enrolledCount}</b> students
                </span>
                <span>
                  <b>{info.groups.length}</b> groups
                </span>
              </p>
              <p className="dhome-progress-label">
                Avg. attendance
                <span className="dhome-progress-value">
                  {info.attendancePercent !== null
                    ? Math.round(Number(info.attendancePercent)) + "%"
                    : "—"}
                </span>
              </p>
              <div className="dhome-progress">
                <div
                  className="dhome-progress-fill"
                  style={{
                    width:
                      info.attendancePercent !== null
                        ? Number(info.attendancePercent) + "%"
                        : "0%",
                  }}
                />
              </div>
              <div className="dhome-course-actions">
                <button
                  className="dhome-course-btn"
                  onClick={() => onNavigate("courses/" + info.offering.id)}
                >
                  <Icon name="book" size={14} /> Open course
                </button>
                <button
                  className="dhome-course-btn"
                  onClick={() =>
                    onNavigate("attendance?group=" + info.groups[0].groupId)
                  }
                >
                  <Icon name="qr" size={14} /> Attendance
                </button>
              </div>
            </article>
          ))}
        </div>
      </main>

      <aside className="dhome-alerts">
        <div className="dhome-alerts-head">
          <h2 className="dhome-alerts-title">Faculty Smart Alerts</h2>
          <span className="dhome-alerts-new">
            {alerts.filter((alert) => alert.unread).length} new
          </span>
        </div>
        <ul className="dhome-alert-list">
          {alerts.map((alert) => (
            <li key={alert.id} className="dhome-alert">
              <span className="dhome-alert-icon">
                <Icon name={alert.icon} />
              </span>
              <div className="dhome-alert-body">
                <p className="dhome-alert-title">
                  {alert.title}
                  {alert.unread && <span className="dhome-alert-dot" />}
                </p>
                <p className="dhome-alert-text">{alert.body}</p>
                <p className="dhome-alert-foot">
                  <button
                    className="dhome-alert-action"
                    onClick={() => onNavigate(alert.page)}
                  >
                    {alert.action} <Icon name="arrow" size={14} />
                  </button>
                  <span className="dhome-alert-time">
                    {timeAgo(alert.created_at)}
                  </span>
                </p>
              </div>
            </li>
          ))}
        </ul>
        <p className="dhome-alerts-note">
          Alerts are sample data for now: the backend has no alerts endpoint
          yet.
        </p>
      </aside>
    </div>
  );
}

export default DoctorHome;

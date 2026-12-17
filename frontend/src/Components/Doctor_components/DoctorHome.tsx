import { useEffect, useState } from "react";
import "./DoctorHome.css";
import Icon from "../Shared_components/Icon";
import { getMyTeachingGroups } from "../../backendAcademic";
import { errorText } from "../../backendApi";
import {
  BackendCourse,
  scheduled,
  groupName,
  scheduleWarnings,
  dayShort,
  groupText,
  hourNumber,
  teachingToCourses,
} from "../../courseHelpers";
import { User } from "../../types";
import { hourText } from "../../format";

// Real backend: GET /me/teaching-groups (courses, groups, students).

type DoctorHomeProps = {
  user: User;
  onNavigate: (page: string) => void;
};

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function DoctorHome({ user, onNavigate }: DoctorHomeProps) {
  const [myCourses, setMyCourses] = useState<BackendCourse[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setMyCourses(teachingToCourses(await getMyTeachingGroups()));
      } catch (err) {
        setError(errorText(err));
      }
    }
    loadData();
  }, [user.id]);

  let students = 0;
  let groupCount = 0;
  myCourses.forEach((info) => {
    students = students + info.enrolledCount;
    groupCount = groupCount + info.groups.length;
  });

  const stats = [
    {
      label: "Total enrollments",
      value: String(students),
      note: "across " + myCourses.length + " courses",
    },
    {
      label: "Groups you teach",
      value: String(groupCount),
      note: "lectures and labs",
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
    kind: string;
  } | null = null;
  let bestDistance = 99999;
  const now = new Date();
  const nowValue = now.getDay() * 24 + now.getHours() + now.getMinutes() / 60;
  myCourses.forEach((info) => {
    info.groups.forEach((group) => {
      if (!scheduled(group)) return;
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
          kind: groupName(group),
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
    kind: string;
  } | null;

  const warning = scheduleWarnings(myCourses);
  return (
    <div className="dhome">
      {warning && (
        <p className="msg-error" role="alert">
          {warning}
        </p>
      )}
      <main className="dhome-main">
        <p className="dhome-date">{dateLine}</p>
        <h1 className="dhome-title">Welcome, {user.name}</h1>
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
                onNavigate("courses/" + nextSession.info.offering.id)
              }
            >
              <Icon name="book" size={20} />
              <span className="dhome-next-btn-text">Open course</span>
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
                {info.groups.map(groupText).join(" / ")}
              </p>
              <p className="dhome-course-numbers">
                <span>
                  <b>{info.enrolledCount}</b> students
                </span>
                <span>
                  <b>{info.groups.length}</b> groups you teach
                </span>
              </p>
              <div className="dhome-course-actions">
                <button
                  className="dhome-course-btn"
                  onClick={() => onNavigate("courses/" + info.offering.id)}
                >
                  <Icon name="book" size={14} /> Open course
                </button>
              </div>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}

export default DoctorHome;

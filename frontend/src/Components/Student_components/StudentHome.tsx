import { useEffect, useState } from "react";
import "./StudentHome.css";
import Icon from "../Shared_components/Icon";
import ScanSheet from "./ScanSheet";
import { getMyEnrollments } from "../../backendAcademic";
import { AttendanceWarning, getMyWarnings } from "../../backendAttendance";
import { errorText } from "../../backendApi";
import {
  BackendCourse,
  dayShort,
  enrollmentsToCourses,
  groupTypeName,
  hourNumber,
} from "../../courseHelpers";
import { User } from "../../types";
import { firstName, greetingText, hourText } from "../../format";

// Real backend: GET /me/enrollments (courses, groups, attendance %) and
// GET /me/attendance-warnings. Assignments are not in the backend yet, so the
// right rail shows this week's classes from the group schedules.

type StudentHomeProps = {
  user: User;
  onNavigate: (page: string) => void;
};

type TimelineItem = {
  key: string;
  kind: string;
  title: string;
  course: string;
  time: string;
  tag: string;
  tone: string;
  days: number;
};

const MIN_ATTENDANCE = 80;
const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function StudentHome({ user, onNavigate }: StudentHomeProps) {
  const [courses, setCourses] = useState<BackendCourse[]>([]);
  const [warnings, setWarnings] = useState<AttendanceWarning[]>([]);
  const [filter, setFilter] = useState("All");
  const [scanning, setScanning] = useState(false);
  const [checkedIn, setCheckedIn] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setCourses(enrollmentsToCourses(await getMyEnrollments()));
        setWarnings(await getMyWarnings());
      } catch (err) {
        setError(errorText(err));
      }
    }
    loadData();
  }, [user.id, checkedIn]);

  let sum = 0;
  let counted = 0;
  courses.forEach((c) => {
    if (c.attendancePercent !== null) {
      sum = sum + Number(c.attendancePercent);
      counted = counted + 1;
    }
  });
  let attendance = 0;
  if (counted > 0) {
    attendance = Math.round(sum / counted);
  }

  let groupCount = 0;
  courses.forEach((c) => {
    groupCount = groupCount + c.groups.length;
  });

  const performance = [
    {
      label: "Overall attendance",
      value: counted > 0 ? attendance + "%" : "—",
      pct: attendance,
      note:
        counted > 0
          ? "average of " + counted + " courses"
          : "no finished sessions yet",
      icon: "users",
    },
    {
      label: "Enrolled courses",
      value: String(courses.length),
      pct: courses.length > 0 ? 100 : 0,
      note: groupCount + " lecture and lab groups",
      icon: "book",
    },
    {
      label: "Absence warnings",
      value: String(warnings.length),
      pct: warnings.length > 0 ? 100 : 0,
      note: warnings.length > 0 ? "talk to your doctor" : "you're on track",
      icon: "alert",
    },
  ];

  function percentOf(course: BackendCourse) {
    if (course.attendancePercent === null) {
      return 100;
    }
    return Math.round(Number(course.attendancePercent));
  }

  // This week's classes from the group schedules.
  const now = new Date();
  const nowValue = now.getDay() * 24 + now.getHours() + now.getMinutes() / 60;
  const timeline: TimelineItem[] = [];
  courses.forEach((course) => {
    course.groups.forEach((group) => {
      const day = dayShort(group.dayOfWeek);
      const hour = hourNumber(group.startTime);
      let value = dayNames.indexOf(day) * 24 + hour;
      if (value < nowValue) {
        value = value + 7 * 24;
      }
      const days = Math.floor((value - nowValue) / 24);
      const kind = groupTypeName(group.groupType);
      timeline.push({
        key: "g" + group.groupId,
        kind: kind,
        title: kind + " " + group.label,
        course: course.course.course_code + ": " + course.course.title,
        time: day + " · " + hourText(hour) + " – " + group.endTime,
        tag:
          days === 0 ? "Next up" : days === 1 ? "Tomorrow" : "In " + days + " days",
        tone: days === 0 ? "urgent" : days <= 2 ? "soon" : "later",
        days: value - nowValue,
      });
    });
  });
  timeline.sort((a, b) => a.days - b.days);

  const shown = timeline.filter(
    (item) => filter === "All" || item.kind === filter,
  );
  const groupsOfTimeline = [
    { name: "Next 24 hours", items: shown.filter((item) => item.days < 24) },
    {
      name: "This week",
      items: shown.filter((item) => item.days >= 24),
    },
  ];
  const openCount = timeline.length;

  let dateLine = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  let termLabel = "";
  if (courses.length > 0) {
    termLabel = courses[0].termLabel;
    dateLine = dateLine + " · " + termLabel;
  }

  const todayCount = timeline.filter((item) => item.days < 24).length;

  return (
    <div className="shome">
      {scanning && (
        <ScanSheet
          onClose={() => setScanning(false)}
          onSuccess={(course) => {
            setCheckedIn(course);
            setScanning(false);
          }}
        />
      )}

      <div className="shome-main">
        <p className="shome-date">{dateLine}</p>
        <p className="shome-title">
          {greetingText()}, {firstName(user.name)}
        </p>
        <p className="shome-intro">
          You have {todayCount} classes in the next 24 hours
          {warnings.length > 0
            ? " and " + warnings.length + " absence warnings."
            : "."}
        </p>

        {error !== "" && <p className="msg-error">{error}</p>}

        <div className="shome-perf">
          {performance.map((item) => (
            <div key={item.label} className="shome-perf-item">
              <p className="shome-perf-label">
                <Icon name={item.icon} size={14} /> {item.label}
              </p>
              <p className="shome-perf-value">{item.value}</p>
              <div className="shome-bar">
                <div
                  className="shome-bar-fill"
                  style={{ width: item.pct + "%" }}
                />
              </div>
              <p className="shome-perf-note">{item.note}</p>
            </div>
          ))}
        </div>

        <section className="shome-scan">
          <p className="shome-scan-title">
            In class right now?
            <span className="shome-scan-chip">
              Code on the screen
            </span>
          </p>
          <p className="shome-scan-text">
            {checkedIn !== "" ? (
              <>
                You're checked in to <b>{checkedIn}</b>.
              </>
            ) : (
              "Enter the code your doctor shows on the screen to mark yourself present."
            )}
          </p>
          <button className="shome-scan-btn" onClick={() => setScanning(true)}>
            <Icon name="qr" size={20} />
            <span className="shome-scan-btn-text">Scan Attendance QR</span>
          </button>
        </section>

        <section className="shome-courses">
          <p className="shome-h2">Enrolled courses</p>
          <p className="shome-h2-sub">
            {termLabel} · {courses.length} courses
          </p>
          <div className="shome-course-grid">
            {courses.map((info) => {
              const percent = percentOf(info);
              return (
                <article key={info.enrollmentId} className="shome-course">
                  <span className="shome-emoji">{info.offering.emoji}</span>
                  <p className="shome-course-title">
                    {info.course.course_code}: {info.course.title}
                  </p>
                  <p className="shome-course-prof">
                    {info.doctorNames.length > 0
                      ? info.doctorNames.join(", ")
                      : "No doctor yet"}
                  </p>
                  <p className="shome-att-label">
                    Attendance
                    <span className="shome-att-value">
                      {info.attendancePercent !== null ? percent + "%" : "—"}
                    </span>
                  </p>
                  <div className="shome-bar thick">
                    <div
                      className="shome-bar-fill"
                      style={{
                        width:
                          info.attendancePercent !== null ? percent + "%" : "0%",
                      }}
                    />
                  </div>
                  {percent < MIN_ATTENDANCE && (
                    <p className="shome-low">
                      Below the {MIN_ATTENDANCE}% requirement
                    </p>
                  )}
                  {warnings.some(
                    (w) => w.enrollmentId === info.enrollmentId,
                  ) && <p className="shome-low">Absence warning issued</p>}
                  <button
                    className="shome-view"
                    onClick={() => onNavigate("courses/" + info.offering.id)}
                  >
                    View Course <Icon name="arrow" size={14} />
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      </div>

      <aside className="shome-rail">
        <p className="shome-rail-head">
          This week's classes
          <span className="shome-rail-open">{openCount} classes</span>
        </p>
        <div className="shome-filter">
          {["All", "Lecture", "Lab"].map((name) => (
            <button
              key={name}
              className={
                filter === name ? "shome-filter-btn active" : "shome-filter-btn"
              }
              onClick={() => setFilter(name)}
            >
              {name === "All" ? "All" : name + "s"}
            </button>
          ))}
        </div>
        {groupsOfTimeline.map((group) =>
          group.items.length === 0 ? null : (
            <div key={group.name} className="shome-group">
              <p className="shome-group-name">{group.name}</p>
              <ol className="shome-line">
                {group.items.map((item) => (
                  <li key={item.key} className="shome-line-item">
                    <span className={"shome-line-dot " + item.tone} />
                    <p
                      className={
                        item.tone === "done"
                          ? "shome-item-title done"
                          : "shome-item-title"
                      }
                    >
                      <Icon
                        name={item.kind === "Lab" ? "db" : "book"}
                        size={14}
                      />{" "}
                      {item.title}
                    </p>
                    <p className="shome-item-course">{item.course}</p>
                    <p className="shome-item-foot">
                      <span className={"shome-tag " + item.tone}>
                        {item.tag}
                      </span>
                      <span className="shome-item-time">{item.time}</span>
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          ),
        )}
      </aside>
    </div>
  );
}

export default StudentHome;

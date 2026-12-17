import { useEffect, useState } from "react";
import "./StudentHome.css";
import Icon from "../Shared_components/Icon";
import { getMyEnrollments } from "../../backendAcademic";
import { errorText } from "../../backendApi";
import {
  BackendCourse,
  scheduled,
  groupName,
  scheduleWarnings,
  dayShort,
  enrollmentsToCourses,
  groupTypeName,
  hourNumber,
} from "../../courseHelpers";
import { User } from "../../types";
import { firstName, greetingText, hourText } from "../../format";

// Real backend: GET /me/enrollments (courses and groups).
// The right rail shows this week's classes from the group schedules.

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
  hoursUntil: number;
};

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function StudentHome({ user, onNavigate }: StudentHomeProps) {
  const [courses, setCourses] = useState<BackendCourse[]>([]);
  const [filter, setFilter] = useState("All");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setCourses(enrollmentsToCourses(await getMyEnrollments()));
      } catch (err) {
        setError(errorText(err));
      }
    }
    loadData();
  }, [user.id]);

  let groupCount = 0;
  courses.forEach((c) => {
    groupCount = groupCount + c.groups.length;
  });

  // Upcoming classes from the group schedules.
  const now = new Date();
  const nowValue = now.getDay() * 24 + now.getHours() + now.getMinutes() / 60;
  const timeline: TimelineItem[] = [];
  courses.forEach((course) => {
    course.groups.forEach((group) => {
      if (!scheduled(group)) return;
      const day = dayShort(group.dayOfWeek);
      const hour = hourNumber(group.startTime);
      let value = dayNames.indexOf(day) * 24 + hour;
      if (value < nowValue) {
        value = value + 7 * 24;
      }
      const days = Math.floor(value / 24) - now.getDay();
      const kind = groupTypeName(group.groupType);
      timeline.push({
        key: "g" + group.groupId,
        kind: kind,
        title: groupName(group),
        course: course.course.course_code + ": " + course.course.title,
        time:
          day +
          " · " +
          hourText(hour) +
          " – " +
          hourText(hourNumber(group.endTime)),
        tag:
          days === 0
            ? "Today"
            : days === 1
              ? "Tomorrow"
              : "In " + days + " days",
        tone: days === 0 ? "urgent" : days <= 2 ? "soon" : "later",
        hoursUntil: value - nowValue,
      });
    });
  });
  timeline.sort((a, b) => a.hoursUntil - b.hoursUntil);

  const shown = timeline.filter(
    (item) => filter === "All" || item.kind === filter,
  );
  const groupsOfTimeline = [
    {
      name: "Next 24 hours",
      items: shown.filter((item) => item.hoursUntil < 24),
    },
    {
      name: "Next 7 days",
      items: shown.filter((item) => item.hoursUntil >= 24),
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

  const todayCount = timeline.filter((item) => item.hoursUntil < 24).length;

  const numbers = [
    {
      label: "Enrolled courses",
      value: String(courses.length),
      note: termLabel,
      icon: "book",
    },
    {
      label: "Your groups",
      value: String(groupCount),
      note: "lectures and labs",
      icon: "users",
    },
    {
      label: "Next 24 hours",
      value: String(todayCount),
      note: "classes",
      icon: "clock",
    },
  ];

  const warning = scheduleWarnings(courses);
  return (
    <div className="shome">
      {warning && (
        <p className="msg-error" role="alert">
          {warning}
        </p>
      )}
      <div className="shome-main">
        <p className="shome-date">{dateLine}</p>
        <p className="shome-title">
          {greetingText()}, {firstName(user.name)}
        </p>
        <p className="shome-intro">
          You have {todayCount} classes in the next 24 hours.
        </p>

        {error !== "" && <p className="msg-error">{error}</p>}

        <div className="shome-perf">
          {numbers.map((item) => (
            <div key={item.label} className="shome-perf-item">
              <p className="shome-perf-label">
                <Icon name={item.icon} size={14} /> {item.label}
              </p>
              <p className="shome-perf-value">{item.value}</p>
              <p className="shome-perf-note">{item.note}</p>
            </div>
          ))}
        </div>

        <section className="shome-courses">
          <p className="shome-h2">Enrolled courses</p>
          <p className="shome-h2-sub">
            {termLabel} · {courses.length} courses
          </p>
          <div className="shome-course-grid">
            {courses.map((info) => (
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
                <button
                  className="shome-view"
                  onClick={() => onNavigate("courses/" + info.offering.id)}
                >
                  View Course <Icon name="arrow" size={14} />
                </button>
              </article>
            ))}
          </div>
        </section>
      </div>

      <aside className="shome-rail">
        <p className="shome-rail-head">
          Upcoming classes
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

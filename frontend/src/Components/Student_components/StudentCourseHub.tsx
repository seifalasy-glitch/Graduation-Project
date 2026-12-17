import "./StudentCourses.css";
import Icon from "../Shared_components/Icon";
import {
  BackendCourse,
  scheduleText,
  groupCode,
  groupTypeName,
} from "../../courseHelpers";

// One course of the student: its doctors and my groups (from GET /me/enrollments).

type StudentCourseHubProps = {
  info: BackendCourse;
  warning: string;
  onBack: () => void;
};

function StudentCourseHub({ info, warning, onBack }: StudentCourseHubProps) {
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
          <Icon name="users" size={14} />{" "}
          {info.doctorNames.length > 0
            ? info.doctorNames.join(", ")
            : "No doctor yet"}
        </span>
        <span>
          <Icon name="calendar" size={14} /> {info.termLabel}
        </span>
        <span>
          <Icon name="book" size={14} /> {info.programName}
        </span>
      </p>

      <h2 className="hub-subtitle">Your groups</h2>
      {warning && (
        <p className="msg-error" role="alert">
          {warning}
        </p>
      )}
      <ul className="hub-list">
        {info.groups.map((group) => (
          <li key={group.groupId} className="hub-task">
            <span className="hub-task-icon">
              <Icon name={group.groupType === "LECTURE" ? "book" : "db"} />
            </span>
            <span className="hub-task-text">
              <span className="hub-stat-label">
                {groupTypeName(group.groupType)}
              </span>
              <b>Group {groupCode(group.groupType, group.label)}</b>
            </span>
            <span className="hub-task-right">
              <span className="muted">
                <Icon name="clock" size={14} /> {scheduleText(group)}
              </span>
            </span>
          </li>
        ))}
        {info.groups.length === 0 && (
          <li className="empty">You are not in a group yet.</li>
        )}
      </ul>
    </div>
  );
}

export default StudentCourseHub;

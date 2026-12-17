import { useEffect, useState } from "react";
import Icon from "../Shared_components/Icon";
import CourseRoster from "./CourseRoster";
import StudentGroups from "./StudentGroups";
import {
  Enrollment,
  getGroups,
  getOfferingEnrollments,
  Group,
} from "../../backendAcademic";
import { errorText } from "../../backendApi";
import { BackendCourse, groupText, nextClass } from "../../courseHelpers";

// Real backend: the enrollments and groups of one course.

type CourseManageProps = {
  info: BackendCourse;
  color: string;
  onBack: () => void;
  onRefresh: () => void;
  onNavigate: (page: string) => void;
};

export type RosterRow = {
  enrollment: Enrollment;
};

function CourseManage({
  info,
  color,
  onBack,
  onNavigate,
  onRefresh,
}: CourseManageProps) {
  const offeringId = info.offering.id;
  const [tab, setTab] = useState("roster");
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    async function loadData() {
      try {
        setEnrollments(await getOfferingEnrollments(offeringId));
        setGroups(await getGroups(offeringId));
      } catch (err) {
        setError(errorText(err));
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [offeringId, reload]);

  if (loading) return <p className="empty">Loading course...</p>;

  const rows: RosterRow[] = [];
  enrollments.forEach((enrollment) => {
    if (enrollment.status === "ACTIVE") {
      rows.push({ enrollment: enrollment });
    }
  });

  const stats = [
    { label: "Enrolled", value: String(rows.length) },
    { label: "All course groups", value: String(groups.length) },
  ];

  const tabs = [
    { id: "roster", label: "Course Roster · " + rows.length },
    { id: "groups", label: "Student Groups" },
  ];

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
        You teach {info.groups.map((g) => groupText(g)).join("  ·  ")} · Next
        session {nextClass(info.groups)}
      </p>

      {error !== "" && <p className="msg-error">{error}</p>}

      <section className="dmanage-actions">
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
          assigned={info.groups}
          key={offeringId}
          offeringId={offeringId}
          rows={rows}
          groups={groups}
          onChanged={() => {
            setReload(reload + 1);
            onRefresh();
          }}
        />
      )}
    </div>
  );
}

export default CourseManage;

import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "./DoctorCourses.css";
import Icon from "../Shared_components/Icon";
import CourseManage from "./CourseManage";
import { getMyTeachingGroups } from "../../backendAcademic";
import { errorText } from "../../backendApi";
import {
  BackendCourse,
  groupText,
  teachingToCourses,
} from "../../courseHelpers";
import { User } from "../../types";
import { nextClass } from "../../format";

// Real backend: GET /me/teaching-groups, grouped by course.

type DoctorCoursesProps = {
  user: User;
  onNavigate: (page: string) => void;
};

export const courseColors = ["#7f56d9", "#2e90fa", "#12b76a", "#f79009"];

function DoctorCourses({ user, onNavigate }: DoctorCoursesProps) {
  const { offeringId } = useParams();
  const navigate = useNavigate();
  let openId = 0;
  if (offeringId !== undefined) {
    openId = Number(offeringId);
  }
  const [courses, setCourses] = useState<BackendCourse[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setCourses(teachingToCourses(await getMyTeachingGroups()));
      } catch (err) {
        setError(errorText(err));
      }
    }
    loadData();
  }, [user.id]);

  function attendanceText(info: BackendCourse) {
    if (info.attendancePercent === null) {
      return "—";
    }
    return Math.round(Number(info.attendancePercent)) + "%";
  }

  let termLine = "";
  if (courses.length > 0) {
    termLine = courses[0].termLabel;
  }

  const opened = courses.find((info) => info.offering.id === openId);
  if (opened !== undefined) {
    return (
      <CourseManage
        info={opened}
        color={courseColors[courses.indexOf(opened) % 4]}
        onBack={() => navigate("/doctor/courses")}
        onNavigate={onNavigate}
      />
    );
  }

  let total = 0;
  courses.forEach((info) => {
    total = total + info.enrolledCount;
  });

  return (
    <div className="dcourses">
      <p className="dcourses-term">{termLine}</p>
      <h1 className="dcourses-title">Teaching Courses</h1>
      <p className="dcourses-sub">
        {courses.length} courses · {total} students enrolled this term
      </p>

      {error !== "" && <p className="msg-error">{error}</p>}

      <div className="dcourses-list">
        {courses.map((info, index) => {
          const enrolled = info.enrolledCount;
          return (
            <div key={info.offering.id} className="dcourses-card">
              <div className="dcourses-card-top">
                <p className="dcourses-code">
                  <span
                    className="dcourses-dot"
                    style={{ backgroundColor: courseColors[index % 4] }}
                  />
                  <b>{info.course.course_code}</b> · {info.termLabel}
                </p>
                <h2 className="dcourses-name">{info.course.title}</h2>
                <p className="dcourses-meta">
                  {info.groups.map((g) => groupText(g)).join("  ·  ")}
                </p>
                <span className="dcourses-next">
                  {nextClass(info.offering.days, info.offering.start_hour)}
                </span>
              </div>
              <div className="dcourses-stats">
                <div className="dcourses-stat">
                  <p className="dcourses-stat-label">Total Enrolled Students</p>
                  <p className="dcourses-stat-value">
                    {enrolled}
                    <span className="dcourses-cap">
                      {" "}
                      /{" "}
                      {info.offering.capacity > 0
                        ? info.offering.capacity
                        : "no limit"}
                    </span>
                  </p>
                </div>
                <div className="dcourses-stat">
                  <p className="dcourses-stat-label">Avg. attendance</p>
                  <p className="dcourses-stat-value">
                    {attendanceText(info)}
                  </p>
                </div>
              </div>
              <button
                className="dcourses-manage"
                onClick={() => navigate("/doctor/courses/" + info.offering.id)}
              >
                Manage Course <Icon name="arrow" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default DoctorCourses;

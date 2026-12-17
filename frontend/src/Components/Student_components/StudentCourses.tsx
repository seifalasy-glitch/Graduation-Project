import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "./StudentCourses.css";
import Icon from "../Shared_components/Icon";
import StudentCourseHub from "./StudentCourseHub";
import { getMyEnrollments } from "../../backendAcademic";
import { errorText } from "../../backendApi";
import {
  scheduleWarnings,
  BackendCourse,
  enrollmentsToCourses,
} from "../../courseHelpers";
import { User } from "../../types";

// Real backend: GET /me/enrollments.

type StudentCoursesProps = {
  user: User;
};

function StudentCourses({ user }: StudentCoursesProps) {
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
        setCourses(enrollmentsToCourses(await getMyEnrollments()));
      } catch (err) {
        setError(errorText(err));
      }
    }
    loadData();
  }, [user.id]);

  let termLine = "";
  if (courses.length > 0) {
    termLine = courses[0].termLabel;
  }

  const opened = courses.find((info) => info.offering.id === openId);
  if (opened !== undefined) {
    return (
      <StudentCourseHub
        info={opened}
        warning={scheduleWarnings(courses, openId)}
        onBack={() => navigate("/student/courses")}
      />
    );
  }

  return (
    <div className="scourses">
      <p className="scourses-term">{termLine}</p>
      <h1 className="scourses-title">My Courses</h1>
      <p className="scourses-sub">{courses.length} enrolled courses</p>

      {error !== "" && <p className="msg-error">{error}</p>}

      <div className="scourses-grid">
        {courses.map((info) => (
          <article key={info.offering.id} className="scourses-card">
            <span className="scourses-emoji">{info.offering.emoji}</span>
            <span className="scourses-code">{info.course.course_code}</span>
            <h2 className="scourses-name">
              {info.course.course_code}: {info.course.title}
            </h2>
            <p className="scourses-prof">
              <Icon name="users" size={14} />{" "}
              {info.doctorNames.length > 0
                ? info.doctorNames.join(", ")
                : "No doctor yet"}
            </p>
            <button
              className="scourses-go"
              onClick={() => navigate("/student/courses/" + info.offering.id)}
            >
              Go to Course
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}

export default StudentCourses;

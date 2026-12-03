import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "./StudentCourses.css";
import Icon from "../Shared_components/Icon";
import StudentCourseHub from "./StudentCourseHub";
import AiChat from "./AiChat";
import { getAssignments, getSubmissions } from "../../learningApi";
import { getMyEnrollments } from "../../backendAcademic";
import { errorText } from "../../backendApi";
import { BackendCourse, enrollmentsToCourses } from "../../courseHelpers";
import { AssignmentInfo, Enrollment, Submission, User } from "../../types";

// Real backend: GET /me/enrollments. Pending tasks (assignments) still come
// from the mock data: the assignments endpoints are not in the backend yet.

type StudentCoursesProps = {
  user: User;
};

export type PendingTask = {
  key: string;
  kind: string;
  title: string;
  due: string;
  daysLeft: number;
  points: number;
};

function StudentCourses({ user }: StudentCoursesProps) {
  const { offeringId } = useParams();
  const navigate = useNavigate();
  let openId = 0;
  if (offeringId !== undefined) {
    openId = Number(offeringId);
  }
  const [courses, setCourses] = useState<BackendCourse[]>([]);
  const [assignments, setAssignments] = useState<AssignmentInfo[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [chat, setChat] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setCourses(enrollmentsToCourses(await getMyEnrollments()));
      } catch (err) {
        setError(errorText(err));
      }
      try {
        setAssignments(await getAssignments());
        setSubmissions(await getSubmissions());
      } catch (err) {
        setAssignments([]);
      }
    }
    loadData();
  }, [user.id]);

  // The mock screens (AI chat, tasks) use the old Enrollment shape.
  function enrollmentOf(info: BackendCourse): Enrollment {
    return {
      id: info.enrollmentId,
      student_user_id: user.id,
      offering_id: info.offering.id,
      program_id: 0,
      status: "active",
    };
  }

  function getTasks(offeringId: number) {
    const info = courses.find((c) => c.offering.id === offeringId);
    const enrollmentId = info !== undefined ? info.enrollmentId : 0;
    const tasks: PendingTask[] = [];
    assignments.forEach((a) => {
      if (a.offering_id !== offeringId) {
        return;
      }
      const done = submissions.some(
        (s) =>
          s.grade_item_id === a.id &&
          s.enrollment_id === enrollmentId,
      );
      const days = Math.ceil(
        (new Date(a.due_at).getTime() - Date.now()) / 86400000,
      );
      if (!done && days > -7) {
        tasks.push({
          key: "a" + a.id,
          kind: "Assignment",
          title: a.title,
          due: a.due_at,
          daysLeft: days,
          points: a.max_score,
        });
      }
    });
    tasks.sort((x, y) => x.daysLeft - y.daysLeft);
    return tasks;
  }

  function relative(days: number) {
    if (days < 0) {
      return -days + " days overdue";
    }
    if (days <= 1) {
      return "Due tomorrow";
    }
    return "In " + days + " days";
  }

  let termLine = "";
  if (courses.length > 0) {
    termLine = courses[0].termLabel;
  }

  const opened = courses.find((info) => info.offering.id === openId);
  if (opened !== undefined) {
    const doctorName =
      opened.doctorNames.length > 0 ? opened.doctorNames[0] : "your doctor";
    if (chat) {
      return (
        <AiChat
          user={user}
          info={opened}
          enrollment={enrollmentOf(opened)}
          doctorId={0}
          doctorName={doctorName}
          onReturn={() => setChat(false)}
        />
      );
    }
    return (
      <StudentCourseHub
        info={opened}
        doctorName={doctorName}
        tasks={getTasks(opened.offering.id)}
        onBack={() => navigate("/student/courses")}
        onOpenAI={() => setChat(true)}
      />
    );
  }

  let pendingTotal = 0;
  courses.forEach((info) => {
    pendingTotal = pendingTotal + getTasks(info.offering.id).length;
  });

  return (
    <div className="scourses">
      <p className="scourses-term">{termLine}</p>
      <h1 className="scourses-title">My Courses</h1>
      <p className="scourses-sub">
        {courses.length} enrolled courses · {pendingTotal} pending tasks
      </p>

      {error !== "" && <p className="msg-error">{error}</p>}

      <div className="scourses-grid">
        {courses.map((info) => {
          const tasks = getTasks(info.offering.id);
          return (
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
              <p className="scourses-progress-label">
                Attendance
                <span className="scourses-progress-value">
                  {info.attendancePercent !== null
                    ? Math.round(Number(info.attendancePercent)) + "%"
                    : "—"}
                </span>
              </p>
              <div className="progress">
                <div
                  className="progress-fill"
                  style={{
                    width:
                      info.attendancePercent !== null
                        ? Number(info.attendancePercent) + "%"
                        : "0%",
                  }}
                />
              </div>
              {tasks.length > 0 && (
                <p className="scourses-next">
                  <Icon name="clock" size={14} /> Next: <b>{tasks[0].title}</b>{" "}
                  · {relative(tasks[0].daysLeft)}
                </p>
              )}
              <button
                className="scourses-go"
                onClick={() => navigate("/student/courses/" + info.offering.id)}
              >
                Go to Course
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default StudentCourses;

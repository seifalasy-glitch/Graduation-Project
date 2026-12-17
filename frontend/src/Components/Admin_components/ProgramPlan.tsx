import { useEffect, useState } from "react";
import Icon from "../Shared_components/Icon";
import {
  addPlanCourse,
  Course,
  deletePlanCourse,
  getCourses,
  getPlanCourses,
  PlanCourse,
  Program,
  TermType,
} from "../../backendAcademic";
import { errorText } from "../../backendApi";

// The study plan of a program: which course is taken in which level and term.
// Students register only from their plan (API contract: Program plan).

type ProgramPlanProps = {
  program: Program;
  onClose: () => void;
  onChanged: () => void;
};

const termNames: Record<TermType, string> = {
  FALL: "Fall",
  SPRING: "Spring",
  SUMMER: "Summer",
};

function ProgramPlan({ program, onClose, onChanged }: ProgramPlanProps) {
  const [plan, setPlan] = useState<PlanCourse[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState("");
  const [level, setLevel] = useState("1");
  const [termType, setTermType] = useState<TermType>("FALL");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setPlan(await getPlanCourses(program.programId));
        setCourses(await getCourses());
      } catch (err) {
        setError(errorText(err));
      }
    }
    loadData();
  }, [program.programId]);

  async function handleAdd() {
    setError("");
    try {
      const saved = await addPlanCourse(program.programId, {
        courseId: Number(courseId),
        level: Number(level),
        termType: termType,
      });
      setPlan([...plan, saved]);
      setCourseId("");
      onChanged();
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function handleDelete(item: PlanCourse) {
    setError("");
    try {
      await deletePlanCourse(item.planCourseId);
      setPlan(plan.filter((p) => p.planCourseId !== item.planCourseId));
      onChanged();
    } catch (err) {
      setError(errorText(err));
    }
  }

  const sorted = [...plan];
  sorted.sort((a, b) =>
    a.level !== b.level
      ? a.level - b.level
      : a.termType.localeCompare(b.termType),
  );

  return (
    <div>
      <div className="overlay" onClick={onClose} />
      <div className="drawer">
        <p className="page-eyebrow">{program.code}</p>
        <h2 className="modal-title">Study plan · {program.name}</h2>
        <p className="section-desc">
          Students of this program can register only for these courses, in their
          level and term.
        </p>
        <button className="modal-close" onClick={onClose}>
          <Icon name="x" />
        </button>

        {error !== "" && <p className="msg-error">{error}</p>}

        <div className="card plan-add">
          <label className="field-label">Course</label>
          <select
            className="input"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
          >
            <option value="">Choose a course…</option>
            {courses.map((course) => (
              <option key={course.courseId} value={course.courseId}>
                {course.courseCode} · {course.title}
              </option>
            ))}
          </select>
          <div className="plan-row">
            <div className="plan-half">
              <label className="field-label">Level</label>
              <select
                className="input"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    Level {n}
                  </option>
                ))}
              </select>
            </div>
            <div className="plan-half right">
              <label className="field-label">Term</label>
              <select
                className="input"
                value={termType}
                onChange={(e) => setTermType(e.target.value as TermType)}
              >
                <option value="FALL">Fall</option>
                <option value="SPRING">Spring</option>
                <option value="SUMMER">Summer</option>
              </select>
            </div>
          </div>
          <button
            className="btn-primary plan-add-btn"
            disabled={courseId === ""}
            onClick={handleAdd}
          >
            + Add to plan
          </button>
        </div>

        <div className="table-wrap plan-table">
          <table className="table responsive-table">
            <thead>
              <tr>
                <th>Level</th>
                <th>Term</th>
                <th>Course</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {sorted.map((item) => (
                <tr key={item.planCourseId}>
                  <td data-label="Level" className="muted">
                    {item.level}
                  </td>
                  <td data-label="Term" className="muted">
                    {termNames[item.termType]}
                  </td>
                  <td data-label="Course">
                    <b>{item.course.courseCode}</b> {item.course.title}
                  </td>
                  <td>
                    <button
                      className="btn-ghost btn-small btn-danger"
                      onClick={() => handleDelete(item)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
              {sorted.length === 0 && (
                <tr>
                  <td colSpan={4} className="empty">
                    No courses in this plan yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default ProgramPlan;

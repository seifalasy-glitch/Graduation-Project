import { useEffect, useState } from "react";
import "./AdminPrograms.css";
import Icon from "../Shared_components/Icon";
import Switch from "../Shared_components/Switch";
import AddProgramModal from "./AddProgramModal";
import ProgramPlan from "./ProgramPlan";
import {
  addProgram,
  getPrograms,
  Program,
  updateProgram,
} from "../../backendAcademic";
import { errorText } from "../../backendApi";

// Real backend: /programs and /programs/{id}/plan-courses.

const filters = ["All", "Active", "Inactive"];

function AdminPrograms() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [planOf, setPlanOf] = useState<Program | null>(null);
  const [filter, setFilter] = useState("All");
  const [showModal, setShowModal] = useState(false);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setPrograms(await getPrograms());
      } catch (err) {
        setError(errorText(err));
      }
    }
    loadData();
  }, []);

  useEffect(() => {
    if (toast === "") {
      return;
    }
    const timer = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  function countFor(name: string) {
    if (name === "All") {
      return programs.length;
    }
    return programs.filter((p) => p.active === (name === "Active")).length;
  }

  async function handleToggle(program: Program, value: boolean) {
    try {
      const updated = await updateProgram(program.programId, { active: value });
      setPrograms(
        programs.map((p) => (p.programId === program.programId ? updated : p)),
      );
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function handleCreate(
    code: string,
    name: string,
    department: string,
    active: boolean,
  ) {
    try {
      const created = await addProgram({
        code: code,
        name: name,
        active: active,
        department: department,
      });
      setPrograms([created, ...programs]);
      setShowModal(false);
      setToast(name + " added");
    } catch (err) {
      setError(errorText(err));
    }
  }

  const shown = programs.filter(
    (p) => filter === "All" || p.active === (filter === "Active"),
  );

  let activeStudents = 0;
  programs.forEach((p) => {
    if (p.active) {
      activeStudents = activeStudents + p.studentCount;
    }
  });

  return (
    <div>
      <p className="programs-eyebrow">Academic structure</p>
      <div className="programs-head">
        <h1 className="programs-title">Academic Programs</h1>
        <p className="programs-desc">
          Majors and degree programs students can enroll in. Inactive programs
          stay on record but are hidden from new enrollment.
        </p>
        <button
          className="btn-primary programs-add"
          onClick={() => setShowModal(true)}
        >
          + Add Program
        </button>
      </div>

      {error !== "" && <p className="msg-error">{error}</p>}

      <div className="programs-bar">
        <div className="programs-filters">
          {filters.map((name) => (
            <button
              key={name}
              className={
                filter === name ? "programs-filter active" : "programs-filter"
              }
              onClick={() => setFilter(name)}
            >
              {name}{" "}
              <span className="programs-filter-count">{countFor(name)}</span>
            </button>
          ))}
        </div>
        <p className="programs-total">
          {activeStudents} students in active programs
        </p>
      </div>

      <div className="programs-grid">
        {shown.map((program) => (
          <div
            key={program.programId}
            className={
              program.active ? "card programs-card" : "card programs-card off"
            }
          >
            <span className="programs-code">{program.code}</span>
            <span className="programs-switch">
              <Switch
                on={program.active}
                onChange={(v) => handleToggle(program, v)}
              />
            </span>
            <p className="programs-name">{program.name}</p>
            <p className="programs-dept">{program.department}</p>
            <button
              className="btn-ghost btn-small programs-plan-btn"
              onClick={() => setPlanOf(program)}
            >
              Study plan
            </button>
            <p className="programs-foot">
              <span className="programs-stat">
                <Icon name="users" size={14} /> {program.studentCount} students
              </span>
              <span className="programs-stat">
                <Icon name="book" size={14} /> {program.courseCount} courses
              </span>
              <span
                className={
                  program.active ? "programs-state on" : "programs-state"
                }
              >
                {program.active ? "Active" : "Inactive"}
              </span>
            </p>
          </div>
        ))}
        {shown.length === 0 && (
          <p className="programs-empty">No {filter.toLowerCase()} programs.</p>
        )}
      </div>

      {showModal && (
        <AddProgramModal
          existing={programs.map((p) => p.code)}
          onClose={() => setShowModal(false)}
          onSave={handleCreate}
        />
      )}

      {planOf !== null && (
        <ProgramPlan
          program={planOf}
          onClose={() => setPlanOf(null)}
          onChanged={async () => setPrograms(await getPrograms())}
        />
      )}

      {toast !== "" && (
        <div className="programs-toast">
          <span className="programs-toast-icon">
            <Icon name="check" />
          </span>
          {toast}
        </div>
      )}
    </div>
  );
}

export default AdminPrograms;

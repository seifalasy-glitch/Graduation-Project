import { useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import "./AdminTerms.css";
import PageHead from "../Shared_components/PageHead";
import AcademicEditor from "./AcademicEditor";
import Toast from "../Shared_components/Toast";
import Icon from "../Shared_components/Icon";
import {
  addCourse,
  addOffering,
  addTerm,
  Course,
  getCourses,
  getOfferings,
  getTerms,
  Offering,
  Term,
  TermType,
} from "../../backendAcademic";
import { errorText } from "../../backendApi";
import { termLabelOf, termStatus } from "../../courseHelpers";
import { longDate, shortDate } from "../../format";

// Real backend: /terms, /courses and /offerings (API contract "Academic").
// A term is an academic year + Fall / Spring / Summer. Every course added to it
// becomes an offering with a section.

const termTypes: TermType[] = ["FALL", "SPRING", "SUMMER"];

function AdminTerms() {
  const [editCourse, setEditCourse] = useState<Course | null>(null);
  const [editTerm, setEditTerm] = useState<Term | null>(null);
  const [editOffering, setEditOffering] = useState<Offering | null>(null);
  const [expanded, setExpanded] = useState(0);
  const [reload, setReload] = useState(0);

  function closeEditor() {
    setEditCourse(null);
    setEditTerm(null);
    setEditOffering(null);
  }

  function afterEdit() {
    closeEditor();
    setError("");
    setToast("Changes saved.");
    setReload(reload + 1);
  }

  const [courses, setCourses] = useState<Course[]>([]);
  const [terms, setTerms] = useState<Term[]>([]);
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [error, setError] = useState("");

  const [termType, setTermType] = useState<TermType>("FALL");
  const [year, setYear] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [section, setSection] = useState("1");
  const [capacity, setCapacity] = useState("60");
  const location = useLocation();
  const [search, setSearch] = useState<string>(location.state?.filter || "");
  useEffect(() => {
    if (location.state?.filter) {
      setSearch(location.state.filter);
      document.querySelector<HTMLInputElement>(".terms-catalog-input")?.focus();
    }
  }, [location]);
  const [picked, setPicked] = useState<number[]>([]);
  const [toast, setToast] = useState("");
  const [saving, setSaving] = useState(false);

  // New course for the catalog
  const [newOpen, setNewOpen] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newHours, setNewHours] = useState("3");

  useEffect(() => {
    async function loadData() {
      try {
        setCourses(await getCourses());
        setTerms(await getTerms());
        setOfferings(await getOfferings());
      } catch (err) {
        setError(errorText(err));
      }
    }
    loadData();
  }, [reload]);

  // The academic year looks like 2026/2027
  const years = year.trim().split("/");
  const yearOk =
    years.length === 2 &&
    Number(years[0]) > 2000 &&
    Number(years[1]) === Number(years[0]) + 1;
  const badRange = start !== "" && end !== "" && end <= start;
  const ready =
    yearOk &&
    start !== "" &&
    end !== "" &&
    !badRange &&
    section.trim() !== "" &&
    (capacity === "" ||
      (Number.isInteger(Number(capacity)) && Number(capacity) > 0));

  const text = search.toLowerCase();
  const visible = courses.filter((course) =>
    (course.courseCode + course.title).toLowerCase().includes(text),
  );

  function toggle(courseId: number) {
    if (picked.includes(courseId)) {
      setPicked(picked.filter((id) => id !== courseId));
    } else {
      setPicked([...picked, courseId]);
    }
  }

  function getCode(courseId: number) {
    const course = courses.find((item) => item.courseId === courseId);
    if (course === undefined) {
      return "";
    }
    return course.courseCode;
  }

  function reset() {
    setYear("");
    setStart("");
    setEnd("");
    setPicked([]);
    setSearch("");
    setSection("1");
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    let created = false;
    const added: Offering[] = [];
    try {
      const term = await addTerm({
        academicYear: year.trim(),
        termType: termType,
        startDate: start,
        endDate: end,
      });
      created = true;
      setTerms([...terms, term]);
      for (const courseId of picked) {
        const offering = await addOffering({
          courseId: courseId,
          termId: term.termId,
          section: section.trim(),
          capacity: capacity.trim() === "" ? null : Number(capacity),
          courseworkMax: 40,
        });
        added.push(offering);
      }
      setOfferings([...offerings, ...added]);
      setToast(
        termLabelOf(term) +
          " saved with " +
          added.length +
          " course offerings.",
      );
      reset();
    } catch (err) {
      if (created) {
        setOfferings([...offerings, ...added]);
        reset();
        setError(
          "Term created with " +
            added.length +
            " of " +
            picked.length +
            " offerings. Check the term before retrying. " +
            errorText(err),
        );
      } else setError(errorText(err));
    }
    setSaving(false);
  }

  async function handleNewCourse(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    try {
      const saved = await addCourse({
        courseCode: newCode.trim().toUpperCase(),
        title: newTitle.trim(),
        creditHours: Number(newHours),
      });
      setCourses([...courses, saved]);
      setPicked([...picked, saved.courseId]);
      setNewCode("");
      setNewTitle("");
      setNewHours("3");
      setNewOpen(false);
    } catch (err) {
      setError(errorText(err));
    }
  }

  function getStatusClass(status: string) {
    if (status === "Active") {
      return "pill purple terms-status";
    }
    return "pill terms-status";
  }

  return (
    <div>
      <PageHead
        eyebrow="Admin · Academic structure"
        title="Academic Terms"
        desc="Define a term's calendar and the courses offered within it."
      />

      {toast !== "" && (
        <div className="terms-gap">
          <Toast text={toast} onClose={() => setToast("")} />
        </div>
      )}
      {error !== "" && <p className="msg-error">{error}</p>}

      <section className="card terms-form">
        <div className="terms-form-head">
          <h2 className="terms-h2">Add Academic Term</h2>
        </div>
        <div className="terms-form-body">
          <div className="terms-date">
            <label className="field-label">Term</label>
            <select
              className="input"
              value={termType}
              onChange={(e) => setTermType(e.target.value as TermType)}
            >
              {termTypes.map((type) => (
                <option key={type} value={type}>
                  {type.charAt(0) + type.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </div>
          <div className="terms-date right">
            <label className="field-label">Academic Year</label>
            <input
              className="input"
              value={year}
              placeholder="e.g., 2026/2027"
              onChange={(e) => setYear(e.target.value)}
            />
          </div>
          {year !== "" && !yearOk && (
            <p className="terms-bad">Write the year like 2026/2027.</p>
          )}

          <div className="terms-dates">
            <div className="terms-date">
              <label className="field-label">Start Date</label>
              <input
                className="input"
                type="date"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </div>
            <div className="terms-date right">
              <label className="field-label">End Date</label>
              <input
                className={badRange ? "input bad" : "input"}
                type="date"
                value={end}
                min={start}
                onChange={(e) => setEnd(e.target.value)}
              />
            </div>
          </div>
          {badRange && (
            <p className="terms-bad">
              <Icon name="alert" /> End date must be after the start date.
            </p>
          )}

          <div className="terms-dates">
            <div className="terms-date">
              <label className="field-label">
                Section for the added courses
              </label>
              <input
                className="input"
                value={section}
                placeholder="e.g., 1"
                onChange={(e) => setSection(e.target.value)}
              />
            </div>
            <div className="terms-date right">
              <label className="field-label">
                Capacity
                <span className="field-hint">empty = no limit</span>
              </label>
              <input
                className="input"
                type="number"
                min={1}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
              />
            </div>
          </div>

          <label className="field-label terms-courses-label">
            Add Courses
            <span className="field-hint">{picked.length} added</span>
          </label>
          {picked.length > 0 && (
            <div className="terms-chips">
              {picked.map((courseId) => (
                <span key={courseId} className="chip">
                  {getCode(courseId)}
                  <button className="chip-x" onClick={() => toggle(courseId)}>
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="terms-catalog">
            <div className="terms-catalog-search">
              <Icon name="search" />
              <input
                className="terms-catalog-input"
                value={search}
                placeholder="Search course catalog"
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="terms-catalog-list">
              {visible.map((course) => {
                const on = picked.includes(course.courseId);
                return (
                  <div key={course.courseId} className="catalog-entry">
                    <button
                      className={on ? "terms-course on" : "terms-course"}
                      onClick={() => toggle(course.courseId)}
                    >
                      <span className={on ? "terms-box on" : "terms-box"}>
                        {on ? "✓" : ""}
                      </span>
                      <b className="terms-code">{course.courseCode}</b>
                      <span className="muted">
                        {course.title} · {course.creditHours} credits
                      </span>
                    </button>
                    <button
                      className="btn-ghost btn-small"
                      aria-label={"Edit " + course.courseCode}
                      onClick={() => setEditCourse(course)}
                    >
                      Edit
                    </button>
                  </div>
                );
              })}
              {visible.length === 0 && (
                <p className="empty">No courses in the catalog match.</p>
              )}
            </div>
            <div className="terms-catalog-search">
              {newOpen ? (
                <form onSubmit={handleNewCourse}>
                  <input
                    className="input terms-new-code"
                    value={newCode}
                    placeholder="Code, e.g. COMP301"
                    onChange={(e) => setNewCode(e.target.value)}
                  />
                  <input
                    className="input terms-new-title"
                    value={newTitle}
                    placeholder="Course title"
                    onChange={(e) => setNewTitle(e.target.value)}
                  />
                  <input
                    className="input terms-new-hours"
                    type="number"
                    min={1}
                    value={newHours}
                    onChange={(e) => setNewHours(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-ghost btn-small"
                    onClick={() => setNewOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className="btn-primary btn-small"
                    disabled={
                      newCode.trim() === "" ||
                      newTitle.trim() === "" ||
                      !(Number(newHours) > 0)
                    }
                  >
                    Add to catalog
                  </button>
                </form>
              ) : (
                <button
                  className="btn-ghost btn-small"
                  onClick={() => setNewOpen(true)}
                >
                  + New course in the catalog
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="terms-form-foot">
          <button className="btn-ghost" onClick={reset}>
            Clear
          </button>
          <button
            className="btn-primary"
            disabled={!ready || saving}
            onClick={handleSave}
          >
            <Icon name="db" />
            Save Academic Structure
          </button>
        </div>
      </section>

      <section className="terms-existing">
        <h2 className="terms-h2">Existing terms</h2>
        <ul className="card terms-list">
          {terms.map((term) => (
            <li key={term.termId} className="terms-row">
              <span className="subtle">
                <Icon name="calendar" />
              </span>
              <b className="terms-name">{termLabelOf(term)}</b>
              <span className="terms-range">
                {shortDate(term.startDate)} – {longDate(term.endDate)}
              </span>
              <button
                className="btn-ghost btn-small"
                onClick={() => setEditTerm(term)}
              >
                Edit term
              </button>
              <button
                className="btn-ghost btn-small terms-count"
                aria-expanded={expanded === term.termId}
                onClick={() =>
                  setExpanded(expanded === term.termId ? 0 : term.termId)
                }
              >
                {
                  offerings.filter(
                    (offering) => offering.term.termId === term.termId,
                  ).length
                }{" "}
                offerings {expanded === term.termId ? "−" : "+"}
              </button>
              <span className={getStatusClass(termStatus(term))}>
                {termStatus(term)}
              </span>
              {expanded === term.termId && (
                <div className="term-offerings">
                  {offerings
                    .filter((o) => o.term.termId === term.termId)
                    .map((item) => (
                      <div className="offering-line" key={item.offeringId}>
                        <b>{item.course.courseCode}</b>
                        <span>
                          {item.course.title} / Section {item.section}
                        </span>
                        <span>
                          {item.enrolledCount} enrolled /{" "}
                          {item.capacity ?? "no limit"}
                        </span>
                        <button
                          className="btn-ghost btn-small"
                          onClick={() => setEditOffering(item)}
                        >
                          Edit offering
                        </button>
                      </div>
                    ))}
                  {!offerings.some((o) => o.term.termId === term.termId) && (
                    <p className="empty">No offerings in this term.</p>
                  )}
                </div>
              )}
            </li>
          ))}
          {terms.length === 0 && <li className="empty">No terms yet.</li>}
        </ul>
      </section>
      {(editCourse || editTerm || editOffering) && (
        <AcademicEditor
          course={editCourse}
          term={editTerm}
          offering={editOffering}
          onClose={closeEditor}
          onSaved={afterEdit}
        />
      )}
    </div>
  );
}

export default AdminTerms;

import { useState } from "react";
import {
  Course,
  Term,
  TermType,
  Offering,
  updateCourse,
  updateTerm,
  updateOffering,
} from "../../backendAcademic";
import { errorText } from "../../backendApi";

type Props = {
  course: Course | null;
  term: Term | null;
  offering: Offering | null;
  onClose: () => void;
  onSaved: () => void;
};

// The parent opens a fresh form with just the selected item.
function AcademicEditor({ course, term, offering, onClose, onSaved }: Props) {
  const [code, setCode] = useState(course?.courseCode || "");
  const [title, setTitle] = useState(course?.title || "");
  const [hours, setHours] = useState(String(course?.creditHours ?? ""));
  const [year, setYear] = useState(term?.academicYear || "");
  const [type, setType] = useState<TermType>(term?.termType || "FALL");
  const [start, setStart] = useState(term?.startDate || "");
  const [end, setEnd] = useState(term?.endDate || "");
  const [section, setSection] = useState(offering?.section || "");
  const [capacity, setCapacity] = useState(String(offering?.capacity ?? ""));
  const [max, setMax] = useState(String(offering?.courseworkMax ?? ""));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (term) {
      const years = year.trim().split("/");
      if (
        years.length !== 2 ||
        Number(years[0]) <= 2000 ||
        Number(years[1]) !== Number(years[0]) + 1
      ) {
        setError("Enter two consecutive years, e.g. 2026/2027.");
        return;
      }
      if (end <= start) {
        setError("End date must be after the start date.");
        return;
      }
    }
    setSaving(true);
    try {
      if (course) {
        await updateCourse(course.courseId, {
          courseCode: code.trim().toUpperCase(),
          title: title.trim(),
          creditHours: Number(hours),
        });
      } else if (term) {
        await updateTerm(term.termId, {
          academicYear: year.trim(),
          termType: type,
          startDate: start,
          endDate: end,
        });
      } else if (offering) {
        await updateOffering(offering.offeringId, {
          section: section.trim(),
          capacity: capacity === "" ? undefined : Number(capacity),
          courseworkMax: Number(max),
        });
      }
      onSaved();
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  }

  return (
    <div className="edit-shade">
      <form
        className="card edit-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-title"
        onSubmit={save}
      >
        <h2 id="edit-title">
          Edit {course ? "course" : term ? "term" : "offering"}
        </h2>
        {course && (
          <>
            <label>
              Course code
              <input
                autoFocus
                className="input"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            <label>
              Title
              <input
                className="input"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label>
              Credit hours
              <input
                className="input"
                required
                type="number"
                min="1"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
              />
            </label>
          </>
        )}
        {term && (
          <>
            <label>
              Academic year
              <input
                autoFocus
                className="input"
                required
                value={year}
                onChange={(e) => setYear(e.target.value)}
              />
            </label>
            <label>
              Term
              <select
                className="input"
                value={type}
                onChange={(e) => setType(e.target.value as TermType)}
              >
                <option value="FALL">Fall</option>
                <option value="SPRING">Spring</option>
                <option value="SUMMER">Summer</option>
              </select>
            </label>
            <label>
              Start date
              <input
                className="input"
                required
                type="date"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label>
              End date
              <input
                className="input"
                required
                type="date"
                min={start}
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </label>
          </>
        )}
        {offering && (
          <>
            <p className="muted">
              {offering.course.courseCode} / {offering.term.academicYear} /{" "}
              {offering.term.termType}
            </p>
            <label>
              Section
              <input
                autoFocus
                className="input"
                required
                value={section}
                onChange={(e) => setSection(e.target.value)}
              />
            </label>
            <label>
              Capacity
              <input
                className="input"
                required={offering.capacity !== null}
                placeholder="No limit"
                type="number"
                min={Math.max(1, offering.enrolledCount)}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
              />
            </label>
            <label>
              Coursework maximum
              <input
                className="input"
                required
                type="number"
                step="0.01"
                min="0"
                value={max}
                onChange={(e) => setMax(e.target.value)}
              />
            </label>
          </>
        )}
        {error && (
          <p role="alert" className="msg-error">
            {error}
          </p>
        )}
        <div className="edit-actions">
          <button
            type="button"
            className="btn-ghost"
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="btn-primary" disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default AcademicEditor;

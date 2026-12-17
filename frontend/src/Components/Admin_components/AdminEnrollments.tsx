import { matchesStudent } from "../../format";
import { useEffect, useState } from "react";
import "./AdminEnrollments.css";
import "./AdminUsers.css";
import PageHead from "../Shared_components/PageHead";
import Toast from "../Shared_components/Toast";
import Icon from "../Shared_components/Icon";
import OfferingGroups from "./OfferingGroups";
import {
  addEnrollment,
  addMember,
  downloadEnrollmentsTemplate,
  Enrollment,
  getGroups,
  getOfferingEnrollments,
  getOfferings,
  getPrograms,
  getTerms,
  getUsersWithRole,
  Group,
  importEnrollments,
  Offering,
  Program,
  Term,
  updateEnrollment,
} from "../../backendAcademic";
import { ApiUser, BulkImportResult, errorText } from "../../backendApi";
import {
  currentTerm,
  groupText,
  overlaps,
  scheduled,
  termLabelOf,
} from "../../courseHelpers";

// Real backend: offerings, enrollments, groups, teaching assignments and the
// enrollment Excel import (API contract "Enrollment" and "Bulk import").

function AdminEnrollments() {
  const [terms, setTerms] = useState<Term[]>([]);
  const [termId, setTermId] = useState("");
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [refresh, setRefresh] = useState(0);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [offeringId, setOfferingId] = useState("");
  const [programs, setPrograms] = useState<Program[]>([]);
  const [students, setStudents] = useState<ApiUser[]>([]);
  const [doctors, setDoctors] = useState<ApiUser[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const [tab, setTab] = useState("students");
  const [programId, setProgramId] = useState("");
  const [lectureId, setLectureId] = useState("");
  const [labId, setLabId] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [picked, setPicked] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [seatEdits, setSeatEdits] = useState<Record<number, string>>({});

  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<BulkImportResult | null>(null);
  const [importing, setImporting] = useState(false);

  // Terms, programs, students and doctors once.
  useEffect(() => {
    async function loadData() {
      try {
        const termList = await getTerms();
        setTerms(termList);
        const now = currentTerm(termList);
        if (now !== undefined) {
          setTermId(String(now.termId));
        } else if (termList.length > 0) {
          setTermId(String(termList[0].termId));
        }
        setPrograms(await getPrograms());
        setStudents(await getUsersWithRole("STUDENT"));
        setDoctors(await getUsersWithRole("DOCTOR"));
      } catch (err) {
        setError(errorText(err));
      }
    }
    loadData();
  }, []);

  // The offerings of the chosen term.
  useEffect(() => {
    let cancelled = false;
    async function loadOfferings() {
      if (termId === "") {
        return;
      }
      try {
        const list = await getOfferings(Number(termId));
        if (cancelled) return;
        setOfferings(list);
        setOfferingId("");
      } catch (err) {
        if (!cancelled) setError(errorText(err));
      }
    }
    loadOfferings();
    return () => {
      cancelled = true;
    };
  }, [termId]);

  // Groups and enrollments of the chosen offering.
  useEffect(() => {
    let cancelled = false;
    async function loadOffering() {
      if (offeringId === "") {
        setLoadingRoster(false);
        setGroups([]);
        setEnrollments([]);
        return;
      }
      try {
        setLoadingRoster(true);
        const list = await getGroups(Number(offeringId));
        const roster = await getOfferingEnrollments(Number(offeringId));
        if (cancelled) return;
        setGroups(list);
        setEnrollments(roster);
      } catch (err) {
        if (!cancelled) setError(errorText(err));
      } finally {
        if (!cancelled) setLoadingRoster(false);
      }
    }
    setGroups([]);
    setEnrollments([]);
    setError("");
    setSeatEdits({});
    loadOffering();
    setPicked([]);
    setLectureId("");
    setLabId("");
    setResult(null);
    setFile(null);
    return () => {
      cancelled = true;
    };
  }, [offeringId, refresh]);

  async function reloadOffering() {
    try {
      setGroups(await getGroups(Number(offeringId)));
      setEnrollments(await getOfferingEnrollments(Number(offeringId)));
    } catch (err) {
      setError(errorText(err));
    }
  }

  const offering = loadingRoster
    ? undefined
    : offerings.find((o) => String(o.offeringId) === offeringId);
  let capacity = 0;
  if (offering !== undefined && offering.capacity !== null) {
    capacity = offering.capacity;
  }
  const active = enrollments.filter((e) => e.status === "ACTIVE");

  // Students who are not enrolled in this offering yet.
  const studentText = studentSearch.toLowerCase();
  const visibleStudents = students.filter(
    (item) =>
      !active.some((e) => e.student.userId === item.userId) &&
      matchesStudent(item, studentText),
  );
  const allOn =
    visibleStudents.length > 0 &&
    visibleStudents.every((item) => picked.includes(item.userId));

  const lectures = groups.filter((g) => g.groupType === "LECTURE");
  const labs = groups.filter((g) => g.groupType === "PRACTICAL");
  const lecture = lectures.find((g) => String(g.groupId) === lectureId);
  const lab = labs.find((g) => String(g.groupId) === labId);
  const issue =
    (lectureId && (!lecture || !scheduled(lecture))) ||
    (labId && (!lab || !scheduled(lab)))
      ? "Select a group with a confirmed time or leave it unassigned."
      : lecture && lab && overlaps(lecture, lab)
        ? "The lecture and lab overlap. Choose a different group."
        : "";
  const ready =
    !issue && offering !== undefined && programId !== "" && picked.length > 0;

  function toggleStudent(userId: number) {
    if (picked.includes(userId)) {
      setPicked(picked.filter((id) => id !== userId));
    } else {
      setPicked([...picked, userId]);
    }
  }

  function toggleAll() {
    if (allOn) {
      setPicked(
        picked.filter(
          (id) => !visibleStudents.some((item) => item.userId === id),
        ),
      );
    } else {
      const next = [...picked];
      visibleStudents.forEach((item) => {
        if (!next.includes(item.userId)) {
          next.push(item.userId);
        }
      });
      setPicked(next);
    }
  }

  async function handleSave() {
    if (!ready || saving || offering === undefined) {
      return;
    }
    setSaving(true);
    setError("");
    let saved = 0;
    let incomplete = "";
    try {
      for (const userId of picked) {
        const enrollment = await addEnrollment(offering.offeringId, {
          studentUserId: userId,
          programId: Number(programId),
          seatNo: "",
        });
        incomplete =
          students.find((s) => s.userId === userId)?.fullName || "A student";
        if (lectureId !== "") {
          await addMember(Number(lectureId), enrollment.enrollmentId);
        }
        if (labId !== "") {
          await addMember(Number(labId), enrollment.enrollmentId);
        }
        incomplete = "";
        saved = saved + 1;
      }
      setToast(
        saved +
          " students enrolled. They will see the course on their home screen.",
      );
      setPicked([]);
    } catch (err) {
      setPicked([]);
      setError(
        (incomplete
          ? incomplete +
            " was enrolled. Check their group assignments before continuing. "
          : "") +
          (saved > 0 ? saved + " completed. " : "") +
          errorText(err),
      );
    }
    await reloadOffering();
    setSaving(false);
  }

  async function handleSeat(enrollment: Enrollment) {
    const value = seatEdits[enrollment.enrollmentId];
    if (value === undefined) {
      return;
    }
    setError("");
    try {
      await updateEnrollment(enrollment.enrollmentId, { seatNo: value.trim() });
      const next = { ...seatEdits };
      delete next[enrollment.enrollmentId];
      setSeatEdits(next);
      await reloadOffering();
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function handleWithdraw(enrollment: Enrollment) {
    if (
      !window.confirm(
        "Withdraw " + enrollment.student.fullName + " from this course?",
      )
    )
      return;
    setError("");
    try {
      await updateEnrollment(enrollment.enrollmentId, { status: "WITHDRAWN" });
      setToast(enrollment.student.fullName + " was withdrawn from the course.");
      await reloadOffering();
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function handleTemplate() {
    setError("");
    try {
      await downloadEnrollmentsTemplate(Number(offeringId));
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    if (!e.target.files || e.target.files.length === 0) {
      return;
    }
    const picked = e.target.files[0];
    e.target.value = "";
    setFile(picked);
    setError("");
    setImporting(true);
    try {
      setResult(await importEnrollments(Number(offeringId), picked, "PREVIEW"));
    } catch (err) {
      setError(errorText(err));
    }
    setImporting(false);
  }

  async function handleImport() {
    if (file === null) {
      return;
    }
    setImporting(true);
    setError("");
    try {
      const saved = await importEnrollments(Number(offeringId), file, "COMMIT");
      if (saved.saved) {
        setToast(
          "Excel saved: " +
            saved.toCreate +
            " new enrollments, " +
            saved.toUpdate +
            " updated.",
        );
        setResult(null);
        setFile(null);
        await reloadOffering();
      } else {
        setResult(saved);
      }
    } catch (err) {
      setError(errorText(err));
    }
    setImporting(false);
  }

  function offeringLabel(item: Offering) {
    return (
      item.course.courseCode +
      " · " +
      item.course.title +
      " — Section " +
      item.section
    );
  }

  return (
    <div>
      <PageHead
        eyebrow="Admin · Academic structure"
        title="Enrollments & Assignments"
        desc="Enroll students in a course, set up its lecture and lab groups, and link a doctor to each group."
      />

      {toast !== "" && (
        <div className="enroll-gap">
          <Toast text={toast} onClose={() => setToast("")} />
        </div>
      )}
      {error !== "" && <p className="msg-error enroll-gap">{error}</p>}

      <div className="enroll-layout">
        <div className="enroll-main">
          <label className="field-label">Term</label>
          <select
            className="input"
            value={termId}
            disabled={saving || importing}
            onChange={(e) => {
              setOfferingId("");
              setOfferings([]);
              setTermId(e.target.value);
            }}
          >
            {terms.map((term) => (
              <option key={term.termId} value={term.termId}>
                {termLabelOf(term)}
              </option>
            ))}
          </select>

          <label className="field-label enroll-block">
            Select Course & Section
          </label>
          <select
            className={offeringId === "" ? "input placeholder" : "input"}
            value={offeringId}
            disabled={saving || importing}
            onChange={(e) => setOfferingId(e.target.value)}
          >
            <option value="">Choose a course section…</option>
            {offerings.map((item) => (
              <option key={item.offeringId} value={item.offeringId}>
                {offeringLabel(item)}
              </option>
            ))}
          </select>
          {loadingRoster && <p className="empty">Loading course...</p>}
          {offerings.length === 0 && termId !== "" && (
            <p className="enroll-hint">
              This term has no courses yet. Add them in Academic Terms.
            </p>
          )}

          {offering !== undefined && (
            <div className="tabs enroll-block">
              <button
                className={tab === "students" ? "tab active" : "tab"}
                onClick={() => setTab("students")}
              >
                Enroll students
              </button>
              <button
                className={tab === "groups" ? "tab active" : "tab"}
                onClick={() => setTab("groups")}
              >
                Groups & doctors · {groups.length}
              </button>
              <button
                className={tab === "enrolled" ? "tab active" : "tab"}
                onClick={() => setTab("enrolled")}
              >
                Enrolled · {active.length}
              </button>
              <button
                className={tab === "import" ? "tab active" : "tab"}
                onClick={() => setTab("import")}
              >
                Excel import
              </button>
            </div>
          )}

          {offering !== undefined && tab === "groups" && (
            <OfferingGroups
              key={offering.offeringId}
              offeringId={offering.offeringId}
              groups={groups}
              doctors={doctors}
              onChanged={() => setRefresh((value) => value + 1)}
            />
          )}

          {offering !== undefined && tab === "students" && (
            <div>
              <label className="field-label enroll-block">Program</label>
              <select
                className={programId === "" ? "input placeholder" : "input"}
                value={programId}
                onChange={(e) => setProgramId(e.target.value)}
              >
                <option value="">The students' program…</option>
                {programs
                  .filter((p) => p.active)
                  .map((p) => (
                    <option key={p.programId} value={p.programId}>
                      {p.code} · {p.name}
                    </option>
                  ))}
              </select>

              <div className="enroll-block">
                <div className="terms-date">
                  <label className="field-label">Lecture group</label>
                  <select
                    className="input"
                    value={lectureId}
                    onChange={(e) => setLectureId(e.target.value)}
                  >
                    <option value="">No lecture group now</option>
                    {lectures.map((g) => (
                      <option key={g.groupId} value={g.groupId}>
                        {groupText(g)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="terms-date right">
                  <label className="field-label">Lab group</label>
                  <select
                    className="input"
                    value={labId}
                    onChange={(e) => setLabId(e.target.value)}
                  >
                    <option value="">No lab group now</option>
                    {labs.map((g) => (
                      <option key={g.groupId} value={g.groupId}>
                        {groupText(g)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="field-label enroll-block">
                Enroll Students
                <span className="field-hint">{picked.length} selected</span>
              </label>
              {issue && (
                <p className="msg-error" role="alert">
                  {issue}
                </p>
              )}
              <div className="enroll-students">
                <div className="enroll-students-bar">
                  <span className="subtle">
                    <Icon name="search" />
                  </span>
                  <input
                    className="enroll-students-input"
                    value={studentSearch}
                    placeholder="Filter by name or student ID"
                    onChange={(e) => setStudentSearch(e.target.value)}
                  />
                  <button className="enroll-select-all" onClick={toggleAll}>
                    {allOn ? "Clear visible" : "Select all"}
                  </button>
                </div>
                <ul className="enroll-students-list">
                  {visibleStudents.map((item) => {
                    const on = picked.includes(item.userId);
                    return (
                      <li key={item.userId}>
                        <label
                          className={
                            on ? "enroll-student on" : "enroll-student"
                          }
                        >
                          <input
                            className="checkbox"
                            type="checkbox"
                            checked={on}
                            onChange={() => toggleStudent(item.userId)}
                          />
                          <span className="enroll-student-name">
                            {item.fullName}
                          </span>
                          <span className="enroll-student-id">
                            {item.universityId}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                  {visibleStudents.length === 0 && (
                    <li className="enroll-dropdown-empty">
                      No students to add.
                    </li>
                  )}
                </ul>
              </div>
            </div>
          )}

          {offering !== undefined && tab === "enrolled" && (
            <div className="table-wrap enroll-block">
              <table className="table responsive-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Program</th>
                    <th>Seat no.</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {enrollments.map((item) => {
                    const edit = seatEdits[item.enrollmentId];
                    return (
                      <tr key={item.enrollmentId}>
                        <td>
                          <b>{item.student.fullName}</b>
                          <p className="subtle">{item.student.universityId}</p>
                        </td>
                        <td data-label="Program" className="muted">
                          {item.programName}
                        </td>
                        <td data-label="Seat no.">
                          <input
                            className="input enroll-seat"
                            value={
                              edit !== undefined
                                ? edit
                                : item.seatNo !== null
                                  ? item.seatNo
                                  : ""
                            }
                            placeholder="—"
                            onChange={(e) =>
                              setSeatEdits({
                                ...seatEdits,
                                [item.enrollmentId]: e.target.value,
                              })
                            }
                          />
                          {edit !== undefined && (
                            <button
                              className="btn-ghost btn-small"
                              onClick={() => handleSeat(item)}
                            >
                              Save
                            </button>
                          )}
                        </td>
                        <td data-label="Status">
                          <span
                            className={
                              item.status === "ACTIVE" ? "pill green" : "pill"
                            }
                          >
                            {item.status.charAt(0) +
                              item.status.slice(1).toLowerCase()}
                          </span>
                        </td>
                        <td>
                          {item.status === "ACTIVE" && (
                            <button
                              className="btn-ghost btn-small btn-danger"
                              onClick={() => handleWithdraw(item)}
                            >
                              Withdraw
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {enrollments.length === 0 && (
                    <tr>
                      <td colSpan={5} className="empty">
                        No students in this course yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {offering !== undefined && tab === "import" && (
            <section className="card users-import enroll-block">
              <div className="users-import-head">
                <h2 className="users-h2">Import enrollments via Excel</h2>
                <p className="users-small">
                  Columns: UniversityId, ProgramCode, SeatNo, LectureGroup,
                  LabGroup.
                </p>
                <button className="users-template" onClick={handleTemplate}>
                  Download template
                </button>
              </div>
              <div className="users-import-body">
                <label className="users-drop">
                  <span className="users-drop-icon">
                    <Icon name="upload" size={24} />
                  </span>
                  <span className="users-drop-title">
                    {importing
                      ? "Checking " + (file !== null ? file.name : "") + "…"
                      : file !== null
                        ? file.name
                        : "Choose the Excel file"}
                  </span>
                  <span className="users-drop-sub">
                    .xlsx made from the template
                  </span>
                  <input
                    className="hidden-input"
                    type="file"
                    accept=".xlsx"
                    onChange={handleFile}
                  />
                </label>

                {result !== null && result.errorCount > 0 && (
                  <div className="table-wrap enroll-block">
                    <table className="table responsive-table">
                      <thead>
                        <tr>
                          <th>Row</th>
                          <th>Column</th>
                          <th>Issue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.errors.map((row, index) => (
                          <tr key={index}>
                            <td data-label="Row" className="users-strong">
                              Row {row.rowNo}
                            </td>
                            <td data-label="Column" className="muted">
                              {row.column || "—"}
                            </td>
                            <td data-label="Issue" className="users-issue">
                              {row.message}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {result !== null && result.errorCount === 0 && (
                  <div className="users-actions">
                    <span className="users-small">
                      {result.totalRows} rows · {result.toCreate} new ·{" "}
                      {result.toUpdate} changed · {result.unchanged} unchanged
                    </span>{" "}
                    <button
                      className="btn-primary"
                      disabled={importing}
                      onClick={handleImport}
                    >
                      <Icon name="db" />
                      Save enrollments
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        <aside className="card enroll-summary">
          <p className="enroll-summary-title">Summary</p>
          <p className="enroll-summary-label">Course</p>
          <p className="enroll-summary-value">
            {offering !== undefined ? offeringLabel(offering) : "—"}
          </p>
          <p className="enroll-summary-label">Groups</p>
          <p className="enroll-summary-value">
            {lectures.length} lecture · {labs.length} lab
          </p>
          <p className="enroll-summary-label">Students</p>
          <p className="enroll-summary-value">
            {active.length + picked.length}{" "}
            <span className="enroll-capacity">
              / {capacity > 0 ? capacity : "no limit"}
            </span>
          </p>
          <div className="progress enroll-progress">
            <div
              className="progress-fill"
              style={{
                width:
                  capacity > 0
                    ? ((active.length + picked.length) / capacity) * 100 + "%"
                    : "0%",
              }}
            />
          </div>
          <button
            className="btn-primary enroll-full"
            disabled={!ready || saving || tab !== "students"}
            onClick={handleSave}
          >
            <Icon name="check" />
            {saving ? "Saving…" : "Save Enrollments"}
          </button>
          <button
            className="btn-ghost enroll-full"
            onClick={() => setPicked([])}
          >
            Reset
          </button>
          {!ready && tab === "students" && (
            <p className="enroll-hint">
              Choose a course, a program and at least one student.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}

export default AdminEnrollments;

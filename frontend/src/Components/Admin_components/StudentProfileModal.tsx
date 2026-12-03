import { useEffect, useState } from "react";
import Icon from "../Shared_components/Icon";
import {
  getPrograms,
  getStudentProfile,
  getUsersWithRole,
  Program,
  saveStudentProfile,
} from "../../backendAcademic";
import { ApiUser, errorCode, errorText } from "../../backendApi";

// A student's registration profile: program, level, credit limit and advisor
// (PUT /admin/students/{userId}/profile). Course registration needs it.

type StudentProfileModalProps = {
  student: ApiUser;
  onClose: () => void;
  onSaved: (text: string) => void;
};

function StudentProfileModal({
  student,
  onClose,
  onSaved,
}: StudentProfileModalProps) {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [doctors, setDoctors] = useState<ApiUser[]>([]);
  const [programId, setProgramId] = useState("");
  const [level, setLevel] = useState("1");
  const [maxCredits, setMaxCredits] = useState("18");
  const [advisorId, setAdvisorId] = useState("");
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setPrograms(await getPrograms());
        setDoctors(await getUsersWithRole("DOCTOR"));
      } catch (err) {
        setError(errorText(err));
      }
      try {
        const profile = await getStudentProfile(student.userId);
        setProgramId(String(profile.programId));
        setLevel(String(profile.level));
        setMaxCredits(String(profile.maxCreditHours));
        setAdvisorId(profile.advisor !== null ? String(profile.advisor.userId) : "");
      } catch (err) {
        // No profile yet: the form starts empty.
        if (errorCode(err) !== "" && errorCode(err).endsWith("NOT_FOUND")) {
          setIsNew(true);
        } else {
          setError(errorText(err));
        }
      }
    }
    loadData();
  }, [student.userId]);

  const valid =
    programId !== "" && Number(level) >= 1 && Number(maxCredits) >= 1;

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await saveStudentProfile(student.userId, {
        programId: Number(programId),
        level: Number(level),
        maxCreditHours: Number(maxCredits),
        advisorId: advisorId === "" ? null : Number(advisorId),
      });
      onSaved(student.fullName + "'s profile was saved.");
    } catch (err) {
      setError(errorText(err));
    }
    setSaving(false);
  }

  return (
    <div>
      <div className="overlay" onClick={onClose} />
      <form className="modal" onSubmit={handleSave}>
        <div className="modal-head">
          <h2 className="modal-title">Student profile</h2>
          <p className="section-desc">
            {student.fullName} · {student.universityId}
            {isNew ? " · no profile yet" : ""}
          </p>
          <button type="button" className="modal-close" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>
        <div className="modal-body">
          <label className="field-label">Program</label>
          <select
            className="input"
            value={programId}
            onChange={(e) => setProgramId(e.target.value)}
          >
            <option value="">Choose a program…</option>
            {programs.map((p) => (
              <option key={p.programId} value={p.programId}>
                {p.code} · {p.name}
              </option>
            ))}
          </select>

          <div className="users-field-gap">
            <span className="profile-half">
              <label className="field-label">Level</label>
              <input
                className="input"
                type="number"
                min={1}
                value={level}
                onChange={(e) => setLevel(e.target.value)}
              />
            </span>
            <span className="profile-half right">
              <label className="field-label">Max credit hours</label>
              <input
                className="input"
                type="number"
                min={1}
                value={maxCredits}
                onChange={(e) => setMaxCredits(e.target.value)}
              />
            </span>
          </div>

          <label className="field-label users-field-gap">Advisor</label>
          <select
            className="input"
            value={advisorId}
            onChange={(e) => setAdvisorId(e.target.value)}
          >
            <option value="">No advisor</option>
            {doctors.map((d) => (
              <option key={d.userId} value={d.userId}>
                {d.fullName}
              </option>
            ))}
          </select>

          {error !== "" && <p className="msg-error">{error}</p>}
        </div>
        <div className="modal-foot">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" disabled={!valid || saving}>
            {saving ? "Saving…" : "Save profile"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default StudentProfileModal;

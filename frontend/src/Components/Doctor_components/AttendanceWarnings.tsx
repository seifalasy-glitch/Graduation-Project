import { useEffect, useState } from "react";
import "./CourseTabs.css";
import Switch from "../Shared_components/Switch";
import Icon from "../Shared_components/Icon";
import { GroupType } from "../../backendAcademic";
import {
  AttendanceWarning,
  downloadWarningsPdf,
  getWarningRules,
  getWarnings,
  saveWarningRule,
  WarningRule,
} from "../../backendAttendance";
import { errorText } from "../../backendApi";
import { shortDate } from "../../format";

// Absence warnings (API contract "Attendance warnings"): the doctor turns them
// on for lectures and/or labs and sets the absence limit. Students who reach
// it get an email; the department gets one PDF list per course.
// Every 2 LATE count as 1 absence.

type AttendanceWarningsProps = {
  offeringId: number;
};

const types: GroupType[] = ["LECTURE", "PRACTICAL"];

function AttendanceWarnings({ offeringId }: AttendanceWarningsProps) {
  const [rules, setRules] = useState<WarningRule[]>([]);
  const [limits, setLimits] = useState<Record<string, string>>({});
  const [warnings, setWarnings] = useState<AttendanceWarning[]>([]);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        const list = await getWarningRules(offeringId);
        setRules(list);
        const start: Record<string, string> = {};
        list.forEach((rule) => {
          start[rule.groupType] =
            rule.absenceLimit !== null ? String(rule.absenceLimit) : "3";
        });
        setLimits(start);
        setWarnings(await getWarnings(offeringId));
      } catch (err) {
        setError(errorText(err));
      }
    }
    loadData();
  }, [offeringId]);

  function ruleOf(type: GroupType) {
    return rules.find((r) => r.groupType === type);
  }

  function limitOf(type: GroupType) {
    return limits[type] !== undefined ? limits[type] : "3";
  }

  async function handleSave(type: GroupType, enabled: boolean) {
    setError("");
    setSaved("");
    try {
      const rule = await saveWarningRule(
        offeringId,
        type,
        enabled,
        Number(limitOf(type)),
      );
      setRules([...rules.filter((r) => r.groupType !== type), rule]);
      setWarnings(await getWarnings(offeringId));
      setSaved(type === "LECTURE" ? "Lecture rule saved." : "Lab rule saved.");
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function handlePdf(type: GroupType) {
    setError("");
    try {
      await downloadWarningsPdf(offeringId, type);
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <section className="ctab">
      <div className="ctab-head">
        <h2 className="ctab-title">Absence Warnings</h2>
        <p className="ctab-desc">
          Optional. Students who reach the limit get an email automatically. 2
          lates = 1 absence.
        </p>
      </div>

      {error !== "" && <p className="msg-error">{error}</p>}
      {saved !== "" && <p className="ctab-small ctab-gap">{saved}</p>}

      <div className="warn-rules">
        {types.map((type) => {
          const rule = ruleOf(type);
          const on = rule !== undefined && rule.enabled;
          return (
            <div key={type} className="card warn-rule">
              <p className="warn-rule-title">
                <b>{type === "LECTURE" ? "Lectures" : "Labs"}</b>
                <span className="warn-rule-switch">
                  <Switch on={on} onChange={(v) => handleSave(type, v)} />
                </span>
              </p>
              <label className="field-label ctab-gap">Absence limit</label>
              <input
                className="input warn-limit"
                type="number"
                min={1}
                value={limitOf(type)}
                onChange={(e) =>
                  setLimits({ ...limits, [type]: e.target.value })
                }
              />
              <button
                className="btn-ghost btn-small"
                disabled={!(Number(limitOf(type)) >= 1)}
                onClick={() => handleSave(type, on)}
              >
                Save limit
              </button>
              <button
                className="btn-ghost btn-small warn-pdf"
                onClick={() => handlePdf(type)}
              >
                <Icon name="download" /> PDF list
              </button>
            </div>
          );
        })}
      </div>

      <div className="table-wrap ctab-gap">
        <table className="table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Group</th>
              <th>Absences</th>
              <th>Late</th>
              <th>Absent weeks</th>
              <th>Warned</th>
            </tr>
          </thead>
          <tbody>
            {warnings.map((w) => (
              <tr key={w.warningId}>
                <td>
                  <p className="ctab-strong">{w.student.fullName}</p>
                  <p className="ctab-small">
                    {w.student.universityId} · {w.programName}
                  </p>
                </td>
                <td className="muted">
                  {w.groupType === "LECTURE" ? "Lecture" : "Lab"} {w.groupLabel}
                </td>
                <td>
                  <span className="pill red">
                    {w.absenceCount} / {w.absenceLimit}
                  </span>
                </td>
                <td className="muted">{w.lateCount}</td>
                <td className="muted">{w.absentWeeks.join(", ")}</td>
                <td className="muted">
                  {shortDate(w.issuedAt)}
                  {w.emailedAt !== null ? " · emailed" : " · email pending"}
                </td>
              </tr>
            ))}
            {warnings.length === 0 && (
              <tr>
                <td colSpan={6} className="empty">
                  No student has reached the limit.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default AttendanceWarnings;

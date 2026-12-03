import { useEffect, useState } from "react";
import "./CourseTabs.css";
import { Group } from "../../backendAcademic";
import {
  AttendanceChange,
  AttendanceSession,
  AttendanceStatus,
  CorrectionReason,
  correctRecord,
  getGroupSessions,
  getRecordChanges,
  getRoster,
  markStudent,
  reasonNames,
  RosterEntry,
  statusNames,
} from "../../backendAttendance";
import { errorText } from "../../backendApi";
import { groupText } from "../../courseHelpers";
import { shortDate, timeText } from "../../format";

// The attendance sessions of each group, their roster, and corrections after a
// session is finished (with a reason from the list and the change history).

type CourseAttendanceProps = {
  groups: Group[];
};

const statuses: AttendanceStatus[] = ["PRESENT", "LATE", "ABSENT"];
const reasons: CorrectionReason[] = [
  "QR_FAILED",
  "MANUAL_MARKING_ERROR",
  "STUDENT_ATTENDANCE_VERIFIED_LATER",
  "TECHNICAL_ISSUE",
];

export function statusPill(status: string | null) {
  if (status === "PRESENT") {
    return "pill green";
  }
  if (status === "LATE") {
    return "pill amber";
  }
  if (status === "ABSENT") {
    return "pill red";
  }
  return "pill";
}

function CourseAttendance({ groups }: CourseAttendanceProps) {
  const [groupId, setGroupId] = useState(0);
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [session, setSession] = useState<AttendanceSession | null>(null);
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [fixing, setFixing] = useState<RosterEntry | null>(null);
  const [newStatus, setNewStatus] = useState<AttendanceStatus>("PRESENT");
  const [reason, setReason] = useState<CorrectionReason>("QR_FAILED");
  const [history, setHistory] = useState<AttendanceChange[]>([]);
  const [error, setError] = useState("");

  let shownGroupId = groupId;
  if (shownGroupId === 0 && groups.length > 0) {
    shownGroupId = groups[0].groupId;
  }

  useEffect(() => {
    async function loadSessions() {
      if (shownGroupId === 0) {
        return;
      }
      try {
        const list = await getGroupSessions(shownGroupId);
        list.sort((a, b) => b.startsAt.localeCompare(a.startsAt));
        setSessions(list);
        setSession(null);
      } catch (err) {
        setError(errorText(err));
      }
    }
    loadSessions();
  }, [shownGroupId]);

  async function openSession(item: AttendanceSession) {
    setError("");
    setFixing(null);
    try {
      setRoster(await getRoster(item.sessionId));
      setSession(item);
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function openFix(entry: RosterEntry) {
    setFixing(entry);
    setNewStatus(entry.status === "PRESENT" ? "ABSENT" : "PRESENT");
    setHistory([]);
    if (entry.recordId !== null) {
      try {
        setHistory(await getRecordChanges(entry.recordId));
      } catch (err) {
        setError(errorText(err));
      }
    }
  }

  async function handleFix() {
    if (session === null || fixing === null) {
      return;
    }
    setError("");
    try {
      if (session.state === "FINISHED") {
        await correctRecord(
          session.sessionId,
          fixing.enrollmentId,
          newStatus,
          reason,
        );
      } else {
        // While the session is still open the doctor just marks the student.
        await markStudent(session.sessionId, fixing.enrollmentId, newStatus);
      }
      setRoster(await getRoster(session.sessionId));
      setFixing(null);
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <section className="ctab">
      <div className="ctab-bar">
        <select
          className="input ctab-select"
          value={shownGroupId}
          onChange={(e) => setGroupId(Number(e.target.value))}
        >
          {groups.map((g) => (
            <option key={g.groupId} value={g.groupId}>
              {groupText(g)}
            </option>
          ))}
        </select>
      </div>

      {error !== "" && <p className="msg-error">{error}</p>}

      {session === null && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Method</th>
                <th>Present</th>
                <th>Late</th>
                <th>Absent</th>
                <th>Unmarked</th>
                <th>State</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {sessions.map((item) => (
                <tr key={item.sessionId}>
                  <td>
                    <b>{shortDate(item.startsAt)}</b>{" "}
                    <span className="ctab-small">{timeText(item.startsAt)}</span>
                  </td>
                  <td className="muted">{item.method.replace(/_/g, " ")}</td>
                  <td>{item.presentCount}</td>
                  <td>{item.lateCount}</td>
                  <td>{item.absentCount}</td>
                  <td className="muted">{item.unmarkedCount}</td>
                  <td>
                    <span
                      className={
                        item.state === "FINISHED" ? "pill" : "pill purple"
                      }
                    >
                      {item.state === "FINISHED" ? "Finished" : "Open"}
                    </span>
                  </td>
                  <td>
                    <button
                      className="btn-ghost btn-small"
                      onClick={() => openSession(item)}
                    >
                      Roster
                    </button>
                  </td>
                </tr>
              ))}
              {sessions.length === 0 && (
                <tr>
                  <td colSpan={8} className="empty">
                    No attendance sessions for this group yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {session !== null && (
        <div>
          <button className="dmanage-back" onClick={() => setSession(null)}>
            ← All sessions
          </button>
          <p className="ctab-desc">
            Session of {shortDate(session.startsAt)} ·{" "}
            {session.state === "FINISHED"
              ? "finished: changes need a reason and are kept in the history"
              : "still open"}
          </p>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>ID</th>
                  <th>Status</th>
                  <th>How</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {roster.map((entry) => (
                  <tr key={entry.enrollmentId}>
                    <td className="ctab-strong">{entry.student.fullName}</td>
                    <td className="muted">{entry.student.universityId}</td>
                    <td>
                      <span className={statusPill(entry.status)}>
                        {entry.status !== null
                          ? statusNames[entry.status]
                          : "Unmarked"}
                      </span>
                      {entry.corrected && (
                        <span className="ctab-small"> · corrected</span>
                      )}
                    </td>
                    <td className="muted">
                      {entry.method !== null
                        ? entry.method.replace(/_/g, " ")
                        : ""}
                    </td>
                    <td>
                      <button
                        className="btn-ghost btn-small"
                        onClick={() => openFix(entry)}
                      >
                        {session.state === "FINISHED" ? "Correct" : "Mark"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {fixing !== null && session !== null && (
        <div>
          <div className="overlay" onClick={() => setFixing(null)} />
          <div className="modal">
            <div className="modal-head">
              <h2 className="modal-title">{fixing.student.fullName}</h2>
              <p className="section-desc">
                Now:{" "}
                {fixing.status !== null
                  ? statusNames[fixing.status]
                  : "Unmarked"}
              </p>
            </div>
            <div className="modal-body">
              <label className="field-label">New status</label>
              <select
                className="input"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as AttendanceStatus)}
              >
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {statusNames[s]}
                  </option>
                ))}
              </select>
              {session.state === "FINISHED" && (
                <div>
                  <label className="field-label ctab-gap">Reason</label>
                  <select
                    className="input"
                    value={reason}
                    onChange={(e) =>
                      setReason(e.target.value as CorrectionReason)
                    }
                  >
                    {reasons.map((r) => (
                      <option key={r} value={r}>
                        {reasonNames[r]}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {history.length > 0 && (
                <div className="ctab-gap">
                  <p className="field-label">History</p>
                  {history.map((change) => (
                    <p key={change.changeId} className="ctab-small">
                      {shortDate(change.changedAt)} · {change.doctor.fullName}:{" "}
                      {change.oldStatus !== null
                        ? statusNames[change.oldStatus]
                        : "Unmarked"}{" "}
                      → {statusNames[change.newStatus]} (
                      {reasonNames[change.reason]})
                    </p>
                  ))}
                </div>
              )}
            </div>
            <div className="modal-foot">
              <button className="btn-ghost" onClick={() => setFixing(null)}>
                Cancel
              </button>
              <button className="btn-primary" onClick={handleFix}>
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default CourseAttendance;

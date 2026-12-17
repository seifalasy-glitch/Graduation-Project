import {
  groupError,
  addedToday,
  conflictSummary,
  loadMembers,
  activeLink,
} from "../../groupRules";
import { groupCode, groupName, overlaps, scheduled } from "../../courseHelpers";
import GroupEditor, { weekDays } from "../Shared_components/GroupEditor";
import { useEffect, useState } from "react";
import {
  addGroup,
  addTeachingAssignment,
  endTeachingAssignment,
  getTeachingAssignments,
  Group,
  GroupType,
  Membership,
  TeachingAssignment,
} from "../../backendAcademic";
import { ApiUser, errorText } from "../../backendApi";
import { groupText } from "../../courseHelpers";

// Lecture and lab groups of one offering, and the doctor(s) of each group.
// The admin creates the first group and links its doctor; after that the
// course's doctor can manage the other groups from the doctor pages.

type OfferingGroupsProps = {
  offeringId: number;
  groups: Group[];
  doctors: ApiUser[];
  onChanged: () => void;
};

function OfferingGroups({
  offeringId,
  groups,
  doctors,
  onChanged,
}: OfferingGroupsProps) {
  const [teaching, setTeaching] = useState<
    Record<number, TeachingAssignment[]>
  >({});
  const [doctorFor, setDoctorFor] = useState<Record<number, string>>({});
  const [editing, setEditing] = useState<Group | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState("");

  const [groupType, setGroupType] = useState<GroupType>("LECTURE");
  const [label, setLabel] = useState("");
  const [day, setDay] = useState("SUNDAY");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("12:00");

  const draft = {
    groupType,
    label: groupCode(groupType, label),
    dayOfWeek: day,
    startTime,
    endTime,
  };
  const parallel = groups.filter((g) => overlaps(g, draft)).map(groupName);
  const [members, setMembers] = useState<Membership[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setLoadError("");
      try {
        const all = await loadMembers(groups);
        const assignments: Record<number, TeachingAssignment[]> = {};
        for (const g of groups) {
          assignments[g.groupId] = await getTeachingAssignments(g.groupId);
        }
        if (!cancelled) setTeaching(assignments);

        if (!cancelled) setMembers(all);
      } catch (err) {
        if (!cancelled) setLoadError(errorText(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [groups, retry]);
  if (loading) return <p className="empty">Loading groups...</p>;
  if (loadError)
    return (
      <p className="msg-error">
        {loadError}{" "}
        <button className="btn-ghost" onClick={() => setRetry(retry + 1)}>
          Retry
        </button>
      </p>
    );
  const warnings = conflictSummary(groups, members);
  async function handleAddGroup(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const issue = groupError(draft, groups);
    if (issue) {
      setError(issue);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await addGroup(offeringId, {
        groupType: groupType,
        label: draft.label,
        dayOfWeek: day,
        startTime: startTime,
        endTime: endTime,
      });
      setLabel("");
      onChanged();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function conflictFor(group: Group, id: number) {
    return groups.find(
      (g) =>
        g.groupId !== group.groupId &&
        overlaps(group, g) &&
        teaching[g.groupId]?.some(
          (a) => activeLink(a) && a.doctor.userId === id,
        ),
    );
  }
  async function handleAssign(groupId: number) {
    const doctorId = doctorFor[groupId];
    const target = groups.find((g) => g.groupId === groupId);
    if (!target || busy) return;
    const clash = conflictFor(target, Number(doctorId));
    if (clash) {
      setError("Doctor already teaches " + groupName(clash) + " at this time.");
      return;
    }
    if (doctorId === undefined || doctorId === "") {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const saved = await addTeachingAssignment(groupId, Number(doctorId));
      const list = teaching[groupId] !== undefined ? teaching[groupId] : [];
      setTeaching({ ...teaching, [groupId]: [...list, saved] });
      setDoctorFor({ ...doctorFor, [groupId]: "" });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleEnd(groupId: number, assignment: TeachingAssignment) {
    if (
      addedToday(assignment) ||
      !window.confirm(
        "End the assignment for " + assignment.doctor.fullName + " today?",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const saved = await endTeachingAssignment(assignment.assignmentId);
      const list = teaching[groupId] !== undefined ? teaching[groupId] : [];
      setTeaching({
        ...teaching,
        [groupId]: list.map((a) =>
          a.assignmentId === saved.assignmentId ? saved : a,
        ),
      });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="enroll-block">
      {editing && (
        <GroupEditor
          groups={groups}
          group={editing}
          teaching={teaching}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            onChanged();
          }}
        />
      )}
      {warnings && (
        <p role="alert" className="msg-error">
          {warnings}
        </p>
      )}
      {error && (
        <p role="alert" className="msg-error">
          {error}
        </p>
      )}

      <p className="muted group-note">
        Set a time before linking a doctor. A new link can be ended from
        tomorrow. Groups can be edited but deletion is unavailable.
      </p>
      <div className="table-wrap">
        <table className="table responsive-table">
          <thead>
            <tr>
              <th>Group</th>
              <th>Students</th>
              <th>Doctors</th>
              <th>Link a doctor</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => {
              const list =
                teaching[group.groupId] !== undefined
                  ? teaching[group.groupId]
                  : [];
              const current = list.filter(activeLink);
              return (
                <tr key={group.groupId}>
                  <td>
                    <b>{groupText(group)}</b>
                    <button
                      className="btn-ghost btn-small"
                      disabled={busy}
                      onClick={() => setEditing(group)}
                    >
                      Edit group
                    </button>
                  </td>
                  <td data-label="Students" className="muted">
                    {group.memberCount}
                  </td>
                  <td data-label="Doctors">
                    {current.map((a) => (
                      <span key={a.assignmentId} className="chip">
                        {a.doctor.fullName}
                        {addedToday(a) && " (unlink tomorrow)"}
                        {conflictFor(group, a.doctor.userId) &&
                          " (schedule conflict)"}
                        <button
                          className="chip-x"
                          disabled={busy || addedToday(a)}
                          title={
                            addedToday(a)
                              ? "Can unlink from tomorrow"
                              : "End this assignment today"
                          }
                          onClick={() => handleEnd(group.groupId, a)}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    {current.length === 0 && (
                      <span className="pill amber">No doctor</span>
                    )}
                  </td>
                  <td data-label="Link a doctor">
                    <select
                      className="input enroll-inline"
                      value={
                        doctorFor[group.groupId] !== undefined
                          ? doctorFor[group.groupId]
                          : ""
                      }
                      onChange={(e) =>
                        setDoctorFor({
                          ...doctorFor,
                          [group.groupId]: e.target.value,
                        })
                      }
                    >
                      <option value="">Choose a doctor…</option>
                      {doctors
                        .filter(
                          (d) =>
                            !current.some((a) => a.doctor.userId === d.userId),
                        )
                        .map((d) => (
                          <option key={d.userId} value={d.userId}>
                            {d.fullName}
                          </option>
                        ))}
                    </select>
                    <button
                      className="btn-ghost btn-small"
                      disabled={
                        busy || !doctorFor[group.groupId] || !scheduled(group)
                      }
                      onClick={() => handleAssign(group.groupId)}
                    >
                      Link
                    </button>
                  </td>
                </tr>
              );
            })}
            {groups.length === 0 && (
              <tr>
                <td colSpan={4} className="empty">
                  No groups yet. Add the first lecture group below and link its
                  doctor.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <form className="card enroll-group-form" onSubmit={handleAddGroup}>
        <p className="enroll-summary-title">Add a group</p>
        <select
          className="input enroll-inline"
          value={groupType}
          onChange={(e) => setGroupType(e.target.value as GroupType)}
        >
          <option value="LECTURE">Lecture</option>
          <option value="PRACTICAL">Lab</option>
        </select>
        <input
          className="input enroll-inline small"
          value={label}
          required
          aria-label="Group code"
          placeholder="Label: A, L1"
          onChange={(e) => setLabel(e.target.value)}
        />
        <select
          className="input enroll-inline"
          value={day}
          onChange={(e) => setDay(e.target.value)}
        >
          {weekDays.map((d) => (
            <option key={d} value={d}>
              {d.charAt(0) + d.slice(1).toLowerCase()}
            </option>
          ))}
        </select>
        <input
          className="input enroll-inline small"
          type="time"
          required
          value={startTime}
          onChange={(e) => setStartTime(e.target.value)}
        />
        <input
          className="input enroll-inline small"
          type="time"
          required
          value={endTime}
          onChange={(e) => setEndTime(e.target.value)}
        />
        <button
          className="btn-primary btn-small"
          disabled={busy || !label.trim()}
        >
          + Add group
        </button>
      </form>
      {parallel.length > 0 && (
        <p className="muted group-note">
          Overlaps {parallel.join(", ")}. Use separate students and doctors or
          choose another time.
        </p>
      )}
    </div>
  );
}

export default OfferingGroups;

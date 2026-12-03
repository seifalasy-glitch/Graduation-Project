import { useEffect, useState } from "react";
import {
  addGroup,
  addTeachingAssignment,
  endTeachingAssignment,
  getTeachingAssignments,
  Group,
  GroupType,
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

export const weekDays = [
  "SATURDAY",
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
];

function OfferingGroups({
  offeringId,
  groups,
  doctors,
  onChanged,
}: OfferingGroupsProps) {
  const [teaching, setTeaching] = useState<Record<number, TeachingAssignment[]>>(
    {},
  );
  const [doctorFor, setDoctorFor] = useState<Record<number, string>>({});
  const [error, setError] = useState("");

  const [groupType, setGroupType] = useState<GroupType>("LECTURE");
  const [label, setLabel] = useState("");
  const [day, setDay] = useState("SUNDAY");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("12:00");

  useEffect(() => {
    async function loadTeaching() {
      const all: Record<number, TeachingAssignment[]> = {};
      try {
        for (const group of groups) {
          all[group.groupId] = await getTeachingAssignments(group.groupId);
        }
        setTeaching(all);
      } catch (err) {
        setError(errorText(err));
      }
    }
    loadTeaching();
  }, [groups]);

  async function handleAddGroup(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    try {
      await addGroup(offeringId, {
        groupType: groupType,
        label: label.trim(),
        dayOfWeek: day,
        startTime: startTime,
        endTime: endTime,
      });
      setLabel("");
      onChanged();
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function handleAssign(groupId: number) {
    const doctorId = doctorFor[groupId];
    if (doctorId === undefined || doctorId === "") {
      return;
    }
    setError("");
    try {
      const saved = await addTeachingAssignment(groupId, Number(doctorId));
      const list = teaching[groupId] !== undefined ? teaching[groupId] : [];
      setTeaching({ ...teaching, [groupId]: [...list, saved] });
      setDoctorFor({ ...doctorFor, [groupId]: "" });
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function handleEnd(groupId: number, assignment: TeachingAssignment) {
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
    }
  }

  return (
    <div className="enroll-block">
      {error !== "" && <p className="msg-error">{error}</p>}

      <div className="table-wrap">
        <table className="table">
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
              const current = list.filter((a) => a.endsAt === null);
              return (
                <tr key={group.groupId}>
                  <td>
                    <b>{groupText(group)}</b>
                  </td>
                  <td className="muted">{group.memberCount}</td>
                  <td>
                    {current.map((a) => (
                      <span key={a.assignmentId} className="chip">
                        {a.doctor.fullName}
                        <button
                          className="chip-x"
                          title="End this doctor's assignment today"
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
                  <td>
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
                      {doctors.map((d) => (
                        <option key={d.userId} value={d.userId}>
                          {d.fullName}
                        </option>
                      ))}
                    </select>
                    <button
                      className="btn-ghost btn-small"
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
          value={startTime}
          onChange={(e) => setStartTime(e.target.value)}
        />
        <input
          className="input enroll-inline small"
          type="time"
          value={endTime}
          onChange={(e) => setEndTime(e.target.value)}
        />
        <button className="btn-primary btn-small" disabled={label.trim() === ""}>
          + Add group
        </button>
      </form>
    </div>
  );
}

export default OfferingGroups;

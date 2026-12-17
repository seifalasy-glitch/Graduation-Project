import { groupName, groupCode, overlaps } from "../../courseHelpers";
import {
  groupError,
  sharesStudents,
  loadMembers,
  activeLink,
} from "../../groupRules";
import { useState } from "react";
import {
  Group,
  GroupType,
  updateGroup,
  TeachingAssignment,
} from "../../backendAcademic";
import { errorText } from "../../backendApi";

type Props = {
  group: Group;
  groups: Group[];
  assigned?: Group[];
  teaching?: Record<number, TeachingAssignment[]>;
  onClose: () => void;
  onSaved: () => void;
};

export const weekDays = [
  "SATURDAY",
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
];

function GroupEditor({
  group,
  groups,
  assigned,
  teaching,
  onClose,
  onSaved,
}: Props) {
  const [type, setType] = useState<GroupType>(group.groupType);
  const [label, setLabel] = useState(groupCode(group.groupType, group.label));
  const [day, setDay] = useState(group.dayOfWeek || "");
  const [start, setStart] = useState(group.startTime?.slice(0, 5) || "");
  const [end, setEnd] = useState(group.endTime?.slice(0, 5) || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const draft = {
      groupType: type,
      label: groupCode(type, label),
      dayOfWeek: day,
      startTime: start,
      endTime: end,
    };
    const others = groups.filter((g) => g.groupId !== group.groupId);
    const issue = groupError(draft, others);
    if (issue) {
      setError(issue);
      return;
    }
    setSaving(true);
    try {
      const changed =
        type !== group.groupType ||
        day !== group.dayOfWeek ||
        start !== group.startTime?.slice(0, 5) ||
        end !== group.endTime?.slice(0, 5);
      if (changed) {
        const candidates = others.filter(
          (g) =>
            overlaps(draft, g) ||
            (type !== group.groupType && type === g.groupType),
        );
        if (candidates.length) {
          const members = await loadMembers([group, ...candidates]);
          for (const other of candidates) {
            if (
              assigned &&
              overlaps(draft, other) &&
              assigned.some((g) => g.groupId === group.groupId) &&
              assigned.some((g) => g.groupId === other.groupId)
            ) {
              throw new Error(
                "You already teach " + groupName(other) + " at this time.",
              );
            }
            if (sharesStudents(group, other, members)) {
              throw new Error(
                "Students are also in " +
                  groupName(other) +
                  ". Choose another time or avoid duplicate groups of the same type.",
              );
            }
            if (
              teaching &&
              overlaps(draft, other) &&
              teaching[group.groupId].some(
                (a) =>
                  activeLink(a) &&
                  teaching[other.groupId].some(
                    (b) => activeLink(b) && a.doctor.userId === b.doctor.userId,
                  ),
              )
            ) {
              throw new Error(
                "A doctor also teaches " + groupName(other) + " at this time.",
              );
            }
          }
        }
      }
      await updateGroup(group.groupId, draft);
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
        aria-labelledby="group-title"
        onSubmit={save}
      >
        <h2 id="group-title">Edit group</h2>
        <label>
          Group code (e.g. L2)
          <input
            autoFocus
            className="input"
            required
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </label>
        <label>
          Type
          <select
            className="input"
            value={type}
            onChange={(e) => setType(e.target.value as GroupType)}
          >
            <option value="LECTURE">Lecture</option>
            <option value="PRACTICAL">Lab</option>
          </select>
        </label>
        <label>
          Day
          <select
            className="input"
            required
            value={day}
            onChange={(e) => setDay(e.target.value)}
          >
            <option value="">Choose day</option>
            {weekDays.map((d) => (
              <option key={d} value={d}>
                {d.charAt(0) + d.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
        </label>
        <label>
          Start time
          <input
            className="input"
            type="time"
            required
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label>
          End time
          <input
            className="input"
            type="time"
            required
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
        </label>
        {error && (
          <p className="msg-error" role="alert">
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
          <button className="btn-primary" disabled={saving || !label.trim()}>
            {saving ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default GroupEditor;

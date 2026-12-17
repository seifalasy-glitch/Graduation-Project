import {
  groupError,
  addedToday,
  conflictSummary,
  loadMembers,
} from "../../groupRules";
import { matchesStudent } from "../../format";
import GroupEditor, { weekDays } from "../Shared_components/GroupEditor";
import { useEffect, useState } from "react";
import "./CourseTabs.css";
import Icon from "../Shared_components/Icon";
import { RosterRow } from "./CourseManage";
import {
  addGroup,
  addMember,
  endMembership,
  Group,
  GroupType,
  Membership,
} from "../../backendAcademic";
import { errorText } from "../../backendApi";
import {
  groupName,
  groupCode,
  scheduleText,
  overlaps,
  scheduled,
} from "../../courseHelpers";

// Real backend: /offerings/{id}/groups, /groups/{id}/members,
// /group-memberships/{id}. Group types are Lecture and Lab only.
// Removing a student ends the membership today (it is kept in the history).

type StudentGroupsProps = {
  assigned: Group[];
  offeringId: number;
  rows: RosterRow[];
  groups: Group[];
  onChanged: () => void;
};

function getInitials(name: string) {
  let text = "";
  name.split(" ").forEach((part) => {
    if (text.length < 2 && part !== "") {
      text = text + part[0];
    }
  });
  return text;
}

function StudentGroups({
  assigned,
  offeringId,
  rows,
  groups,
  onChanged,
}: StudentGroupsProps) {
  const [selectedId, setSelectedId] = useState(0);
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<Membership[]>([]);
  const [creating, setCreating] = useState(false);
  const [groupType, setGroupType] = useState<GroupType>("PRACTICAL");
  const [label, setLabel] = useState("");
  const [day, setDay] = useState("SUNDAY");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("12:00");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Group | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const draft = {
    groupType,
    label: groupCode(groupType, label),
    dayOfWeek: day,
    startTime,
    endTime,
  };
  const parallel = groups.filter((g) => overlaps(g, draft)).map(groupName);
  const [error, setError] = useState("");

  // The current members of every group of the course.
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setLoadError("");
      try {
        const all = await loadMembers(groups);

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
  let found = groups.find((g) => g.groupId === selectedId);
  if (found === undefined && groups.length > 0) {
    found = groups[0];
  }
  const selected = found;

  function membersOf(groupId: number) {
    return members.filter((m) => m.groupId === groupId);
  }

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const issue = groupError(draft, groups);
    if (issue) {
      setError(issue);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const saved = await addGroup(offeringId, {
        groupType: groupType,
        label: draft.label,
        dayOfWeek: day,
        startTime: startTime,
        endTime: endTime,
      });
      setSelectedId(saved.groupId);
      setLabel("");
      setCreating(false);
      onChanged();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function membershipFor(row: RosterRow, group: Group) {
    return membersOf(group.groupId).find(
      (m) => m.enrollmentId === row.enrollment.enrollmentId,
    );
  }
  function assignment(row: RosterRow, target: Group) {
    const current = membershipFor(row, target);
    const other = groups.find(
      (g) =>
        g.groupId !== target.groupId &&
        g.groupType === target.groupType &&
        membershipFor(row, g),
    );
    const previous = other && membershipFor(row, other);
    const conflict = groups.find(
      (g) =>
        g.groupType !== target.groupType &&
        overlaps(g, target) &&
        membershipFor(row, g),
    );
    let reason = "";
    if (
      (current && addedToday(current)) ||
      (!current && previous && addedToday(previous))
    )
      reason = "Added today. Can change from tomorrow.";
    else if (!current && !scheduled(target))
      reason = "Set a time before assigning students.";
    else if (!current && conflict)
      reason = "Conflicts with " + groupName(conflict);
    return { current, other, previous, reason };
  }
  async function toggle(row: RosterRow, target: Group) {
    const { current, other, previous, reason } = assignment(row, target);
    if (busy || reason) return;
    const name = row.enrollment.student.fullName;
    if (
      current &&
      !window.confirm("Remove " + name + " from " + groupName(target) + "?")
    )
      return;
    if (
      !current &&
      other &&
      !window.confirm(
        "Move " +
          name +
          " from " +
          groupName(other) +
          " to " +
          groupName(target) +
          "? The old membership ends first. The new one cannot be undone today.",
      )
    )
      return;
    setBusy(true);
    setError("");
    let removed = false;
    try {
      if (current) {
        await endMembership(current.membershipId);
      } else {
        if (previous) {
          await endMembership(previous.membershipId);
          removed = true;
        }
        await addMember(target.groupId, row.enrollment.enrollmentId);
      }
    } catch (err) {
      setError(
        (removed
          ? "The previous membership ended. Check " +
            name +
            " in the reloaded list before retrying. "
          : "") + errorText(err),
      );
    } finally {
      setRetry((n) => n + 1);
      setBusy(false);
    }
  }
  const noLecture = rows.filter(
    (row) =>
      !groups.some(
        (g) =>
          g.groupType === "LECTURE" &&
          membersOf(g.groupId).some(
            (m) => m.enrollmentId === row.enrollment.enrollmentId,
          ),
      ),
  ).length;

  const list = rows.filter((row) =>
    matchesStudent(row.enrollment.student, search),
  );
  return (
    <section className="ctab">
      <div className="ctab-head">
        <h2 className="ctab-title">Student Groups</h2>
        <p className="ctab-desc">
          An admin links you to the groups you teach. You can edit groups here.
          New memberships can be changed from tomorrow.{" "}
          {!error && noLecture > 0 && (
            <span className="ctab-warn">
              {noLecture} students have no lecture group.
            </span>
          )}
        </p>
        <button
          className="btn-ghost ctab-head-btn"
          onClick={() => setCreating(true)}
        >
          + Create Group
        </button>
      </div>

      {editing && (
        <GroupEditor
          assigned={assigned}
          groups={groups}
          group={editing}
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

      <div className="groups-layout">
        <div className="groups-list">
          {groups.map((group) => (
            <button
              key={group.groupId}
              className={
                selected !== undefined && selected.groupId === group.groupId
                  ? "groups-item active"
                  : "groups-item"
              }
              onClick={() => setSelectedId(group.groupId)}
            >
              <span className="groups-item-top">
                <b>{groupName(group)}</b>
                <span className="groups-count">
                  {membersOf(group.groupId).length}
                </span>
              </span>
              <span className="groups-item-bottom">
                <span className="ctab-small">
                  {scheduleText(group)}
                  <br />
                  {assigned.some((g) => g.groupId === group.groupId)
                    ? "You teach this group"
                    : "Not assigned to you"}
                </span>
                <span className="groups-faces">
                  {membersOf(group.groupId)
                    .slice(0, 4)
                    .map((m) => (
                      <span key={m.membershipId} className="groups-face">
                        {getInitials(m.student.fullName)}
                      </span>
                    ))}
                </span>
              </span>
            </button>
          ))}
          {creating && (
            <form className="groups-create" onSubmit={handleCreate}>
              <select
                className="input"
                value={groupType}
                onChange={(e) => setGroupType(e.target.value as GroupType)}
              >
                <option value="LECTURE">Lecture</option>
                <option value="PRACTICAL">Lab</option>
              </select>
              <input
                className="input groups-create-gap"
                value={label}
                required
                aria-label="Group code"
                placeholder="Code only, e.g. L2"
                onChange={(e) => setLabel(e.target.value)}
              />
              <select
                className="input groups-create-gap"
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
                className="input groups-create-gap"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
              <input
                className="input groups-create-gap"
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
              {parallel.length > 0 && (
                <p className="muted group-note">
                  Overlaps {parallel.join(", ")}. Use separate students and
                  doctors or choose another time.
                </p>
              )}
              <div className="groups-create-actions">
                <button
                  type="button"
                  className="btn-ghost btn-small"
                  onClick={() => setCreating(false)}
                >
                  Cancel
                </button>
                <button
                  className="btn-primary btn-small"
                  disabled={busy || !label.trim()}
                >
                  Create
                </button>
              </div>
            </form>
          )}
        </div>

        {selected !== undefined && (
          <div className="card groups-assign">
            <button
              className="btn-ghost btn-small"
              disabled={busy}
              onClick={() => setEditing(selected)}
            >
              Edit group
            </button>
            <div className="groups-assign-head">
              <p>
                <b>Assign to {groupName(selected)}</b>
                <span className="ctab-small groups-selected">
                  {membersOf(selected.groupId).length} selected
                </span>
              </p>
              <label className="ctab-search groups-search">
                <Icon name="search" />
                <input
                  className="ctab-search-input"
                  value={search}
                  placeholder="Search roster"
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
            </div>
            {!list.length && <p className="empty">No matching students</p>}
            <ul className="groups-roster">
              {list.map((row) => {
                const { current, other, reason } = assignment(row, selected);
                const on = !!current;
                return (
                  <li key={row.enrollment.enrollmentId}>
                    <label className={on ? "groups-row on" : "groups-row"}>
                      <input
                        className="checkbox"
                        type="checkbox"
                        checked={on}
                        disabled={busy || !!reason}
                        onChange={() => toggle(row, selected)}
                      />
                      <span className="groups-face big">
                        {getInitials(row.enrollment.student.fullName)}
                      </span>
                      <span className="groups-row-text">
                        <b>{row.enrollment.student.fullName}</b>
                        <span className="ctab-small">
                          {row.enrollment.student.universityId}
                        </span>
                      </span>
                      {reason && <span className="group-reason">{reason}</span>}
                      {other && (
                        <span className="groups-other">
                          In {groupName(other)}
                        </span>
                      )}
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {groups.length === 0 && (
          <p className="empty">
            No groups yet. The admin creates the first group, then you can add
            more here.
          </p>
        )}
      </div>
    </section>
  );
}

export default StudentGroups;

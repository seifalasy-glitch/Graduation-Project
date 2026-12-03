import { useEffect, useState } from "react";
import "./CourseTabs.css";
import Icon from "../Shared_components/Icon";
import { RosterRow } from "./CourseManage";
import { weekDays } from "../Admin_components/OfferingGroups";
import {
  addGroup,
  addMember,
  endMembership,
  getMembers,
  Group,
  GroupType,
  Membership,
} from "../../backendAcademic";
import { errorText } from "../../backendApi";
import { groupText, groupTypeName } from "../../courseHelpers";

// Real backend: /offerings/{id}/groups, /groups/{id}/members,
// /group-memberships/{id}. Group types are Lecture and Lab only.
// Removing a student ends the membership today (it is kept in the history).

type StudentGroupsProps = {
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
  offeringId,
  rows,
  groups,
  onChanged,
}: StudentGroupsProps) {
  const [selectedId, setSelectedId] = useState(0);
  const [members, setMembers] = useState<Membership[]>([]);
  const [creating, setCreating] = useState(false);
  const [groupType, setGroupType] = useState<GroupType>("PRACTICAL");
  const [label, setLabel] = useState("");
  const [day, setDay] = useState("SUNDAY");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("12:00");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  // The current members of every group of the course.
  useEffect(() => {
    async function loadMembers() {
      try {
        let all: Membership[] = [];
        for (const group of groups) {
          all = [...all, ...(await getMembers(group.groupId))];
        }
        setMembers(all);
      } catch (err) {
        setError(errorText(err));
      }
    }
    loadMembers();
  }, [groups]);

  let found = groups.find((g) => g.groupId === selectedId);
  if (found === undefined && groups.length > 0) {
    found = groups[0];
  }
  const selected = found;

  function membersOf(groupId: number) {
    return members.filter((m) => m.groupId === groupId && m.endsAt === null);
  }

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    try {
      const saved = await addGroup(offeringId, {
        groupType: groupType,
        label: label.trim(),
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
    }
  }

  async function toggle(row: RosterRow) {
    if (selected === undefined) {
      return;
    }
    setError("");
    const existing = membersOf(selected.groupId).find(
      (m) => m.enrollmentId === row.enrollment.enrollmentId,
    );
    try {
      if (existing !== undefined) {
        const ended = await endMembership(existing.membershipId);
        setMembers(
          members.map((m) =>
            m.membershipId === ended.membershipId ? ended : m,
          ),
        );
      } else {
        // A student is in one group of each type: moving them ends the old one.
        let list = members;
        const old = members.find(
          (m) =>
            m.endsAt === null &&
            m.enrollmentId === row.enrollment.enrollmentId &&
            groups.some(
              (g) =>
                g.groupId === m.groupId &&
                g.groupType === selected.groupType &&
                g.groupId !== selected.groupId,
            ),
        );
        if (old !== undefined) {
          const ended = await endMembership(old.membershipId);
          list = list.map((m) =>
            m.membershipId === ended.membershipId ? ended : m,
          );
        }
        const saved = await addMember(
          selected.groupId,
          row.enrollment.enrollmentId,
        );
        setMembers([...list, saved]);
      }
    } catch (err) {
      setError(errorText(err));
    }
  }

  // A student can be in one group of each type, show where else they are.
  function otherGroup(row: RosterRow) {
    if (selected === undefined) {
      return "";
    }
    const other = groups.find(
      (g) =>
        g.groupType === selected.groupType &&
        g.groupId !== selected.groupId &&
        membersOf(g.groupId).some(
          (m) => m.enrollmentId === row.enrollment.enrollmentId,
        ),
    );
    return other !== undefined ? other.label : "";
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

  const text = search.toLowerCase();
  const list = rows.filter((row) =>
    (row.enrollment.student.fullName + " " + row.enrollment.student.universityId)
      .toLowerCase()
      .includes(text),
  );

  return (
    <section className="ctab">
      <div className="ctab-head">
        <h2 className="ctab-title">Student Groups</h2>
        <p className="ctab-desc">
          Split the roster into lecture and lab groups.{" "}
          {noLecture > 0 && (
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

      {error !== "" && <p className="msg-error">{error}</p>}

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
                <b>
                  {groupTypeName(group.groupType)} {group.label}
                </b>
                <span className="groups-count">
                  {membersOf(group.groupId).length}
                </span>
              </span>
              <span className="groups-item-bottom">
                <span className="ctab-small">
                  {groupText(group).split(" · ")[1]}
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
                placeholder="Label, e.g. B or L2"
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
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
              <input
                className="input groups-create-gap"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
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
                  disabled={label.trim() === ""}
                >
                  Create
                </button>
              </div>
            </form>
          )}
        </div>

        {selected !== undefined && (
          <div className="card groups-assign">
            <div className="groups-assign-head">
              <p>
                <b>
                  Assign to {groupTypeName(selected.groupType)} {selected.label}
                </b>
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
            <ul className="groups-roster">
              {list.map((row) => {
                const on = membersOf(selected.groupId).some(
                  (m) => m.enrollmentId === row.enrollment.enrollmentId,
                );
                const other = otherGroup(row);
                return (
                  <li key={row.enrollment.enrollmentId}>
                    <label className={on ? "groups-row on" : "groups-row"}>
                      <input
                        className="checkbox"
                        type="checkbox"
                        checked={on}
                        onChange={() => toggle(row)}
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
                      {other !== "" && (
                        <span className="groups-other">
                          {on ? "Also in " + other : "In " + other}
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

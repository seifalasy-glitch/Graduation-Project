import {
  getMembers,
  Group,
  Membership,
  TeachingAssignment,
  ScheduleSlot,
} from "./backendAcademic";
import { groupName, overlaps, scheduled } from "./courseHelpers";
import { localDate } from "./format";

export function activeLink(link: Membership | TeachingAssignment) {
  const today = localDate();
  return (
    link.startsAt.slice(0, 10) <= today &&
    (!link.endsAt || link.endsAt.slice(0, 10) > today)
  );
}

export function addedToday(link: Membership | TeachingAssignment) {
  return link.startsAt.slice(0, 10) >= localDate();
}

export function groupError(draft: ScheduleSlot, others: Group[]) {
  if (!draft.label.trim()) return "Enter a group code.";
  if (!scheduled(draft))
    return "Choose a day and an end time after the start time.";
  if (
    others.some(
      (g) => groupName(g).toLowerCase() === groupName(draft).toLowerCase(),
    )
  )
    return "This group code is already in use for this type.";
  return "";
}

export function sharesStudents(a: Group, b: Group, members: Membership[]) {
  const first = members.filter((m) => m.groupId === a.groupId && activeLink(m));
  return members.some(
    (m) =>
      m.groupId === b.groupId &&
      activeLink(m) &&
      first.some((other) => other.enrollmentId === m.enrollmentId),
  );
}

export function conflictSummary(groups: Group[], members: Membership[]) {
  const warnings: string[] = [];
  groups.forEach((a, i) => {
    for (const b of groups.slice(i + 1)) {
      if (overlaps(a, b) && sharesStudents(a, b, members)) {
        warnings.push(
          groupName(a) +
            " and " +
            groupName(b) +
            " have students in common at the same time. Edit the schedule or move the affected students.",
        );
      }
    }
  });
  return warnings.join(" ");
}

export async function loadMembers(groups: Group[]) {
  const results = await Promise.all(
    groups.map((group) => getMembers(group.groupId)),
  );
  return results.flat().filter(activeLink);
}

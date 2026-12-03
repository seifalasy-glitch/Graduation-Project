import Icon from "../Shared_components/Icon";
import { slotText } from "./StudentEnroll";
import { AvailableOffering } from "../../backendAcademic";
import { hourNumber } from "../../courseHelpers";

// One course of the registration catalog. Choosing it only adds it to the
// student's list; nothing is enrolled until the advisor and the admin accept.

type CourseDetailsProps = {
  item: AvailableOffering;
  held: AvailableOffering[];
  chosen: boolean;
  editable: boolean;
  onClose: () => void;
  onToggle: () => void;
  onSchedule: () => void;
};

// Another chosen course that meets at the same time (the backend checks this
// too and answers SCHEDULE_CLASH).
function clashWith(item: AvailableOffering, held: AvailableOffering[]) {
  return held.find(
    (other) =>
      other.offeringId !== item.offeringId &&
      other.schedule.some((a) =>
        item.schedule.some(
          (b) =>
            a.dayOfWeek === b.dayOfWeek &&
            hourNumber(a.startTime) < hourNumber(b.endTime) &&
            hourNumber(b.startTime) < hourNumber(a.endTime),
        ),
      ),
  );
}

function CourseDetails({
  item,
  held,
  chosen,
  editable,
  onClose,
  onToggle,
  onSchedule,
}: CourseDetailsProps) {
  const cap = item.capacity !== null ? item.capacity : 0;
  const full = cap > 0 && item.seatsLeft === 0;
  const clash = clashWith(item, held);
  const fill = cap > 0 ? ((cap - item.seatsLeft) / cap) * 100 : 0;

  return (
    <div>
      <div className="overlay" onClick={onClose} />
      <div className="drawer details">
        <p className="details-top">
          Course details
          <button className="details-close" onClick={onClose}>
            <Icon name="x" />
          </button>
        </p>

        <div className="details-body">
          <p className="details-code">
            {item.course.courseCode} · Section {item.section} ·{" "}
            {item.course.creditHours} credits
          </p>
          <h2 className="details-title">{item.course.title}</h2>
          <p className="details-text">
            {item.doctorNames.length > 0
              ? item.doctorNames.join(", ")
              : "Doctor to be announced"}
          </p>

          <p className="details-seats">
            Seats
            <span className={full ? "enroll-full" : ""}>
              {cap === 0
                ? "No limit"
                : full
                  ? "0/" + cap + " · Full"
                  : item.seatsLeft + "/" + cap + " seats left"}
            </span>
          </p>
          <div className="progress">
            <div className="progress-fill" style={{ width: fill + "%" }} />
          </div>

          <h3 className="details-h3">Schedule</h3>
          {item.schedule.length === 0 ? (
            <p className="details-text">No groups scheduled yet.</p>
          ) : (
            <p className="details-text">{slotText(item)}</p>
          )}
        </div>

        <div className="details-foot">
          {clash !== undefined && !chosen && (
            <p className="msg-error">
              <b>Schedule clash:</b> this course meets at the same time as{" "}
              {clash.course.courseCode}.
            </p>
          )}
          {!editable ? (
            <button className="btn-ghost details-wide" onClick={onSchedule}>
              Your request is with the advisor · View My Schedule
            </button>
          ) : chosen ? (
            <button className="btn-ghost details-wide" onClick={onToggle}>
              Remove from my registration
            </button>
          ) : (
            <button
              className="btn-primary details-wide"
              disabled={full || clash !== undefined}
              onClick={onToggle}
            >
              {full ? "Full" : "Add to my registration"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default CourseDetails;

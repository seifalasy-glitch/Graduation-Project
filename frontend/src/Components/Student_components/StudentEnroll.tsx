import { useEffect, useState } from "react";
import "./StudentEnroll.css";
import Icon from "../Shared_components/Icon";
import CourseDetails from "./CourseDetails";
import {
  registrationPill,
  registrationStatusNames,
} from "../Shared_components/RegistrationRequests";
import {
  AvailableOffering,
  getAvailableOfferings,
  getMyRegistration,
  getTerms,
  Registration,
  saveMyRegistration,
  submitMyRegistration,
  Term,
} from "../../backendAcademic";
import { errorText } from "../../backendApi";
import { dayShort, hourNumber, termLabelOf } from "../../courseHelpers";
import { User } from "../../types";
import { hourText } from "../../format";

// Course registration on the real backend (API contract "Registration"):
// the student picks courses from their program plan (/me/registration/available)
// within their credit limit, saves them (PUT /me/registration) and submits them
// to their advisor. The advisor approves, then the admin accepts and the
// enrollments are created.

type StudentEnrollProps = {
  user: User;
};

const times = ["Any time", "Morning", "Afternoon", "Evening"];
const days = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu"];
const hours = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];

export function slotText(item: AvailableOffering) {
  return item.schedule
    .map(
      (slot) =>
        (slot.groupType === "LECTURE" ? "Lecture " : "Lab ") +
        slot.label +
        " " +
        dayShort(slot.dayOfWeek) +
        " " +
        slot.startTime +
        "–" +
        slot.endTime,
    )
    .join(" · ");
}

function period(item: AvailableOffering) {
  if (item.schedule.length === 0) {
    return "Any time";
  }
  const start = hourNumber(item.schedule[0].startTime);
  if (start < 12) {
    return "Morning";
  }
  if (start < 17) {
    return "Afternoon";
  }
  return "Evening";
}

// The next term that has not started yet, or the current one.
function registrationTerm(terms: Term[]) {
  const today = new Date().toISOString().slice(0, 10);
  const coming = terms.filter((t) => t.startDate > today);
  coming.sort((a, b) => a.startDate.localeCompare(b.startDate));
  if (coming.length > 0) {
    return coming[0];
  }
  return terms.find((t) => t.startDate <= today && today <= t.endDate);
}

function StudentEnroll({ user }: StudentEnrollProps) {
  const [terms, setTerms] = useState<Term[]>([]);
  const [termId, setTermId] = useState(0);
  const [catalog, setCatalog] = useState<AvailableOffering[]>([]);
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [chosen, setChosen] = useState<number[]>([]);
  const [tab, setTab] = useState("catalog");
  const [search, setSearch] = useState("");
  const [time, setTime] = useState("Any time");
  const [open, setOpen] = useState<AvailableOffering | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadTerms() {
      try {
        const list = await getTerms();
        setTerms(list);
        const term = registrationTerm(list);
        if (term !== undefined) {
          setTermId(term.termId);
        }
      } catch (err) {
        setError(errorText(err));
      }
    }
    loadTerms();
  }, [user.id]);

  useEffect(() => {
    async function loadRegistration() {
      if (termId === 0) {
        return;
      }
      setError("");
      setMessage("");
      try {
        setCatalog(await getAvailableOfferings(termId));
        const mine = await getMyRegistration(termId);
        setRegistration(mine);
        setChosen(mine.items.map((item) => item.offeringId));
      } catch (err) {
        setCatalog([]);
        setRegistration(null);
        setChosen([]);
        setError(errorText(err));
      }
    }
    loadRegistration();
  }, [termId]);

  const editable =
    registration === null ||
    registration.status === "DRAFT" ||
    registration.status === "RETURNED";

  const held = catalog.filter((item) => chosen.includes(item.offeringId));
  let credits = 0;
  held.forEach((item) => {
    credits = credits + item.course.creditHours;
  });
  const limit = registration !== null ? registration.maxCreditHours : 0;

  const text = search.toLowerCase();
  const list = catalog.filter(
    (item) =>
      (item.course.courseCode + item.course.title + item.doctorNames.join(" "))
        .toLowerCase()
        .includes(text) &&
      (time === "Any time" || period(item) === time),
  );

  function toggle(item: AvailableOffering) {
    if (chosen.includes(item.offeringId)) {
      setChosen(chosen.filter((id) => id !== item.offeringId));
    } else {
      setChosen([...chosen, item.offeringId]);
    }
    setMessage("");
  }

  async function handleSave(submit: boolean) {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      let saved = await saveMyRegistration(termId, chosen);
      if (submit) {
        saved = await submitMyRegistration(termId);
        setMessage("Sent to your advisor. You'll get an email when they decide.");
      } else {
        setMessage("Your choices were saved as a draft.");
      }
      setRegistration(saved);
      setChosen(saved.items.map((item) => item.offeringId));
    } catch (err) {
      setError(errorText(err));
    }
    setSaving(false);
  }

  const term = terms.find((t) => t.termId === termId);
  const termLabel = term !== undefined ? termLabelOf(term) : "";

  return (
    <div className="enroll-page">
      <header className="enroll-top">
        <div className="enroll-tabs">
          <button
            className={tab === "catalog" ? "enroll-tab active" : "enroll-tab"}
            onClick={() => setTab("catalog")}
          >
            Catalog
          </button>
          <button
            className={tab === "schedule" ? "enroll-tab active" : "enroll-tab"}
            onClick={() => setTab("schedule")}
          >
            My Schedule
          </button>
        </div>
        <span className="enroll-credits">
          {credits} / {limit > 0 ? limit : "?"} credits
        </span>
      </header>

      <div className="enroll-body">
        <p className="page-eyebrow">
          Registration ·{" "}
          <select
            className="enroll-select"
            value={termId}
            onChange={(e) => setTermId(Number(e.target.value))}
          >
            {terms.map((t) => (
              <option key={t.termId} value={t.termId}>
                {termLabelOf(t)}
              </option>
            ))}
          </select>
        </p>
        <h1 className="page-title">
          {tab === "catalog" ? "Enroll in Courses" : "My Schedule"}
        </h1>
        <p className="page-desc">
          {tab === "catalog"
            ? "Courses of your study plan for " +
              termLabel +
              ". Pick them, then submit to your advisor."
            : held.length + " courses · " + credits + " credits"}
        </p>

        {registration !== null && (
          <div className="card enroll-status">
            <span className={registrationPill(registration.status)}>
              {registrationStatusNames[registration.status]}
            </span>
            <span className="enroll-status-text">
              {registration.advisor !== null
                ? "Advisor: " + registration.advisor.fullName
                : "No advisor yet"}
              {registration.note !== null && registration.note !== ""
                ? " · Note: " + registration.note
                : ""}
            </span>
            {editable && (
              <span className="enroll-status-actions">
                <button
                  className="btn-ghost btn-small"
                  disabled={saving}
                  onClick={() => handleSave(false)}
                >
                  Save draft
                </button>
                <button
                  className="btn-primary btn-small"
                  disabled={saving || chosen.length === 0}
                  onClick={() => handleSave(true)}
                >
                  Submit to advisor
                </button>
              </span>
            )}
          </div>
        )}

        {message !== "" && <p className="enroll-message">{message}</p>}
        {error !== "" && <p className="msg-error">{error}</p>}

        {tab === "catalog" && (
          <div>
            <div className="enroll-filters">
              <label className="enroll-search">
                <Icon name="search" />
                <input
                  className="enroll-search-input"
                  value={search}
                  placeholder="Search by code, title, or doctor"
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <select
                className="enroll-select"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              >
                {times.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>
            <p className="enroll-count">{list.length} courses</p>
            <div className="enroll-grid">
              {list.map((item) => {
                const isMine = chosen.includes(item.offeringId);
                const cap = item.capacity !== null ? item.capacity : 0;
                const full = cap > 0 && item.seatsLeft === 0;
                const low = !full && cap > 0 && item.seatsLeft / cap <= 0.2;
                const used = cap > 0 ? ((cap - item.seatsLeft) / cap) * 100 : 0;
                return (
                  <button
                    key={item.offeringId}
                    className="enroll-card"
                    onClick={() => setOpen(item)}
                  >
                    <span className="enroll-card-top">
                      <b>{item.course.courseCode}</b>
                      {isMine ? (
                        <span className="enroll-chip">Chosen</span>
                      ) : (
                        <span className="enroll-card-credits">
                          {item.course.creditHours} credits
                        </span>
                      )}
                    </span>
                    <span className="enroll-card-title">
                      {item.course.title}
                    </span>
                    <span className="enroll-card-line">
                      {item.doctorNames.length > 0
                        ? item.doctorNames.join(", ")
                        : "To be announced"}
                    </span>
                    <span className="enroll-card-line">{slotText(item)}</span>
                    <span className="enroll-card-seats">
                      <span
                        className={
                          full ? "enroll-full" : low ? "enroll-low" : ""
                        }
                      >
                        {cap === 0
                          ? "No seat limit"
                          : full
                            ? "0/" + cap + " · Full"
                            : item.seatsLeft + "/" + cap + " seats left"}
                      </span>
                      <span className="enroll-arrow">→</span>
                    </span>
                    <span className="enroll-bar">
                      <span
                        className={
                          full
                            ? "enroll-bar-fill full"
                            : low
                              ? "enroll-bar-fill low"
                              : "enroll-bar-fill"
                        }
                        style={{ width: used + "%" }}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
            {list.length === 0 && (
              <p className="empty">
                No courses to show. If this looks wrong, ask the admin to set
                your study profile (program, level and advisor).
              </p>
            )}
          </div>
        )}

        {tab === "schedule" && (
          <div className="sched">
            <div className="sched-head">
              <span className="sched-time-col" />
              {days.map((day) => (
                <span key={day} className="sched-day-head">
                  {day}
                </span>
              ))}
            </div>
            <div className="sched-body">
              <div className="sched-time-col">
                {hours.map((hour) => (
                  <p key={hour} className="sched-hour">
                    {hourText(hour)}
                  </p>
                ))}
              </div>
              {days.map((day) => (
                <div key={day} className="sched-day">
                  {hours.map((hour) => (
                    <p key={hour} className="sched-slot" />
                  ))}
                  {held.map((item) =>
                    item.schedule
                      .filter((slot) => dayShort(slot.dayOfWeek) === day)
                      .map((slot) => (
                        <div
                          key={item.offeringId + slot.label}
                          className="sched-block"
                          style={{
                            top: (hourNumber(slot.startTime) - 8) * 48 + 2,
                            height:
                              (hourNumber(slot.endTime) -
                                hourNumber(slot.startTime)) *
                                48 -
                              4,
                          }}
                        >
                          <b>{item.course.courseCode}</b>
                          <span>
                            {slot.groupType === "LECTURE" ? "Lecture " : "Lab "}
                            {slot.label}
                          </span>
                        </div>
                      )),
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {open !== null && (
        <CourseDetails
          key={open.offeringId}
          item={open}
          held={held}
          chosen={chosen.includes(open.offeringId)}
          editable={editable}
          onClose={() => setOpen(null)}
          onToggle={() => {
            toggle(open);
            setOpen(null);
          }}
          onSchedule={() => {
            setOpen(null);
            setTab("schedule");
          }}
        />
      )}
    </div>
  );
}

export default StudentEnroll;

import { useEffect, useState } from "react";
import PageHead from "./PageHead";
import Toast from "./Toast";
import {
  decideRegistration,
  getAdminRegistrations,
  getAdvisorRegistrations,
  Registration,
} from "../../backendAcademic";
import { errorText } from "../../backendApi";
import { shortDate } from "../../format";

// Course registration requests (API contract "Registration").
// The advisor (a doctor) approves first, then the admin gives the final
// acceptance, which creates the enrollments. Both can return a request with a note.

type RegistrationRequestsProps = {
  who: "advisor" | "admin";
};

export const registrationStatusNames: Record<string, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Waiting for advisor",
  ADVISOR_APPROVED: "Waiting for admin",
  APPROVED: "Accepted",
  RETURNED: "Returned",
};

export function registrationPill(status: string) {
  if (status === "APPROVED") {
    return "pill green";
  }
  if (status === "RETURNED") {
    return "pill red";
  }
  if (status === "DRAFT") {
    return "pill";
  }
  return "pill amber";
}

function RegistrationRequests({ who }: RegistrationRequestsProps) {
  const waiting = who === "advisor" ? "SUBMITTED" : "ADVISOR_APPROVED";
  const [status, setStatus] = useState(waiting);
  const [requests, setRequests] = useState<Registration[]>([]);
  const [openId, setOpenId] = useState(0);
  const [note, setNote] = useState("");
  const [working, setWorking] = useState(false);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    async function loadData() {
      try {
        if (who === "advisor") {
          setRequests(await getAdvisorRegistrations(status));
        } else {
          setRequests(await getAdminRegistrations(status));
        }
      } catch (err) {
        setError(errorText(err));
      }
    }
    loadData();
  }, [who, status, reload]);

  async function handleDecision(
    request: Registration,
    decision: "APPROVE" | "RETURN",
  ) {
    setWorking(true);
    setError("");
    try {
      await decideRegistration(request.requestId, who, decision, note.trim());
      setToast(
        request.student.fullName +
          (decision === "APPROVE"
            ? who === "admin"
              ? ": accepted, the enrollments were created."
              : ": approved and sent to the admin."
            : ": returned to the student."),
      );
      setNote("");
      setOpenId(0);
      setReload(reload + 1);
    } catch (err) {
      setError(errorText(err));
    }
    setWorking(false);
  }

  const filters = [
    { id: waiting, label: "Waiting for me" },
    { id: "APPROVED", label: "Accepted" },
    { id: "RETURNED", label: "Returned" },
    { id: "", label: "All" },
  ];

  return (
    <div>
      <PageHead
        eyebrow={
          who === "advisor" ? "Faculty · Advising" : "Admin · Registration"
        }
        title="Registration Requests"
        desc={
          who === "advisor"
            ? "Your advisees' course choices. Approve to send them to the admin, or return them with a note."
            : "Requests the advisors approved. Accepting one creates the student's enrollments."
        }
      />

      {toast !== "" && (
        <div className="reg-gap">
          <Toast text={toast} onClose={() => setToast("")} />
        </div>
      )}
      {error !== "" && <p className="msg-error reg-gap">{error}</p>}

      <div className="tabs reg-gap">
        {filters.map((f) => (
          <button
            key={f.id}
            className={status === f.id ? "tab active" : "tab"}
            onClick={() => setStatus(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="table-wrap reg-gap">
        <table className="table responsive-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Courses</th>
              <th>Credits</th>
              <th>Submitted</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {requests.map((request) => (
              <tr key={request.requestId}>
                <td>
                  <b>{request.student.fullName}</b>
                  <p className="subtle">{request.student.universityId}</p>
                </td>
                <td data-label="Courses" className="muted">
                  {request.items.map((item) => item.courseCode).join(", ")}
                </td>
                <td data-label="Credits" className="muted">
                  {request.totalCredits} / {request.maxCreditHours}
                </td>
                <td data-label="Submitted" className="muted">
                  {request.submittedAt !== null
                    ? shortDate(request.submittedAt)
                    : "—"}
                </td>
                <td data-label="Status">
                  <span className={registrationPill(request.status)}>
                    {registrationStatusNames[request.status]}
                  </span>
                </td>
                <td>
                  <button
                    className="btn-ghost btn-small"
                    onClick={() => {
                      setOpenId(request.requestId);
                      setNote("");
                    }}
                  >
                    Open
                  </button>
                </td>
              </tr>
            ))}
            {requests.length === 0 && (
              <tr>
                <td colSpan={6} className="empty">
                  No requests here.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {requests
        .filter((r) => r.requestId === openId)
        .map((request) => (
          <div key={request.requestId}>
            <div className="overlay" onClick={() => setOpenId(0)} />
            <div className="drawer">
              <p className="page-eyebrow">{request.student.universityId}</p>
              <h2 className="modal-title">{request.student.fullName}</h2>
              <p className="section-desc">
                {request.totalCredits} of {request.maxCreditHours} credit hours
                {request.advisor !== null
                  ? " · Advisor: " + request.advisor.fullName
                  : ""}
              </p>
              <span className={registrationPill(request.status)}>
                {registrationStatusNames[request.status]}
              </span>

              <div className="table-wrap reg-gap">
                <table className="table responsive-table">
                  <thead>
                    <tr>
                      <th>Course</th>
                      <th>Section</th>
                      <th>Credits</th>
                    </tr>
                  </thead>
                  <tbody>
                    {request.items.map((item) => (
                      <tr key={item.itemId}>
                        <td>
                          <b>{item.courseCode}</b> {item.courseTitle}
                        </td>
                        <td data-label="Section" className="muted">
                          {item.section}
                        </td>
                        <td data-label="Credits" className="muted">
                          {item.creditHours}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {request.note !== null && request.note !== "" && (
                <p className="reg-gap muted">Last note: {request.note}</p>
              )}

              {request.status === waiting && (
                <div className="reg-gap">
                  <label className="field-label">
                    Note
                    <span className="field-hint">needed to return</span>
                  </label>
                  <textarea
                    className="input"
                    value={note}
                    placeholder="e.g. Drop COMP207, it clashes with your lab."
                    onChange={(e) => setNote(e.target.value)}
                  />
                  <div className="modal-foot">
                    <button
                      className="btn-ghost btn-danger"
                      disabled={working || note.trim() === ""}
                      onClick={() => handleDecision(request, "RETURN")}
                    >
                      Return to student
                    </button>
                    <button
                      className="btn-primary"
                      disabled={working}
                      onClick={() => handleDecision(request, "APPROVE")}
                    >
                      {who === "admin" ? "Accept & enroll" : "Approve"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
    </div>
  );
}

export default RegistrationRequests;

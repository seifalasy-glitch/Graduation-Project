import { useState } from "react";
import Icon from "../Shared_components/Icon";
import { checkIn } from "../../backendAttendance";
import { errorCode, errorText } from "../../backendApi";
import { timeText } from "../../format";

// Real backend: POST /attendance/check-in with the QR token.
// The student is already signed in, pastes the code the doctor's screen shows
// (the scan link or the code itself) and presses "Check in".

type ScanSheetProps = {
  onClose: () => void;
  onSuccess: (course: string) => void;
};

// Takes the token out of a pasted link, or returns the text as it is.
function tokenFrom(text: string) {
  const clean = text.trim();
  const mark = clean.indexOf("token=");
  if (mark === -1) {
    return clean;
  }
  return decodeURIComponent(clean.slice(mark + 6));
}

function ScanSheet({ onClose, onSuccess }: ScanSheetProps) {
  const [phase, setPhase] = useState("paste");
  const [pasted, setPasted] = useState("");
  const [course, setCourse] = useState("");
  const [status, setStatus] = useState("");
  const [time, setTime] = useState("");
  const [message, setMessage] = useState("");

  async function handleCheckIn() {
    setPhase("checking");
    try {
      const result = await checkIn(tokenFrom(pasted));
      setCourse(result.courseCode);
      setStatus(result.status === "LATE" ? "late" : "present");
      setTime(timeText(result.markedAt));
      setPhase("success");
    } catch (err) {
      const code = errorCode(err);
      setMessage(errorText(err));
      if (code === "NETWORK_NOT_ALLOWED") {
        setPhase("network");
      } else if (code === "QR_EXPIRED" || code === "WINDOW_CLOSED") {
        setPhase("expired");
      } else {
        setPhase("failed");
      }
    }
  }

  function retry() {
    setPasted("");
    setPhase("paste");
  }

  return (
    <div>
      <div className="overlay" onClick={onClose} />
      <div className="scan-sheet">
        {phase !== "success" && (
          <p className="scan-head">
            Scan Attendance QR
            <button className="scan-cancel" onClick={onClose}>
              Cancel
            </button>
          </p>
        )}

        {phase === "paste" && (
          <div>
            <div className="scan-center">
              <p className="scan-strong">Enter the attendance code</p>
              <p className="scan-text">
                Paste the code (or scan link) shown on your doctor's screen.
                It changes every 30 seconds.
              </p>
            </div>
            <input
              className="input"
              value={pasted}
              placeholder="Paste the code here"
              onChange={(e) => setPasted(e.target.value)}
            />
            <button
              className="scan-btn"
              disabled={pasted.trim() === ""}
              onClick={handleCheckIn}
            >
              Check in
            </button>
          </div>
        )}

        {phase === "checking" && (
          <div className="scan-center">
            <span className="scan-ring" />
            <p className="scan-strong">Checking you in…</p>
            <p className="scan-small">Verifying the code and your network</p>
          </div>
        )}

        {phase === "network" && (
          <div>
            <div className="scan-warning">
              <span className="scan-warning-icon">
                <Icon name="wifi" size={24} />
              </span>
              <p className="scan-strong">Connection Error</p>
              <p className="scan-text">
                Please connect to the lecture hall network to register
                attendance.
              </p>
            </div>
            <button className="scan-btn" onClick={retry}>
              Try Again
            </button>
          </div>
        )}

        {(phase === "expired" || phase === "failed") && (
          <div>
            <div className="scan-camera">
              <span className="scan-camera-icon">
                <Icon name="refresh" size={24} />
              </span>
            </div>
            <div className="scan-center">
              <p className="scan-strong">
                {phase === "expired" ? "Code Expired" : "Couldn't check in"}
              </p>
              <p className="scan-text">{message}</p>
            </div>
            <button className="scan-btn" onClick={retry}>
              Try again
            </button>
          </div>
        )}

        {phase === "success" && (
          <div className="scan-center">
            <span className="scan-ok">
              <Icon name="check" size={24} />
            </span>
            <p className="scan-strong">You're marked {status}</p>
            <p className="scan-text">
              {course} · {time}
            </p>
            <button className="scan-btn" onClick={() => onSuccess(course)}>
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default ScanSheet;

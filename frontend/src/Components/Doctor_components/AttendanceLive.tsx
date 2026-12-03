import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import "./AttendanceLive.css";
import Icon from "../Shared_components/Icon";
import {
  getMyTeachingGroups,
  getRooms,
  Room,
  TeachingGroup,
} from "../../backendAcademic";
import {
  AttendanceMethod,
  AttendanceSession,
  AttendanceStatus,
  finishSession,
  getQr,
  getRoster,
  getSession,
  markStudent,
  QrChallenge,
  RosterEntry,
  startSession,
} from "../../backendAttendance";
import { errorText } from "../../backendApi";
import { groupTypeName } from "../../courseHelpers";
import { User } from "../../types";

// Live QR attendance on the real backend (API contract "Attendance"):
// POST /attendance/sessions → GET .../qr every 30 s → students scan →
// GET .../roster to see who checked in → PUT .../records for manual marks →
// POST .../finish.
// Students enter the code (the QR token) on their "Scan Attendance QR" sheet.

type AttendanceLiveProps = {
  user: User;
  onExit: () => void;
};

const methods: { id: AttendanceMethod; name: string; note: string }[] = [
  {
    id: "LOCAL_WIFI_QR",
    name: "QR · in the room's Wi-Fi",
    note: "The student's phone must be on the room's network (Campus Wi-Fi rooms with a subnet).",
  },
  {
    id: "INTERNET_QR",
    name: "QR · any network",
    note: "Students can scan from any network.",
  },
  {
    id: "MANUAL",
    name: "Manual only",
    note: "No QR, you mark every student yourself.",
  },
];

function twoDigits(value: number) {
  return value < 10 ? "0" + value : String(value);
}

function clock(seconds: number) {
  if (seconds < 0) {
    seconds = 0;
  }
  return twoDigits(Math.floor(seconds / 60)) + ":" + twoDigits(seconds % 60);
}

function methodName(id: string) {
  const found = methods.find((m) => m.id === id);
  return found !== undefined ? found.name : id;
}

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2);
}

function AttendanceLive({ user, onExit }: AttendanceLiveProps) {
  const [searchParams] = useSearchParams();
  const [stage, setStage] = useState("setup");
  const [teaching, setTeaching] = useState<TeachingGroup[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [groupId, setGroupId] = useState(0);
  const [roomId, setRoomId] = useState(0);
  const [method, setMethod] = useState<AttendanceMethod>("INTERNET_QR");
  const [qrMinutes, setQrMinutes] = useState("10");
  const [lateMinutes, setLateMinutes] = useState("15");
  const [session, setSession] = useState<AttendanceSession | null>(null);
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [qr, setQr] = useState<QrChallenge | null>(null);
  const [now, setNow] = useState(Date.now());
  const [search, setSearch] = useState("");
  const [ending, setEnding] = useState(false);
  const [markAbsent, setMarkAbsent] = useState(false);
  const [absentMarked, setAbsentMarked] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        const list = await getMyTeachingGroups();
        setTeaching(list);
        const wanted = Number(searchParams.get("group"));
        if (list.some((t) => t.group.groupId === wanted)) {
          setGroupId(wanted);
        } else if (list.length > 0) {
          setGroupId(list[0].group.groupId);
        }
        const roomList = await getRooms();
        setRooms(roomList);
        if (roomList.length > 0) {
          setRoomId(roomList[0].roomId);
        }
      } catch (err) {
        setError(errorText(err));
      }
    }
    loadData();
  }, [user.id, searchParams]);

  const liveId = session !== null ? session.sessionId : 0;

  // While live: a clock every second, and the session + roster every 3 seconds.
  useEffect(() => {
    if (stage !== "live" || liveId === 0) {
      return;
    }
    const sessionId = liveId;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(async () => {
      try {
        setSession(await getSession(sessionId));
        setRoster(await getRoster(sessionId));
      } catch (err) {
        setError(errorText(err));
      }
    }, 3000);
    return () => {
      clearInterval(timer);
      clearInterval(poll);
    };
  }, [stage, liveId]);

  const qrOpen = session !== null && session.state === "QR_OPEN";
  const qrExpired = qr === null || new Date(qr.expiresAt).getTime() <= now;

  // Ask for a new QR code when the old one expires (every 30 s).
  useEffect(() => {
    if (stage !== "live" || liveId === 0 || !qrOpen || !qrExpired) {
      return;
    }
    async function loadQr() {
      try {
        setQr(await getQr(liveId));
      } catch (err) {
        setQr(null);
      }
    }
    loadQr();
  }, [stage, liveId, qrOpen, qrExpired]);

  const chosen = teaching.find((t) => t.group.groupId === groupId);
  const room = rooms.find((r) => r.roomId === roomId);

  function title() {
    if (chosen === undefined) {
      return "";
    }
    return (
      chosen.courseCode +
      " · " +
      chosen.courseTitle +
      " — " +
      groupTypeName(chosen.group.groupType) +
      " " +
      chosen.group.label
    );
  }

  const roomOk =
    method !== "LOCAL_WIFI_QR" ||
    (room !== undefined && room.subnet !== null && room.subnet !== "");

  async function handleLaunch() {
    setError("");
    try {
      const saved = await startSession({
        groupId: groupId,
        roomId: roomId === 0 ? null : roomId,
        method: method,
        qrWindowMinutes: Number(qrMinutes),
        lateAfterMinutes: lateMinutes.trim() === "" ? null : Number(lateMinutes),
      });
      setSession(saved);
      setRoster(await getRoster(saved.sessionId));
      setQr(null);
      setNow(Date.now());
      setStage("live");
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function handleMark(enrollmentId: number, status: AttendanceStatus) {
    if (session === null) {
      return;
    }
    setError("");
    try {
      await markStudent(session.sessionId, enrollmentId, status);
      setRoster(await getRoster(session.sessionId));
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function handleEnd() {
    if (session === null) {
      return;
    }
    setError("");
    try {
      const result = await finishSession(session.sessionId, markAbsent);
      setSession(result.session);
      setAbsentMarked(result.absentMarkedCount);
      setRoster(await getRoster(session.sessionId));
      setEnding(false);
      setStage("done");
    } catch (err) {
      setError(errorText(err));
    }
  }

  const total = roster.length;
  const checkedIn = roster.filter(
    (r) => r.status === "PRESENT" || r.status === "LATE",
  ).length;
  const unmarked = roster.filter((r) => r.status === null);
  const text = search.trim().toLowerCase();
  const results = unmarked.filter((r) =>
    (r.student.fullName + r.student.universityId).toLowerCase().includes(text),
  );
  let rate = 0;
  if (total > 0) {
    rate = Math.round((checkedIn / total) * 100);
  }

  let elapsed = 0;
  if (session !== null) {
    elapsed = Math.floor((now - new Date(session.startsAt).getTime()) / 1000);
  }
  let secondsLeft = 0;
  if (qr !== null) {
    secondsLeft = Math.ceil((new Date(qr.expiresAt).getTime() - now) / 1000);
    if (secondsLeft < 0) {
      secondsLeft = 0;
    }
  }
  let windowLeft = 0;
  if (session !== null && session.qrWindowEndsAt !== null) {
    windowLeft = Math.floor(
      (new Date(session.qrWindowEndsAt).getTime() - now) / 1000,
    );
  }

  // The code the students enter (it is also drawn as a QR picture).
  let code = "";
  if (qr !== null) {
    code = qr.token;
  }

  if (stage === "setup") {
    return (
      <div className="live-backdrop">
        <div className="live-dialog">
          <p className="live-small">{title()}</p>
          <h2 className="live-title">Start Live QR Attendance</h2>
          <button className="live-close" onClick={onExit}>
            ✕
          </button>

          {error !== "" && <p className="msg-error">{error}</p>}

          <p className="live-legend">Select Group</p>
          <select
            className="input"
            value={groupId}
            onChange={(e) => setGroupId(Number(e.target.value))}
          >
            {teaching.map((item) => (
              <option key={item.group.groupId} value={item.group.groupId}>
                {item.courseCode} · {groupTypeName(item.group.groupType)}{" "}
                {item.group.label} ({item.group.memberCount} students)
              </option>
            ))}
          </select>

          <p className="live-legend">Attendance Method</p>
          {methods.map((item) => (
            <button
              key={item.id}
              className={method === item.id ? "live-option on" : "live-option"}
              onClick={() => setMethod(item.id)}
            >
              <span className="live-radio">
                {method === item.id && <span className="live-radio-dot" />}
              </span>
              <span className="live-option-text">
                <b>{item.name}</b>
                <span>{item.note}</span>
              </span>
            </button>
          ))}

          <p className="live-legend">Room</p>
          <select
            className="input"
            value={roomId}
            onChange={(e) => setRoomId(Number(e.target.value))}
          >
            <option value={0}>No room</option>
            {rooms.map((item) => (
              <option key={item.roomId} value={item.roomId}>
                {item.name} · {item.building} ·{" "}
                {item.networkMode === "CAMPUS_WIFI"
                  ? "Campus Wi-Fi " + (item.subnet !== null ? item.subnet : "")
                  : "Local router"}
              </option>
            ))}
          </select>
          {!roomOk && (
            <p className="error-text">
              "In the room's Wi-Fi" needs a Campus Wi-Fi room (it has a subnet).
            </p>
          )}

          {method !== "MANUAL" && (
            <div className="live-fields">
              <div className="live-field">
                <p className="live-legend">QR window (minutes)</p>
                <input
                  className="input"
                  type="number"
                  min={1}
                  value={qrMinutes}
                  onChange={(e) => setQrMinutes(e.target.value)}
                />
              </div>
              <div className="live-field right">
                <p className="live-legend">Late after (minutes)</p>
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={lateMinutes}
                  placeholder="empty = never late"
                  onChange={(e) => setLateMinutes(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="live-actions">
            <button className="btn-ghost" onClick={onExit}>
              Cancel
            </button>
            <button
              className="btn-primary"
              disabled={
                groupId === 0 ||
                !roomOk ||
                (method !== "MANUAL" && !(Number(qrMinutes) >= 1))
              }
              onClick={handleLaunch}
            >
              <Icon name="qr" />
              Launch Session
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (stage === "live" && session !== null) {
    return (
      <div className="live-screen">
        <header className="live-header">
          <span className="live-pill">
            <span className="live-pill-dot" />
            LIVE
          </span>
          <b className="live-course">{title()}</b>
          <span className="muted">
            · {room !== undefined ? room.name : "No room"} ·{" "}
            {methodName(session.method)}
          </span>
          <span className="live-timer">{clock(elapsed)}</span>
          <button className="btn-ghost live-end" onClick={() => setEnding(true)}>
            End Session
          </button>
        </header>

        {error !== "" && <p className="msg-error">{error}</p>}

        <section className="live-projector">
          {qrOpen ? (
            <div>
              <p className="live-instruction">
                Open EduSync → Scan Attendance QR, and enter this code
              </p>
              <div className="live-qr-row">
                {qr !== null && !qrExpired ? (
                  <img
                    className="live-qr"
                    alt="Attendance QR code"
                    src={
                      "https://api.qrserver.com/v1/create-qr-code/?size=360x360&data=" +
                      encodeURIComponent(code)
                    }
                  />
                ) : (
                  <p className="live-rotate">Getting a new code…</p>
                )}
                <p className="live-rotate">
                  Rotating QR · new code in <b>{secondsLeft}s</b> · QR closes in{" "}
                  <b>{clock(windowLeft)}</b>
                </p>
                {qr !== null && (
                  <button
                    className="btn-ghost btn-small"
                    onClick={() => navigator.clipboard.writeText(code)}
                  >
                    Copy attendance code
                  </button>
                )}
              </div>
            </div>
          ) : (
            <p className="live-instruction">
              The QR window is closed. Mark the remaining students by hand.
            </p>
          )}
          <div className="live-count">
            <p className="live-count-row">
              <span className="live-count-label">Checked in</span>
              <span className="live-count-value">
                {checkedIn}
                <span className="live-count-total"> / {total}</span>
              </span>
            </p>
            <div className="live-progress">
              <div
                className="live-progress-fill"
                style={{ width: rate + "%" }}
              />
            </div>
            <p className="live-count-pct">
              {rate}% · {session.lateCount} late · {session.absentCount} absent
            </p>
          </div>
        </section>

        <aside className="live-manual">
          <h2 className="live-manual-title">Manual Marking</h2>
          <p className="live-manual-text">
            For students whose scan failed. Manual marks are saved with the
            method "manual".
          </p>
          <label className="live-search">
            <Icon name="search" />
            <input
              className="live-search-input"
              value={search}
              placeholder="Search Student by ID/Name"
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <p className="live-manual-label">Not marked yet · {unmarked.length}</p>
          <ul className="live-manual-list">
            {results.map((item) => (
              <li key={item.enrollmentId} className="live-manual-row">
                <span className="live-avatar">
                  {initials(item.student.fullName)}
                </span>
                <span className="live-manual-name">
                  <b>{item.student.fullName}</b>
                  <span>{item.student.universityId}</span>
                </span>
                <button
                  className="live-mark"
                  onClick={() => handleMark(item.enrollmentId, "PRESENT")}
                >
                  Present
                </button>
                <button
                  className="live-mark late"
                  onClick={() => handleMark(item.enrollmentId, "LATE")}
                >
                  Late
                </button>
              </li>
            ))}
            {results.length === 0 && (
              <li className="live-manual-empty">No matching students</li>
            )}
          </ul>
        </aside>

        {ending && (
          <div>
            <div className="overlay" onClick={() => setEnding(false)} />
            <div className="modal">
              <div className="modal-head">
                <h2 className="modal-title">End this session?</h2>
                <p className="section-desc">
                  {unmarked.length} students are not marked.
                </p>
              </div>
              <div className="modal-body">
                <label className="live-check">
                  <input
                    className="checkbox"
                    type="checkbox"
                    checked={markAbsent}
                    onChange={(e) => setMarkAbsent(e.target.checked)}
                  />{" "}
                  Mark everyone not checked in as absent ({unmarked.length})
                </label>
                <p className="live-small live-check-note">
                  If you leave it off, they stay unmarked (they still count as
                  absent for warnings).
                </p>
              </div>
              <div className="modal-foot">
                <button className="btn-ghost" onClick={() => setEnding(false)}>
                  Cancel
                </button>
                <button className="btn-primary" onClick={handleEnd}>
                  End Session
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const summary = [
    { label: "Present", value: String(session !== null ? session.presentCount : 0) },
    { label: "Late", value: String(session !== null ? session.lateCount : 0) },
    { label: "Absent", value: String(session !== null ? session.absentCount : 0) },
    { label: "Session length", value: clock(elapsed > 0 ? elapsed : 1) },
  ];

  return (
    <div className="live-screen live-done">
      <div className="live-done-box">
        <span className="live-done-icon">
          <Icon name="check" size={24} />
        </span>
        <h1 className="live-done-title">Attendance Saved</h1>
        <p className="live-done-sub">
          {title()} ·{" "}
          {new Date().toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </p>
        <div className="live-done-grid">
          {summary.map((item) => (
            <div key={item.label} className="live-done-cell">
              <p className="live-small">{item.label}</p>
              <p className="live-done-value">{item.value}</p>
            </div>
          ))}
        </div>
        <ul className="live-done-list">
          <li>
            <span>Marked absent when ending</span>
            <b>{absentMarked} students</b>
          </li>
          <li>
            <span>Still unmarked</span>
            <b>{session !== null ? session.unmarkedCount : 0}</b>
          </li>
          <li>
            <span>Session ID</span>
            <b>{session !== null ? session.sessionId : 0}</b>
          </li>
        </ul>
        <p className="live-small">
          You can correct a mark later from the course's Attendance Sessions
          tab.
        </p>
        <div className="live-done-actions">
          <button className="btn-primary live-return" onClick={onExit}>
            Return to Dashboard <Icon name="arrow" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default AttendanceLive;

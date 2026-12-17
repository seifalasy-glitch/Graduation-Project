import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getAdminUsers, errorText } from "../../backendApi";
import {
  getCourses,
  getRooms,
  getOfferingEnrollments,
} from "../../backendAcademic";
import { BackendCourse } from "../../courseHelpers";
import { matchesStudent, searchText } from "../../format";

import "./TopBar.css";
import Icon from "./Icon";

type Result = { label: string; path: string; filter: string };
type TopBarProps = {
  path: string[];
  courses?: BackendCourse[];
  searchPlaceholder: string;
  onRootClick?: () => void;
};

function TopBar({
  courses,
  path,
  searchPlaceholder,
  onRootClick,
}: TopBarProps) {
  const [text, setText] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    setText("");
    setOpen(false);
  }, [location.key]);

  useEffect(() => {
    const q = searchText(text);
    if (!open || !q) return;
    let cancelled = false;
    async function find() {
      const found: Result[] = [];
      try {
        if (courses) {
          for (const item of courses) {
            const name = item.course.course_code + " " + item.course.title;
            const link = "/doctor/courses/" + item.offering.id;
            if (searchText(name).includes(q))
              found.push({
                label: name + " / " + item.termLabel,
                path: link,
                filter: "",
              });
          }
          for (const item of courses) {
            if (cancelled || found.length >= 8) break;
            const roster = await getOfferingEnrollments(item.offering.id);
            for (const row of roster) {
              if (row.status === "ACTIVE" && matchesStudent(row.student, q)) {
                found.push({
                  label:
                    row.student.fullName +
                    " / " +
                    row.student.universityId +
                    " / " +
                    item.course.course_code,
                  path: "/doctor/courses/" + item.offering.id,
                  filter: row.student.universityId,
                });
              }
            }
          }
        } else {
          const [people, rooms, catalog] = await Promise.all([
            getAdminUsers({ q, role: "", status: "", page: 0, size: 5 }),
            getRooms(),
            getCourses(),
          ]);
          for (const person of people.items) {
            found.push({
              label: person.fullName + " / " + person.universityId,
              path: "/admin/users",
              filter: person.universityId,
            });
          }
          for (const course of catalog) {
            const name = course.courseCode + " " + course.title;
            if (searchText(name).includes(q))
              found.push({
                label: name,
                path: "/admin/terms",
                filter: course.courseCode,
              });
          }
          for (const room of rooms) {
            const name = room.roomCode + " " + room.name + " " + room.building;
            if (searchText(name).includes(q))
              found.push({
                label: name,
                path: "/admin/rooms",
                filter: room.roomCode,
              });
          }
        }
        if (!cancelled) {
          setResults(found.slice(0, 20));
          setMessage(found.length ? "" : "No matches found");
        }
      } catch (err) {
        if (!cancelled) setMessage(errorText(err));
      }
    }
    setResults([]);
    setMessage("Searching...");
    const timer = setTimeout(find, 320);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [courses, text, open]);

  function choose(result: Result) {
    setOpen(false);
    setText("");
    navigate(result.path, { state: { filter: result.filter } });
  }
  return (
    <header className="topbar">
      <p className="topbar-path">
        {path.map((part, index) => (
          <span key={part + index}>
            {index > 0 && <span className="topbar-sep">/</span>}
            {index === 0 && onRootClick ? (
              <button className="topbar-root" onClick={onRootClick}>
                {part}
              </button>
            ) : (
              <span
                className={index === path.length - 1 ? "topbar-current" : ""}
              >
                {part}
              </span>
            )}
          </span>
        ))}
      </p>
      <div
        className="topbar-search"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node))
            setOpen(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      >
        <Icon name="search" size={14} />
        <input
          type="search"
          aria-label={searchPlaceholder}
          className="topbar-input"
          placeholder={searchPlaceholder}
          value={text}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setText(e.target.value);
            setResults([]);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && open && results[0]) choose(results[0]);
          }}
        />
        {open && text.trim() && (
          <div className="topbar-results">
            {message && <p role="status">{message}</p>}
            {results.map((r, i) => (
              <button key={i} onClick={() => choose(r)}>
                {r.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}

export default TopBar;

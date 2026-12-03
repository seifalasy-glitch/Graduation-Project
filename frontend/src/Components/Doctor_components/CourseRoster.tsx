import { useState } from "react";
import "./CourseTabs.css";
import Icon from "../Shared_components/Icon";
import { RosterRow } from "./CourseManage";

type CourseRosterProps = {
  rows: RosterRow[];
};

function CourseRoster({ rows }: CourseRosterProps) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("name");

  // A student with no finished session yet counts as 100% for sorting.
  function percentOf(row: RosterRow) {
    return row.percent !== null ? row.percent : 100;
  }

  const text = search.toLowerCase();
  const shown = rows.filter((row) =>
    (row.enrollment.student.fullName + row.enrollment.student.universityId)
      .toLowerCase()
      .includes(text),
  );
  if (sort === "name") {
    shown.sort((a, b) =>
      a.enrollment.student.fullName.localeCompare(b.enrollment.student.fullName),
    );
  } else {
    shown.sort((a, b) => percentOf(a) - percentOf(b));
  }

  return (
    <section className="ctab">
      <div className="ctab-bar">
        <label className="ctab-search">
          <Icon name="search" />
          <input
            className="ctab-search-input"
            value={search}
            placeholder="Search students"
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="ctab-sort">
          <button
            className={
              sort === "name" ? "ctab-sort-btn active" : "ctab-sort-btn"
            }
            onClick={() => setSort("name")}
          >
            Name
          </button>
          <button
            className={
              sort === "att" ? "ctab-sort-btn active" : "ctab-sort-btn"
            }
            onClick={() => setSort("att")}
          >
            Lowest attendance
          </button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Student</th>
              <th>ID</th>
              <th>Sessions</th>
              <th className="ctab-att-col">Attendance</th>
              <th>Program · Seat no.</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.enrollment.enrollmentId}>
                <td>
                  <p className="ctab-strong">{row.enrollment.student.fullName}</p>
                  {row.enrollment.student.fullNameAr !== null && (
                    <p className="ctab-small">
                      {row.enrollment.student.fullNameAr}
                    </p>
                  )}
                </td>
                <td className="muted">{row.enrollment.student.universityId}</td>
                <td className="muted">
                  {row.attended}/{row.total}
                </td>
                <td>
                  <span className="ctab-bar-track">
                    <span
                      className={
                        percentOf(row) < 75
                          ? "ctab-bar-fill low"
                          : "ctab-bar-fill"
                      }
                      style={{ width: percentOf(row) + "%" }}
                    />
                  </span>
                  <span
                    className={
                      percentOf(row) < 75 ? "ctab-pct low" : "ctab-pct"
                    }
                  >
                    {row.percent !== null ? row.percent + "%" : "—"}
                  </span>
                </td>
                <td className="muted">
                  {row.enrollment.programName} ·{" "}
                  {row.enrollment.seatNo !== null ? row.enrollment.seatNo : "—"}
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={5} className="empty">
                  No students match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="ctab-foot">
        Showing {shown.length} of {rows.length} · Students below 75% are flagged
        in amber.
      </p>
    </section>
  );
}

export default CourseRoster;

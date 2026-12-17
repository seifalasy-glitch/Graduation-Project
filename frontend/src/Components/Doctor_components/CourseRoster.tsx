import { useLocation } from "react-router-dom";
import { matchesStudent } from "../../format";
import { useState } from "react";
import "./CourseTabs.css";
import Icon from "../Shared_components/Icon";
import { RosterRow } from "./CourseManage";

type CourseRosterProps = {
  rows: RosterRow[];
};

function CourseRoster({ rows }: CourseRosterProps) {
  const location = useLocation();
  const [search, setSearch] = useState<string>(location.state?.filter || "");
  const [sort, setSort] = useState("name");

  const shown = rows.filter((row) =>
    matchesStudent(row.enrollment.student, search),
  );
  if (sort === "name") {
    shown.sort((a, b) =>
      a.enrollment.student.fullName.localeCompare(
        b.enrollment.student.fullName,
      ),
    );
  } else {
    shown.sort((a, b) =>
      a.enrollment.student.universityId.localeCompare(
        b.enrollment.student.universityId,
      ),
    );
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
            className={sort === "id" ? "ctab-sort-btn active" : "ctab-sort-btn"}
            onClick={() => setSort("id")}
          >
            ID
          </button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="table responsive-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>ID</th>
              <th>Program · Seat no.</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.enrollment.enrollmentId}>
                <td>
                  <p className="ctab-strong">
                    {row.enrollment.student.fullName}
                  </p>
                  {row.enrollment.student.fullNameAr !== null && (
                    <p
                      className="ctab-small"
                      title="Arabic name"
                      dir="auto"
                      lang="ar"
                    >
                      {row.enrollment.student.fullNameAr}
                    </p>
                  )}
                </td>
                <td data-label="ID" className="muted">
                  {row.enrollment.student.universityId}
                </td>
                <td data-label="Program / Seat" className="muted">
                  {row.enrollment.programName} ·{" "}
                  {row.enrollment.seatNo !== null ? row.enrollment.seatNo : "—"}
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={3} className="empty">
                  No students match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="ctab-foot">
        Showing {shown.length} of {rows.length}
      </p>
    </section>
  );
}

export default CourseRoster;

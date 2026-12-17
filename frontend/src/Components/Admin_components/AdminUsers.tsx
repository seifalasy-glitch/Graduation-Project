import { useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import "./AdminUsers.css";
import PageHead from "../Shared_components/PageHead";
import Toast from "../Shared_components/Toast";
import Icon from "../Shared_components/Icon";
import FileUpload from "../Shared_components/FileUpload/FileUpload";
import AdminUserModal from "./AdminUserModal";
import StudentProfileModal from "./StudentProfileModal";
import {
  ApiRole,
  ApiUser,
  BulkImportResult,
  downloadUsersTemplate,
  errorText,
  getAdminUsers,
  importUsers,
  resetAdminUserPassword,
  updateAdminUser,
} from "../../backendApi";
import { shortDate } from "../../format";

// This screen uses the real backend (Admin - Users and Admin - Bulk Import in the API contract).

const roleNames: Record<ApiRole, string> = {
  STUDENT: "Student",
  DOCTOR: "Doctor",
  ADMIN: "Admin",
};

const PAGE_SIZE = 20;

type AdminUsersProps = {
  currentUserId?: number;
};

type Confirm = { kind: "reset" | "disable" | "enable"; user: ApiUser };

function AdminUsers({ currentUserId }: AdminUsersProps) {
  const [stage, setStage] = useState("idle");
  const [file, setFile] = useState<File | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<BulkImportResult | null>(null);

  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const [users, setUsers] = useState<ApiUser[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(0);
  const location = useLocation();
  const [search, setSearch] = useState<string>(location.state?.filter || "");
  useEffect(() => {
    if (location.state?.filter) {
      setSearch(location.state.filter);
      setRoleFilter("");
      setStatusFilter("");
      setQuery(location.state.filter);
      setPage(0);
    }
  }, [location]);
  const [query, setQuery] = useState(search);
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ApiUser | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [profileOf, setProfileOf] = useState<ApiUser | null>(null);
  const [working, setWorking] = useState(false);
  const [tempPassword, setTempPassword] = useState<{
    name: string;
    email: string;
    password: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Changing `reload` loads the list again (after a save, an import...).
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function loadUsers() {
      setLoading(true);
      try {
        const data = await getAdminUsers({
          q: query,
          role: roleFilter,
          status: statusFilter,
          page: page,
          size: PAGE_SIZE,
        });
        if (cancelled) return;
        setUsers(data.items);
        setTotalUsers(data.page.totalItems);
        setTotalPages(data.page.totalPages);
      } catch (err) {
        if (!cancelled) setError(errorText(err));
      }
      if (!cancelled) setLoading(false);
    }
    loadUsers();
    return () => {
      cancelled = true;
    };
  }, [query, roleFilter, statusFilter, page, reload]);

  function loadUsers() {
    setReload(reload + 1);
  }

  // Wait a little after typing before searching.
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(0);
      setQuery(search);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  // ---------- Excel import ----------

  async function checkFile(picked: File) {
    setFile(picked);
    setToast("");
    setError("");
    setChecking(true);
    setStage("checking");
    try {
      const preview = await importUsers(picked, "PREVIEW");
      setResult(preview);
      setStage(preview.errorCount > 0 ? "errors" : "valid");
    } catch (err) {
      setError(errorText(err));
      setStage("idle");
    }
    setChecking(false);
  }

  function reset() {
    setStage("idle");
    setFile(null);
    setResult(null);
  }

  async function handleTemplate() {
    setError("");
    try {
      await downloadUsersTemplate();
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function handleSave() {
    if (file === null) {
      return;
    }
    setSaving(true);
    setError("");
    try {
      const saved = await importUsers(file, "COMMIT");
      // COMMIT answers 200 even when it refuses the file, so check `saved`.
      if (!saved.saved) {
        setResult(saved);
        setStage("errors");
      } else {
        setToast(
          saved.toCreate +
            " accounts created, " +
            saved.toUpdate +
            " updated. Each new user gets a temporary password by email.",
        );
        reset();
        setPage(0);
        loadUsers();
      }
    } catch (err) {
      setError(errorText(err));
    }
    setSaving(false);
  }

  // ---------- Add / edit / reset / disable ----------

  function openCreate() {
    setEditing(null);
    setModalOpen(true);
  }

  function openEdit(user: ApiUser) {
    setEditing(user);
    setModalOpen(true);
  }

  function handleCreated(user: ApiUser, password: string) {
    setModalOpen(false);
    setTempPassword({
      name: user.fullName,
      email: user.email,
      password: password,
    });
    setCopied(false);
    setPage(0);
    loadUsers();
  }

  function handleUpdated(user: ApiUser) {
    setModalOpen(false);
    setToast(user.fullName + " was updated.");
    loadUsers();
  }

  async function handleConfirm() {
    if (confirm === null) {
      return;
    }
    setWorking(true);
    setError("");
    try {
      if (confirm.kind === "reset") {
        const password = await resetAdminUserPassword(confirm.user.userId);
        setTempPassword({
          name: confirm.user.fullName,
          email: confirm.user.email,
          password: password,
        });
        setCopied(false);
      } else {
        const status = confirm.kind === "disable" ? "DISABLED" : "ACTIVE";
        await updateAdminUser(confirm.user.userId, { status: status });
        setToast(
          confirm.user.fullName +
            (status === "DISABLED" ? " was disabled." : " was enabled."),
        );
      }
      loadUsers();
    } catch (err) {
      setError(errorText(err));
    }
    setConfirm(null);
    setWorking(false);
  }

  async function copyPassword() {
    if (tempPassword === null) {
      return;
    }
    try {
      await navigator.clipboard.writeText(tempPassword.password);
      setCopied(true);
    } catch (err) {
      setCopied(false);
    }
  }

  function statusOf(user: ApiUser) {
    if (user.status === "DISABLED") {
      return { label: "Disabled", dot: "disabled" };
    }
    if (user.mustChangePassword) {
      return { label: "Invited", dot: "invited" };
    }
    return { label: "Active", dot: "active" };
  }

  let confirmTitle = "";
  let confirmText = "";
  if (confirm !== null) {
    if (confirm.kind === "reset") {
      confirmTitle = "Reset password";
      confirmText =
        "A new temporary password will be created for " +
        confirm.user.fullName +
        ". They will be signed out and must set a new password on next sign in.";
    } else if (confirm.kind === "disable") {
      confirmTitle = "Disable account";
      confirmText =
        confirm.user.fullName +
        " won't be able to sign in. No data is deleted, you can enable the account again later.";
    } else {
      confirmTitle = "Enable account";
      confirmText = confirm.user.fullName + " will be able to sign in again.";
    }
  }

  return (
    <div>
      <PageHead
        eyebrow="Admin · People"
        title="User Management"
        desc="Add students, doctors, and admins one by one or in bulk from Excel."
      >
        <button className="btn-primary" onClick={openCreate}>
          <Icon name="users" />
          Add user
        </button>
      </PageHead>

      {toast !== "" && (
        <div className="users-gap">
          <Toast text={toast} onClose={() => setToast("")} />
        </div>
      )}
      {error !== "" && <p className="msg-error users-gap">{error}</p>}

      {tempPassword !== null && (
        <div className="users-ok users-gap users-temp">
          <Icon name="check" />
          <span className="users-alert-text">
            <b>Temporary password for {tempPassword.name}</b>
            <span className="users-temp-sub">
              {tempPassword.email} · shown only once, give it to the user now.
            </span>
            <code className="users-code users-temp-code">
              {tempPassword.password}
            </code>
            <button className="users-copy" onClick={copyPassword}>
              {copied ? "Copied" : "Copy"}
            </button>
          </span>
          <button
            className="users-replace"
            onClick={() => setTempPassword(null)}
          >
            Done
          </button>
        </div>
      )}

      <section className="card users-import">
        <div className="users-import-head">
          <h2 className="users-h2">Import Users via Excel</h2>
          <p className="users-small">
            Columns: UniversityId, Email, FullName, FullNameAr, Role (STUDENT or
            DOCTOR). Nothing is saved until you confirm.
          </p>
          <button className="users-template" onClick={handleTemplate}>
            Download template
          </button>
        </div>

        <div className="users-import-body">
          {stage === "idle" && (
            <FileUpload
              accept=".xlsx"
              onFile={checkFile}
              disabled={checking || saving}
            />
          )}

          {stage === "checking" && (
            <p className="users-small">
              {checking ? "Checking " + (file ? file.name : "") + "…" : ""}
            </p>
          )}

          {stage === "errors" && result !== null && (
            <div>
              <div className="users-alert">
                <Icon name="alert" />
                <span className="users-alert-text">
                  <b>
                    {file ? file.name : "The file"} has {result.errorCount}{" "}
                    validation {result.errorCount === 1 ? "error" : "errors"}
                  </b>
                  <span className="users-alert-sub">
                    Fix the rows below in your spreadsheet and re-upload. No
                    users were saved.
                  </span>
                </span>
              </div>
              <h3 className="users-h3">Validation Errors</h3>
              <div className="table-wrap">
                <table className="table responsive-table">
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>Column</th>
                      <th>Code</th>
                      <th>Issue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.errors.map((row, index) => (
                      <tr key={index}>
                        <td data-label="Row" className="users-strong">
                          Row {row.rowNo}
                        </td>
                        <td data-label="Column" className="muted">
                          {row.column || "—"}
                        </td>
                        <td data-label="Code">
                          <code className="users-code">{row.code}</code>
                        </td>
                        <td data-label="Issue" className="users-issue">
                          {row.message}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="users-actions">
                <button className="btn-ghost" onClick={reset}>
                  Cancel
                </button>
                <button className="btn-primary" onClick={reset}>
                  <Icon name="refresh" />
                  Re-upload
                </button>
              </div>
            </div>
          )}

          {stage === "valid" && result !== null && (
            <div>
              <div className="users-ok">
                <Icon name="check" />
                <span className="users-alert-text">
                  <b>{file ? file.name : "The file"}</b> passed validation ·{" "}
                  {result.totalRows} rows ready
                </span>
                <button className="users-replace" onClick={reset}>
                  Replace file
                </button>
              </div>
              <h3 className="users-h3">Preview</h3>
              <div className="table-wrap">
                <table className="table responsive-table">
                  <thead>
                    <tr>
                      <th>New accounts</th>
                      <th>Name updates</th>
                      <th>Unchanged</th>
                      <th>Total rows</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td data-label="New accounts" className="users-strong">
                        {result.toCreate}
                      </td>
                      <td data-label="Name updates" className="users-strong">
                        {result.toUpdate}
                      </td>
                      <td data-label="Unchanged" className="muted">
                        {result.unchanged}
                      </td>
                      <td data-label="Total rows" className="muted">
                        {result.totalRows}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="users-actions">
                <button className="btn-ghost" onClick={reset}>
                  Cancel
                </button>
                <button
                  className="btn-primary"
                  disabled={saving}
                  onClick={handleSave}
                >
                  <Icon name="db" />
                  {saving ? "Saving users…" : "Save Users to Database"}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="users-directory">
        <h2 className="users-h2">
          Directory <span className="users-count">· {totalUsers} users</span>
        </h2>

        <div className="users-filters">
          <input
            className="input users-search"
            value={search}
            placeholder="Search name, email or university ID"
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input users-select"
            value={roleFilter}
            onChange={(e) => {
              setPage(0);
              setRoleFilter(e.target.value);
            }}
          >
            <option value="">All roles</option>
            <option value="STUDENT">Students</option>
            <option value="DOCTOR">Doctors</option>
            <option value="ADMIN">Admins</option>
          </select>
          <select
            className="input users-select"
            value={statusFilter}
            onChange={(e) => {
              setPage(0);
              setStatusFilter(e.target.value);
            }}
          >
            <option value="">Any status</option>
            <option value="ACTIVE">Active</option>
            <option value="DISABLED">Disabled</option>
          </select>
        </div>

        <div className="table-wrap users-table">
          <table className="table responsive-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>University ID</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Added</th>
                <th className="users-th-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 && (
                <tr>
                  <td colSpan={7} className="muted users-empty">
                    {loading ? "Loading users…" : "No users found."}
                  </td>
                </tr>
              )}
              {users.map((item) => {
                const status = statusOf(item);
                const isSelf = item.userId === currentUserId;
                return (
                  <tr key={item.userId}>
                    <td className="users-strong">
                      {item.fullName}
                      {item.fullNameAr && (
                        <span className="users-name-ar">{item.fullNameAr}</span>
                      )}
                    </td>
                    <td data-label="University ID" className="muted">
                      {item.universityId}
                    </td>
                    <td data-label="Email" className="muted">
                      {item.email}
                    </td>
                    <td data-label="Role">
                      {item.roles.map((role) => (
                        <span
                          key={role}
                          className={"users-role " + role.toLowerCase()}
                        >
                          {roleNames[role]}
                        </span>
                      ))}
                    </td>
                    <td data-label="Status" className="muted">
                      <span className={"users-dot " + status.dot} />
                      {status.label}
                    </td>
                    <td data-label="Added" className="subtle">
                      {shortDate(item.createdAt)}
                    </td>
                    <td className="users-row-actions">
                      <button
                        className="users-action"
                        onClick={() => openEdit(item)}
                      >
                        Edit
                      </button>
                      {item.roles.includes("STUDENT") && (
                        <button
                          className="users-action"
                          onClick={() => setProfileOf(item)}
                        >
                          Profile
                        </button>
                      )}
                      <button
                        className="users-action"
                        onClick={() =>
                          setConfirm({ kind: "reset", user: item })
                        }
                      >
                        Reset password
                      </button>
                      {!isSelf &&
                        (item.status === "ACTIVE" ? (
                          <button
                            className="users-action danger"
                            onClick={() =>
                              setConfirm({ kind: "disable", user: item })
                            }
                          >
                            Disable
                          </button>
                        ) : (
                          <button
                            className="users-action"
                            onClick={() =>
                              setConfirm({ kind: "enable", user: item })
                            }
                          >
                            Enable
                          </button>
                        ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="users-pager">
            <button
              className="btn-ghost btn-small"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </button>
            <span className="users-small users-pager-text">
              Page {page + 1} of {totalPages}
            </span>
            <button
              className="btn-ghost btn-small"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        )}
      </section>

      {modalOpen && (
        <AdminUserModal
          editing={editing}
          isSelf={editing !== null && editing.userId === currentUserId}
          onClose={() => setModalOpen(false)}
          onCreated={handleCreated}
          onUpdated={handleUpdated}
        />
      )}

      {profileOf !== null && (
        <StudentProfileModal
          student={profileOf}
          onClose={() => setProfileOf(null)}
          onSaved={(text) => {
            setProfileOf(null);
            setToast(text);
          }}
        />
      )}

      {confirm !== null && (
        <div>
          <div className="overlay" onClick={() => setConfirm(null)} />
          <div className="modal">
            <div className="modal-head">
              <h2 className="modal-title">{confirmTitle}</h2>
              <button
                type="button"
                className="modal-close"
                onClick={() => setConfirm(null)}
              >
                <Icon name="x" />
              </button>
            </div>
            <div className="modal-body">
              <p className="users-small">{confirmText}</p>
            </div>
            <div className="modal-foot">
              <button className="btn-ghost" onClick={() => setConfirm(null)}>
                Cancel
              </button>
              <button
                className="btn-primary"
                disabled={working}
                onClick={handleConfirm}
              >
                {working ? "Working…" : confirmTitle}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminUsers;

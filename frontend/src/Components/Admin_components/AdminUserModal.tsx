import { useState } from "react";
import Icon from "../Shared_components/Icon";
import Switch from "../Shared_components/Switch";
import {
  ApiRole,
  ApiUser,
  createAdminUser,
  errorText,
  updateAdminUser,
} from "../../backendApi";

const allRoles: { id: ApiRole; label: string }[] = [
  { id: "STUDENT", label: "Student" },
  { id: "DOCTOR", label: "Doctor" },
  { id: "ADMIN", label: "Admin" },
];

type AdminUserModalProps = {
  // null = create a new user, otherwise edit this one
  editing: ApiUser | null;
  isSelf: boolean;
  onClose: () => void;
  onCreated: (user: ApiUser, temporaryPassword: string) => void;
  onUpdated: (user: ApiUser) => void;
};

function AdminUserModal({
  editing,
  isSelf,
  onClose,
  onCreated,
  onUpdated,
}: AdminUserModalProps) {
  const [universityId, setUniversityId] = useState(
    editing ? editing.universityId : "",
  );
  const [email, setEmail] = useState(editing ? editing.email : "");
  const [fullName, setFullName] = useState(editing ? editing.fullName : "");
  const [fullNameAr, setFullNameAr] = useState(
    editing && editing.fullNameAr ? editing.fullNameAr : "",
  );
  const [roles, setRoles] = useState<ApiRole[]>(
    editing ? editing.roles : ["STUDENT"],
  );
  const [active, setActive] = useState(
    editing ? editing.status === "ACTIVE" : true,
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const emailBad = email !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const valid =
    universityId.trim() !== "" &&
    email.trim() !== "" &&
    !emailBad &&
    fullName.trim() !== "" &&
    roles.length > 0;

  function toggleRole(role: ApiRole) {
    if (roles.includes(role)) {
      setRoles(roles.filter((item) => item !== role));
    } else {
      setRoles([...roles, role]);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!valid) {
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (editing === null) {
        const result = await createAdminUser({
          universityId: universityId,
          email: email,
          fullName: fullName,
          fullNameAr: fullNameAr,
          roles: roles,
        });
        onCreated(result.user, result.temporaryPassword);
      } else {
        const updated = await updateAdminUser(editing.userId, {
          email: email.trim().toLowerCase(),
          fullName: fullName.trim(),
          fullNameAr: fullNameAr.trim(),
          roles: roles,
          status: active ? "ACTIVE" : "DISABLED",
        });
        onUpdated(updated);
      }
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="overlay" onClick={onClose} />
      <form className="modal users-modal" onSubmit={handleSubmit}>
        <div className="modal-head">
          <h2 className="modal-title">
            {editing === null ? "Add user" : "Edit user"}
          </h2>
          <p className="section-desc">
            {editing === null
              ? "The account gets a temporary password. The user must change it on first sign in."
              : "Change the name, email, roles or status. Disabling never deletes data."}
          </p>
          <button type="button" className="modal-close" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>
        <div className="modal-body">
          {error !== "" && <p className="msg-error users-modal-error">{error}</p>}

          <label className="field-label">University ID</label>
          <input
            className="input"
            value={universityId}
            placeholder="e.g. 20210345"
            disabled={editing !== null}
            onChange={(e) => setUniversityId(e.target.value)}
          />

          <label className="field-label users-field-gap">University Email</label>
          <input
            className={emailBad ? "input bad" : "input"}
            value={email}
            placeholder="name@sci.asu.edu.eg"
            onChange={(e) => setEmail(e.target.value)}
          />
          {emailBad && <p className="error-text">This is not a valid email.</p>}

          <label className="field-label users-field-gap">Full Name</label>
          <input
            className="input"
            value={fullName}
            placeholder="e.g. Eyad Shaham"
            onChange={(e) => setFullName(e.target.value)}
          />

          <label className="field-label users-field-gap">
            Arabic Name <span className="field-hint">Optional</span>
          </label>
          <input
            className="input"
            dir="rtl"
            value={fullNameAr}
            placeholder="إياد شحام"
            onChange={(e) => setFullNameAr(e.target.value)}
          />

          <label className="field-label users-field-gap">Roles</label>
          <div>
            {allRoles.map((role) => (
              <label key={role.id} className="users-role-check">
                <input
                  type="checkbox"
                  className="checkbox"
                  checked={roles.includes(role.id)}
                  onChange={() => toggleRole(role.id)}
                />
                {role.label}
              </label>
            ))}
          </div>
          {roles.length === 0 && (
            <p className="error-text">Choose at least one role.</p>
          )}

          {editing !== null && !isSelf && (
            <div className="users-active-box">
              <p className="users-active-title">Active</p>
              <p className="users-active-sub">
                A disabled user can't sign in
              </p>
              <span className="users-active-switch">
                <Switch on={active} onChange={setActive} />
              </span>
            </div>
          )}
        </div>
        <div className="modal-foot">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" disabled={!valid || saving}>
            {saving
              ? "Saving…"
              : editing === null
                ? "Create user"
                : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default AdminUserModal;

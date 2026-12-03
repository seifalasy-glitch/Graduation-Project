import { useState } from "react";
import "./Settings.css";
import "./Pages.css";
import Icon from "./Icon";
import { changePasswordRequest, updateUser } from "../../api";
import { User } from "../../types";
import { isStrongPassword, passwordRules } from "../../passwordRules";

type SettingsProps = {
  user: User;
  onUserChange: (user: User) => void;
};

const sections = [
  { id: "profile", label: "Profile & Account", icon: "users" },
  { id: "security", label: "Security", icon: "shield" },
];

function Settings({ user, onUserChange }: SettingsProps) {
  const [section, setSection] = useState("profile");

  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [profileMsg, setProfileMsg] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [show, setShow] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);


  // Profile is read-only (API contract decision): only an admin can save it.
  const isAdmin = user.role === "admin";

  const emailBad = !(
    email.includes("@") &&
    (email.endsWith(".edu") || email.endsWith(".edu.eg"))
  );

  const rules = [
    ...passwordRules(next),
    { label: "Different from current", pass: next !== "" && next !== current },
  ];
  const score = rules.filter((rule) => rule.pass).length;
  const passwordOk = isStrongPassword(next) && next !== current;

  let barColor = "#f79009";
  if (score >= 3) {
    barColor = "#7f56d9";
  }
  if (score === rules.length) {
    barColor = "#12b76a";
  }

  let initials = "";
  name.split(" ").forEach((word) => {
    if (initials.length < 2 && word !== "Dr." && word !== "Prof." && word) {
      initials = initials + word[0].toUpperCase();
    }
  });

  async function handleSaveProfile() {
    setSavingProfile(true);
    setProfileMsg("");
    try {
      const updated = await updateUser(user, { name: name, email: email });
      onUserChange(updated);
      setProfileMsg("Changes saved");
    } catch (err) {
      if (err instanceof Error) {
        setProfileMsg(err.message);
      }
    }
    setSavingProfile(false);
  }

  async function handleSavePassword() {
    setSavingPassword(true);
    setPasswordMsg("");
    setPasswordError("");
    try {
      const updated = await changePasswordRequest(user, current, next);
      onUserChange(updated);
      setPasswordMsg("Password updated");
      setCurrent("");
      setNext("");
    } catch (err) {
      if (err instanceof Error) {
        setPasswordError(err.message);
      }
    }
    setSavingPassword(false);
  }



  let roleLabel = "Admin";
  if (user.role === "doctor") {
    roleLabel = "Faculty";
  }
  if (user.role === "student") {
    roleLabel = "Student";
  }

  return (
    <div className="settings">
      <h1 className="page-title">Settings</h1>
      <p className="page-desc">
        Manage your account, security, and preferences.
      </p>

      <div className="settings-body">
        <ul className="settings-nav">
          {sections.map((item) => (
            <li key={item.id}>
              <button
                className={
                  section === item.id ? "settings-link active" : "settings-link"
                }
                onClick={() => setSection(item.id)}
              >
                <Icon name={item.icon} />
                <span className="settings-link-text">{item.label}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="settings-content">
          {section === "profile" && (
            <section className="card">
              <div className="settings-card-head">
                <h2 className="settings-card-title">Profile & Account</h2>
                <p className="settings-card-desc">
                  How you appear to classmates, students, and staff across
                  EduSync.
                </p>
              </div>
              <div className="settings-card-body">
                <div className="settings-two">
                  <div className="settings-col">
                    <label className="field-label">Full Name</label>
                    <input
                      className="input"
                      value={name}
                      readOnly={!isAdmin}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div className="settings-col right">
                    <label className="field-label">University Email</label>
                    <input
                      className={emailBad ? "input bad" : "input"}
                      value={email}
                      readOnly={!isAdmin}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                    {emailBad && (
                      <p className="error-text">
                        Use your university email address
                      </p>
                    )}
                  </div>
                </div>

                <p className="settings-meta">
                  <span className="settings-role">{roleLabel}</span>
                  {user.department} · {user.university_id}
                </p>
              </div>
              <div className="settings-card-foot">
                {profileMsg !== "" && (
                  <span
                    className={
                      profileMsg === "Changes saved"
                        ? "settings-saved"
                        : "settings-saved settings-failed"
                    }
                  >
                    {profileMsg}
                  </span>
                )}
                {isAdmin ? (
                  <button
                    className="btn-primary"
                    disabled={name.trim() === "" || emailBad || savingProfile}
                    onClick={handleSaveProfile}
                  >
                    {savingProfile ? "Saving…" : "Save Changes"}
                  </button>
                ) : (
                  <span className="settings-card-desc">
                    Your name and email are set by the admin. Ask the admin to
                    change them.
                  </span>
                )}
              </div>
            </section>
          )}

          {section === "security" && (
            <section className="card">
              <div className="settings-card-head">
                <h2 className="settings-card-title">Security</h2>
                <p className="settings-card-desc">
                  Change the password you use to sign in to EduSync.
                </p>
              </div>
              <div className="settings-card-body settings-narrow">
                <label className="field-label">Current Password</label>
                <input
                  className={passwordError !== "" ? "input bad" : "input"}
                  type={show ? "text" : "password"}
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                />
                {passwordError !== "" && (
                  <p className="error-text">{passwordError}</p>
                )}

                <label className="field-label settings-gap">
                  New Password
                  <button
                    type="button"
                    className="settings-show"
                    onClick={() => setShow(!show)}
                  >
                    {show ? "Hide" : "Show"}
                  </button>
                </label>
                <input
                  className="input"
                  type={show ? "text" : "password"}
                  value={next}
                  onChange={(e) => setNext(e.target.value)}
                />

                <div className="settings-bars">
                  {rules.map((rule, index) => (
                    <span
                      key={rule.label}
                      className="settings-bar"
                      style={{
                        backgroundColor: index < score ? barColor : "#f1f1ef",
                      }}
                    />
                  ))}
                </div>
                <ul className="settings-rules">
                  {rules.map((rule) => (
                    <li
                      key={rule.label}
                      className={
                        rule.pass ? "settings-rule pass" : "settings-rule"
                      }
                    >
                      {rule.pass ? "✓ " : "• "}
                      {rule.label}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="settings-card-foot">
                {passwordMsg !== "" && (
                  <span className="settings-saved">{passwordMsg}</span>
                )}
                <button
                  className="btn-primary"
                  disabled={current === "" || !passwordOk || savingPassword}
                  onClick={handleSavePassword}
                >
                  {savingPassword ? "Updating…" : "Update Password"}
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export default Settings;

import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import "./Login.css";
import "../Shared_components/Pages.css";
import { errorText, resetPassword } from "../../backendApi";
import { isStrongPassword, passwordRules } from "../../passwordRules";

// Opened from the emailed link: /reset-password?token=...
function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const mismatch = confirm.length > 0 && password !== confirm;
  const valid = isStrongPassword(password) && password === confirm;
  const rules = passwordRules(password);
  const strength =
    (rules.filter((rule) => rule.pass).length / rules.length) * 100;
  const missing = rules.filter((rule) => !rule.pass).map((rule) => rule.label);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!valid) {
      return;
    }
    setSaving(true);
    setError("");
    try {
      await resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(errorText(err));
    }
    setSaving(false);
  }

  return (
    <div className="login-page">
      <header className="login-header">
        <span className="login-logo-box">E</span>
        <span className="login-logo-text">EduSync</span>
      </header>

      <main className="login-main">
        <div className="login-card">
          {token === "" ? (
            <div>
              <h1 className="login-title">Invalid link</h1>
              <p className="login-subtitle">
                This reset link is missing its token. Ask for a new one from
                the Sign in page.
              </p>
              <button
                className="login-btn"
                type="button"
                onClick={() => navigate("/login")}
              >
                Back to Sign in
              </button>
            </div>
          ) : done ? (
            <div>
              <h1 className="login-title">Password changed</h1>
              <p className="login-subtitle">
                You can now sign in with your new password.
              </p>
              <button
                className="login-btn"
                type="button"
                onClick={() => navigate("/login")}
              >
                Go to Sign in
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <h1 className="login-title">Set New Password</h1>
              <p className="login-subtitle">
                Choose a new password for your EduSync account.
              </p>

              {error !== "" && <p className="login-error">{error}</p>}

              <label className="login-label">New Password</label>
              <input
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <div className="login-strength">
                <div
                  className="login-strength-fill"
                  style={{ width: strength + "%" }}
                />
              </div>
              <p className="login-small">
                {password === "" || missing.length === 0
                  ? "At least 8 characters with an uppercase letter, a lowercase letter, a number and a symbol"
                  : "Missing: " + missing.join(", ")}
              </p>

              <label className="login-label login-label-gap">
                Confirm Password
              </label>
              <input
                className={mismatch ? "input bad" : "input"}
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
              {mismatch && (
                <p className="login-small red">Passwords don't match.</p>
              )}

              <button
                className="login-btn"
                type="submit"
                disabled={!valid || saving}
              >
                {saving ? "Saving..." : "Save new password"}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}

export default ResetPassword;

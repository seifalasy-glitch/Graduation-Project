import { useState } from "react";
import { setFirstPassword } from "../../api";
import { User } from "../../types";
import { isStrongPassword, passwordRules } from "../../passwordRules";

type SetPasswordProps = {
  user: User;
  temporaryPassword: string;
  onDone: (user: User) => void;
};

function SetPassword({ user, temporaryPassword, onDone }: SetPasswordProps) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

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
      const updated = await setFirstPassword(user, temporaryPassword, password);
      onDone(updated);
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      }
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <span className="login-chip">First-time login</span>
      <h1 className="login-title login-title-gap">Set New Password</h1>
      <p className="login-subtitle">
        Replace your temporary password to continue.
      </p>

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

      <label className="login-label login-label-gap">Confirm Password</label>
      <input
        className={mismatch ? "input bad" : "input"}
        type="password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
      />
      {mismatch && <p className="login-small red">Passwords don't match.</p>}
      {error !== "" && <p className="login-error">{error}</p>}

      <button className="login-btn" type="submit" disabled={!valid || saving}>
        Update & Continue
      </button>
    </form>
  );
}

export default SetPassword;

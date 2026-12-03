import { useState } from "react";
import { forgotPassword, errorText } from "../../backendApi";

type ForgotPasswordProps = {
  startEmail: string;
  onBack: () => void;
};

// POST /auth/forgot-password always answers 202, even for an unknown email,
// so the screen shows the same message either way.
function ForgotPassword({ startEmail, onBack }: ForgotPasswordProps) {
  const [email, setEmail] = useState(startEmail);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (!email.includes("@")) {
      setError("Please enter your university email.");
      return;
    }
    setSending(true);
    try {
      await forgotPassword(email);
      setSent(true);
    } catch (err) {
      setError(errorText(err));
    }
    setSending(false);
  }

  if (sent) {
    return (
      <div>
        <h1 className="login-title">Check your email</h1>
        <p className="login-subtitle">
          If an account exists for {email.trim().toLowerCase()}, we sent a link
          to reset the password. The link works once and expires in 30
          minutes.
        </p>
        <button className="login-btn" type="button" onClick={onBack}>
          Back to Sign in
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <h1 className="login-title">Forgot password</h1>
      <p className="login-subtitle">
        Enter your university email and we'll send you a reset link.
      </p>

      {error !== "" && <p className="login-error">{error}</p>}

      <label className="login-label">University Email</label>
      <input
        className={error !== "" ? "input bad" : "input"}
        type="email"
        value={email}
        placeholder="name@sci.asu.edu.eg"
        onChange={(e) => setEmail(e.target.value)}
      />

      <button className="login-btn" type="submit" disabled={sending}>
        {sending ? "Sending..." : "Send reset link"}
      </button>

      <p className="login-hint">
        <button type="button" className="login-link" onClick={onBack}>
          Back to Sign in
        </button>
      </p>
    </form>
  );
}

export default ForgotPassword;

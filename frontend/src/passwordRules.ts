// Password rules from the API contract: 8+ characters with an uppercase letter,
// a lowercase letter, a digit and a symbol. The backend checks the same thing
// (WEAK_PASSWORD), this just shows the user what is missing before sending.
export function passwordRules(password: string) {
  return [
    { label: "8+ characters", pass: password.length >= 8 },
    { label: "An uppercase letter", pass: /[A-Z]/.test(password) },
    { label: "A lowercase letter", pass: /[a-z]/.test(password) },
    { label: "A number", pass: /[0-9]/.test(password) },
    { label: "A symbol (e.g. @ # !)", pass: /[^A-Za-z0-9]/.test(password) },
  ];
}

export function isStrongPassword(password: string) {
  return (
    password.length <= 72 &&
    passwordRules(password).every((rule) => rule.pass)
  );
}

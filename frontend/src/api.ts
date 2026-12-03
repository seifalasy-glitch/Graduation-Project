import { Role, User, UserRole } from "./types";
import {
  changePassword,
  errorText,
  login,
  toUser,
  updateAdminUser,
} from "./backendApi";

// Mock data (json-server). Every screen except Auth and Admin > Users still uses it.
export const API_URL = "http://localhost:3001";

export type UserRow = Omit<User, "role">;

export function addRole(row: UserRow, roles: UserRole[]) {
  let role: Role = "student";
  const found = roles.find((r) => r.user_id === row.id);
  if (found !== undefined) {
    role = found.role;
  }
  const user: User = { ...row, role: role };
  return user;
}

// Login, passwords and the logged-in user now go to the real backend (backendApi.ts).
// Errors are thrown as an Error with a sentence that can be shown on screen.

export async function loginRequest(email: string, password: string) {
  try {
    return await login(email, password);
  } catch (err) {
    throw new Error(errorText(err));
  }
}

export async function setFirstPassword(
  user: User,
  currentPassword: string,
  newPassword: string,
) {
  try {
    return await changePassword(currentPassword, newPassword, user.id);
  } catch (err) {
    throw new Error(errorText(err));
  }
}

export async function changePasswordRequest(
  user: User,
  oldPassword: string,
  newPassword: string,
) {
  try {
    return await changePassword(oldPassword, newPassword, user.id);
  } catch (err) {
    throw new Error(errorText(err));
  }
}

// The API contract has no "edit my own profile" endpoint yet, so only an
// admin can save here (through PATCH /admin/users/{id}).
export async function updateUser(
  user: User,
  changes: { name: string; email: string },
) {
  if (user.role !== "admin" || user.backend_id === undefined) {
    throw new Error("Only the admin can change your name or email.");
  }
  try {
    const updated = await updateAdminUser(user.backend_id, {
      fullName: changes.name.trim(),
      email: changes.email.trim().toLowerCase(),
    });
    return toUser(updated, user.id);
  } catch (err) {
    throw new Error(errorText(err));
  }
}

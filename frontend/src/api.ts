import { User } from "./types";
import {
  changePassword,
  errorText,
  login,
  toUser,
  updateAdminUser,
} from "./backendApi";

// Login, passwords and the logged-in user (the requests are in backendApi.ts).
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
    return await changePassword(currentPassword, newPassword);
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
    return await changePassword(oldPassword, newPassword);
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
  if (user.role !== "admin") {
    throw new Error("Only the admin can change your name or email.");
  }
  try {
    const updated = await updateAdminUser(user.id, {
      fullName: changes.name.trim(),
      email: changes.email.trim().toLowerCase(),
    });
    return toUser(updated);
  } catch (err) {
    throw new Error(errorText(err));
  }
}

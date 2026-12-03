import axios from "axios";
import { API_URL } from "./api";
import { Role, User, UserRole } from "./types";

// The real Spring Boot backend (port 8080).
// Screens whose backend part is ready use it; the parts the backend has not built yet
// (materials, grades, tickets, AI chat, audit logs) still read the mock data on port 3001.
// window.location.hostname lets a phone on the same Wi-Fi reach the backend on this laptop.
export const BACKEND_URL = "http://" + window.location.hostname + ":8080/api";

export type ApiRole = "STUDENT" | "DOCTOR" | "ADMIN";
export type ApiStatus = "ACTIVE" | "DISABLED";

export type ApiUser = {
  userId: number;
  universityId: string;
  email: string;
  fullName: string;
  fullNameAr: string | null;
  roles: ApiRole[];
  status: ApiStatus;
  mustChangePassword: boolean;
  createdAt: string;
};

type LoginResponse = {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  mustChangePassword: boolean;
  user: ApiUser;
};

export type UserPage = {
  items: ApiUser[];
  page: { page: number; size: number; totalItems: number; totalPages: number };
};

export type ImportRowError = {
  rowNo: number;
  column: string | null;
  code: string;
  message: string;
};

export type BulkImportResult = {
  mode: "PREVIEW" | "COMMIT";
  totalRows: number;
  toCreate: number;
  toUpdate: number;
  unchanged: number;
  errorCount: number;
  saved: boolean;
  errors: ImportRowError[];
};

export const backend = axios.create({ baseURL: BACKEND_URL });

let accessToken = "";
let onSessionEnd: () => void = () => {};

export function setSessionEndHandler(handler: () => void) {
  onSessionEnd = handler;
}

export function clearToken() {
  accessToken = "";
}

backend.interceptors.request.use((config) => {
  if (accessToken !== "") {
    config.headers.Authorization = "Bearer " + accessToken;
  }
  return config;
});

// A 401 on a request that carried a token means the session is over
// (TOKEN_EXPIRED, INVALID_TOKEN after a password change, or disabled account).
backend.interceptors.response.use(
  (response) => response,
  (error) => {
    const hadToken = accessToken !== "";
    if (hadToken && error.response && error.response.status === 401) {
      accessToken = "";
      onSessionEnd();
    }
    return Promise.reject(error);
  },
);

const friendlyMessages: Record<string, string> = {
  INVALID_CREDENTIALS: "Wrong email or password.",
  WRONG_PASSWORD: "The current password is wrong.",
  SAME_AS_OLD: "The new password must be different from the current one.",
  INVALID_OR_EXPIRED_TOKEN:
    "This reset link is invalid or has expired. Ask for a new one.",
  RATE_LIMIT_EXCEEDED: "Too many requests. Wait a few minutes and try again.",
  EMAIL_TAKEN: "This email already belongs to another account.",
  UNIVERSITY_ID_TAKEN: "This university ID already belongs to another account.",
  FORBIDDEN: "You don't have permission to do this.",
  INTERNAL_ERROR: "Something went wrong on the server. Try again.",
};

// Turns any backend error into one sentence to show on screen.
// We decide on `code` (from the API contract), not on axios' own message.
export function errorText(err: unknown) {
  if (axios.isAxiosError(err)) {
    if (!err.response) {
      return "Can't reach the backend. Is it running on port 8080?";
    }
    const data = err.response.data as { code?: string; message?: string };
    if (data && data.code && friendlyMessages[data.code]) {
      return friendlyMessages[data.code];
    }
    if (data && data.message) {
      return data.message;
    }
  }
  if (err instanceof Error) {
    return err.message;
  }
  return "Something went wrong. Try again.";
}

export function errorCode(err: unknown) {
  if (axios.isAxiosError(err) && err.response) {
    const data = err.response.data as { code?: string };
    if (data && data.code) {
      return data.code;
    }
  }
  return "";
}

function mainRole(roles: ApiRole[]): Role {
  if (roles.includes("ADMIN")) {
    return "admin";
  }
  if (roles.includes("DOCTOR")) {
    return "doctor";
  }
  return "student";
}

const departments: Record<Role, string> = {
  admin: "System administrator",
  doctor: "Faculty",
  student: "Student",
};

// Shapes a backend user like the User type the screens already use.
// `id` is the mock-data user the dashboards read from, `backend_id` is the real one.
export function toUser(apiUser: ApiUser, mockId: number | null): User {
  const role = mainRole(apiUser.roles);
  return {
    id: mockId !== null ? mockId : apiUser.userId,
    backend_id: apiUser.userId,
    university_id: apiUser.universityId,
    email: apiUser.email,
    created_at: apiUser.createdAt,
    role: role,
    name: apiUser.fullName,
    password: "",
    must_change_password: apiUser.mustChangePassword,
    department: departments[role],
    active: apiUser.status === "ACTIVE",
  };
}

// The doctor and student dashboards still run on the mock data, so the real
// account is linked to a mock user: same email if it exists, otherwise the
// first mock user with the same role. If json-server is off, nothing is linked.
async function findMockId(email: string, role: Role) {
  try {
    const byEmail = await axios.get<{ id: number }[]>(`${API_URL}/users`, {
      params: { email: email },
    });
    if (byEmail.data.length > 0) {
      return byEmail.data[0].id;
    }
    const byRole = await axios.get<UserRole[]>(`${API_URL}/user_roles`, {
      params: { role: role },
    });
    if (byRole.data.length > 0) {
      return byRole.data[0].user_id;
    }
  } catch (err) {
    return null;
  }
  return null;
}

export async function login(email: string, password: string) {
  const response = await backend.post<LoginResponse>("/auth/login", {
    email: email.trim().toLowerCase(),
    password: password,
  });
  accessToken = response.data.accessToken;
  const apiUser = response.data.user;
  const mockId = await findMockId(apiUser.email, mainRole(apiUser.roles));
  return toUser(apiUser, mockId);
}

// Used for the first-login screen and for Settings > Security.
// The backend cancels the old token, so we keep the new one it returns.
export async function changePassword(
  currentPassword: string,
  newPassword: string,
  mockId: number | null,
) {
  const response = await backend.post<LoginResponse>("/auth/change-password", {
    currentPassword: currentPassword,
    newPassword: newPassword,
  });
  accessToken = response.data.accessToken;
  return toUser(response.data.user, mockId);
}

export async function forgotPassword(email: string) {
  await backend.post("/auth/forgot-password", {
    email: email.trim().toLowerCase(),
  });
}

export async function resetPassword(token: string, newPassword: string) {
  await backend.post("/auth/reset-password", {
    token: token,
    newPassword: newPassword,
  });
}

export async function getAdminUsers(params: {
  q: string;
  role: string;
  status: string;
  page: number;
  size: number;
}) {
  const query: Record<string, string | number> = {
    page: params.page,
    size: params.size,
  };
  if (params.q.trim() !== "") {
    query.q = params.q.trim();
  }
  if (params.role !== "") {
    query.role = params.role;
  }
  if (params.status !== "") {
    query.status = params.status;
  }
  const response = await backend.get<UserPage>("/admin/users", {
    params: query,
  });
  return response.data;
}

export async function createAdminUser(body: {
  universityId: string;
  email: string;
  fullName: string;
  fullNameAr: string;
  roles: ApiRole[];
}) {
  const payload: Record<string, unknown> = {
    universityId: body.universityId.trim(),
    email: body.email.trim().toLowerCase(),
    fullName: body.fullName.trim(),
    roles: body.roles,
  };
  if (body.fullNameAr.trim() !== "") {
    payload.fullNameAr = body.fullNameAr.trim();
  }
  const response = await backend.post<{
    user: ApiUser;
    temporaryPassword: string;
  }>("/admin/users", payload);
  return response.data;
}

export async function updateAdminUser(
  userId: number,
  changes: {
    email?: string;
    fullName?: string;
    fullNameAr?: string;
    roles?: ApiRole[];
    status?: ApiStatus;
  },
) {
  const response = await backend.patch<ApiUser>(
    `/admin/users/${userId}`,
    changes,
  );
  return response.data;
}

export async function resetAdminUserPassword(userId: number) {
  const response = await backend.post<{ temporaryPassword: string }>(
    `/admin/users/${userId}/reset-password`,
  );
  return response.data.temporaryPassword;
}

export async function downloadUsersTemplate() {
  const response = await backend.get<Blob>("/admin/imports/users/template", {
    responseType: "blob",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(response.data);
  link.download = "users-template.xlsx";
  link.click();
  URL.revokeObjectURL(link.href);
}

export async function importUsers(file: File, mode: "PREVIEW" | "COMMIT") {
  const form = new FormData();
  form.append("file", file);
  form.append("mode", mode);
  const response = await backend.post<BulkImportResult>(
    "/admin/imports/users",
    form,
  );
  return response.data;
}

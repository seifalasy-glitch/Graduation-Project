export type Role = "admin" | "doctor" | "student";

export type User = {
  id: number;
  university_id: string;
  email: string;
  created_at: string;
  role: Role;
  name: string;
  must_change_password: boolean;
  department: string;
  active: boolean;
};

export type Course = {
  course_code: string;
  title: string;
};

export type CourseOffering = {
  id: number;
  capacity: number;
  emoji: string;
};

export type MenuItem = {
  id: string;
  label: string;
  icon: string;
};

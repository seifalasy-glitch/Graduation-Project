import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import "./App.css";
import { User } from "./types";
import Login from "./Components/Login_components/Login";
import ResetPassword from "./Components/Login_components/ResetPassword";
import {
  clearToken,
  setSessionEndHandler,
  hasSession,
  restoreSession,
  errorText,
} from "./backendApi";
import AdminDashboard from "./Components/Admin_components/AdminDashboard";
import DoctorDashboard from "./Components/Doctor_components/DoctorDashboard";
import StudentDashboard from "./Components/Student_components/StudentDashboard";

function App() {
  const [user, setUser] = useState<User | null>(null);
  const navigate = useNavigate();

  const [checking, setChecking] = useState(hasSession);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    if (!checking) return;
    if (window.location.pathname === "/reset-password") {
      clearToken();
      setChecking(false);
      return;
    }
    let cancelled = false;
    async function check() {
      try {
        const saved = await restoreSession();
        if (!cancelled) setUser(saved);
      } catch (err) {
        if (!cancelled && hasSession()) setProblem(errorText(err));
      } finally {
        if (!cancelled) setChecking(false);
      }
    }
    check();
    return () => {
      cancelled = true;
    };
  }, [checking]);

  function handleLogin(loggedIn: User) {
    setUser(loggedIn);
    navigate("/" + loggedIn.role);
  }

  function handleLogout() {
    clearToken();
    setUser(null);
    navigate("/login");
  }

  // When the backend answers 401 (token expired or cancelled), go back to login.
  useEffect(() => {
    setSessionEndHandler(() => {
      setUser(null);
      navigate("/login");
    });
  }, [navigate]);

  if (checking) return <p className="empty">Checking your session...</p>;
  if (problem)
    return (
      <main className="empty">
        <p role="alert">{problem}</p>
        <button
          className="btn-primary"
          onClick={() => {
            setProblem("");
            setChecking(true);
          }}
        >
          Retry
        </button>
        <button
          className="btn-ghost"
          onClick={() => {
            setProblem("");
            handleLogout();
          }}
        >
          Sign out
        </button>
      </main>
    );
  let homePage = "/login";
  if (user !== null) {
    homePage = "/" + user.role;
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={
          user === null ? (
            <Login onLogin={handleLogin} />
          ) : (
            <Navigate to={homePage} />
          )
        }
      />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route
        path="/admin/*"
        element={
          user !== null && user.role === "admin" ? (
            <AdminDashboard
              user={user}
              onUserChange={setUser}
              onLogout={handleLogout}
            />
          ) : (
            <Navigate to={homePage} />
          )
        }
      />
      <Route
        path="/doctor/*"
        element={
          user !== null && user.role === "doctor" ? (
            <DoctorDashboard
              user={user}
              onUserChange={setUser}
              onLogout={handleLogout}
            />
          ) : (
            <Navigate to={homePage} />
          )
        }
      />
      <Route
        path="/student/*"
        element={
          user !== null && user.role === "student" ? (
            <StudentDashboard
              user={user}
              onUserChange={setUser}
              onLogout={handleLogout}
            />
          ) : (
            <Navigate to={homePage} />
          )
        }
      />
      <Route path="*" element={<Navigate to={homePage} />} />
    </Routes>
  );
}

export default App;

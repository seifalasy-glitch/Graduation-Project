import { useEffect, useState } from "react";
import "./AdminHome.css";
import Icon from "../Shared_components/Icon";
import { getAuditEvents, getUsers } from "../../academicApi";
import { AdminStats, getAdminStats } from "../../backendAcademic";
import { errorText } from "../../backendApi";
import { AuditEvent, User } from "../../types";
import { greetingText, firstName, timeAgo } from "../../format";

type AdminHomeProps = {
  user: User;
  onNavigate: (page: string) => void;
};

type Stat = {
  label: string;
  value: number;
  delta: string;
  icon: string;
  breakdown: { label: string; value: number }[];
};

const barColors = ["#7f56d9", "#d6bbfb", "#ebe9fe"];

function AdminHome({ user, onNavigate }: AdminHomeProps) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  // Audit logs are not in the backend yet, so "Recent activity" still uses the mock data.
  const [users, setUsers] = useState<User[]>([]);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setStats(await getAdminStats());
      } catch (err) {
        setError(errorText(err));
      }
      try {
        setUsers(await getUsers());
        setEvents(await getAuditEvents());
      } catch (err) {
        setEvents([]);
      }
    }
    loadData();
  }, []);

  let termLine = "No term is running today";
  if (stats !== null && stats.currentTermLabel !== null) {
    termLine = stats.currentTermLabel;
  }

  const cards: Stat[] = [];
  if (stats !== null) {
    cards.push({
      label: "Total Active Users",
      value: stats.activeUsers,
      delta: "students, doctors and admins",
      icon: "users",
      breakdown: [
        { label: "Students", value: stats.students },
        { label: "Doctors", value: stats.doctors },
        { label: "Admins", value: stats.admins },
      ],
    });
    cards.push({
      label: "Current Term Courses",
      value: stats.currentTermOfferings,
      delta: termLine,
      icon: "book",
      breakdown: [{ label: "Offerings", value: stats.currentTermOfferings }],
    });
    cards.push({
      label: "Waiting for you",
      value: stats.pendingRegistrations + stats.openTickets,
      delta: stats.rooms + " rooms configured",
      icon: "check",
      breakdown: [
        { label: "Registrations", value: stats.pendingRegistrations },
        { label: "Open tickets", value: stats.openTickets },
      ],
    });
  }

  const actions = [
    {
      title: "Import Users",
      desc: "Bulk-create students and doctors from an Excel roster.",
      icon: "users",
      badge: "sheet",
      meta: stats !== null ? stats.activeUsers + " active users" : "",
      cta: "Upload file",
      page: "users",
    },
    {
      title: "Assign Enrollments",
      desc: "Enroll students in a course, manage its groups and doctors.",
      icon: "link",
      badge: "users",
      meta: stats !== null ? stats.currentTermOfferings + " courses this term" : "",
      cta: "Start assigning",
      page: "enrollments",
    },
    {
      title: "Registration Requests",
      desc: "Give the final acceptance to requests the advisors approved.",
      icon: "check",
      badge: "file",
      meta:
        stats !== null ? stats.pendingRegistrations + " requests waiting" : "",
      cta: "Review",
      page: "registrations",
    },
    {
      title: "Add New Room Profile",
      desc: "Register a room with its location and Wi-Fi network for attendance.",
      icon: "wifi",
      badge: "door",
      meta: stats !== null ? stats.rooms + " rooms configured" : "",
      cta: "Add room",
      page: "rooms",
    },
  ];

  function getActorName(actorId: number) {
    if (actorId === user.id) {
      return "You";
    }
    const actor = users.find((item) => item.id === actorId);
    if (actor === undefined) {
      return "System";
    }
    return actor.name;
  }

  return (
    <div>
      <p className="page-eyebrow">{termLine}</p>
      <h1 className="home-title">
        {greetingText()}, {firstName(user.name)}
      </h1>
      <p className="page-desc">
        Here's the state of your institution at a glance.
      </p>

      {error !== "" && <p className="msg-error">{error}</p>}

      <section className="home-stats">
        {cards.map((stat) => {
          let total = 0;
          stat.breakdown.forEach((part) => {
            total = total + part.value;
          });
          return (
            <div key={stat.label} className="card home-stat">
              <p className="home-stat-label">
                {stat.label}
                <span className="home-stat-icon">
                  <Icon name={stat.icon} />
                </span>
              </p>
              <p className="home-stat-value">{stat.value}</p>
              <p className="home-stat-delta">{stat.delta}</p>
              <div className="home-stat-bar">
                {stat.breakdown.map((part, index) => (
                  <span
                    key={part.label}
                    className="home-stat-part"
                    style={{
                      width:
                        total > 0 ? (part.value / total) * 100 + "%" : "0%",
                      backgroundColor: barColors[index],
                    }}
                  />
                ))}
              </div>
              <p className="home-stat-legend">
                {stat.breakdown.map((part) => (
                  <span key={part.label} className="home-stat-legend-item">
                    {part.label} <b>{part.value}</b>
                  </span>
                ))}
              </p>
            </div>
          );
        })}
      </section>

      <section className="home-section">
        <h2 className="section-title">System Management</h2>
        <p className="section-desc">
          Entry points for the core administrative workflows.
        </p>
        <div className="home-actions">
          {actions.map((action) => (
            <button
              key={action.title}
              className="card home-action"
              onClick={() => onNavigate(action.page)}
            >
              <span className="home-action-tile">
                <Icon name={action.icon} size={24} />
                <span className="home-action-badge">
                  <Icon name={action.badge} size={14} />
                </span>
              </span>
              <span className="home-action-arrow">
                <Icon name="arrow" size={20} />
              </span>
              <span className="home-action-title">{action.title}</span>
              <span className="home-action-desc">{action.desc}</span>
              <span className="home-action-foot">
                <span className="home-action-meta">{action.meta}</span>
                <span className="home-action-cta">{action.cta}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="home-section">
        <h2 className="home-activity-title">Recent admin activity</h2>
        <ul className="card home-activity">
          {events.slice(0, 4).map((event) => (
            <li key={event.id} className="home-activity-row">
              <span className="home-activity-dot" />
              <b>{getActorName(event.actor_user_id)}</b>{" "}
              <span className="home-activity-what">
                {event.action.toLowerCase()} · {event.target_label}
              </span>
              <span className="home-activity-when">
                {timeAgo(event.created_at)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default AdminHome;

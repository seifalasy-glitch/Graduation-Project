import { ReactNode, useEffect, useState, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";
import "./Sidebar.css";
import Icon from "./Icon";
import { MenuItem } from "../../types";

type SidebarProps = {
  variant: "admin" | "doctor" | "student";
  badge: string;
  sectionLabel?: string;
  items: MenuItem[];
  basePath: string;
  userName: string;
  userSub: string;
  onLogout: () => void;
  children?: ReactNode;
};

function getInitials(name: string) {
  const parts = name.split(" ");
  let text = "";
  parts.forEach((part) => {
    if (text.length < 2 && part !== "Dr.") {
      text = text + part[0];
    }
  });
  return text.toUpperCase();
}

function Sidebar({
  variant,
  badge,
  sectionLabel,
  items,
  basePath,
  userName,
  userSub,
  onLogout,
  children,
}: SidebarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, [location.key]);

  function getItemPath(id: string) {
    if (id === "home") {
      return basePath;
    }
    return basePath + "/" + id;
  }

  return (
    <aside
      className={"sidebar " + variant}
      onBlur={(event) => {
        if (
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget)
        )
          setMenuOpen(false);
      }}
      onKeyDown={(event) => {
        if (menuOpen && event.key === "Escape") {
          setMenuOpen(false);
          menuButton.current?.focus();
        }
      }}
    >
      <div className="side-logo">
        <span className="side-logo-box">E</span>
        <span className="side-logo-text">EduSync</span>
        <span className="side-badge">{badge}</span>
      </div>

      <button
        ref={menuButton}
        className="menu-toggle"
        type="button"
        aria-expanded={menuOpen}
        aria-controls="site-menu"
        onClick={() => setMenuOpen(!menuOpen)}
      >
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path
            d={menuOpen ? "M6 6L18 18M18 6L6 18" : "M3 5H21M3 12H21M3 19H21"}
          />
        </svg>
        {menuOpen ? "Close" : "Menu"}
      </button>
      {menuOpen && (
        <button
          className="menu-dismiss"
          aria-label="Close menu"
          tabIndex={-1}
          onClick={() => setMenuOpen(false)}
        />
      )}
      <nav
        id="site-menu"
        className={menuOpen ? "site-menu open" : "site-menu"}
        aria-label="Main"
      >
        {sectionLabel && <p className="side-section">{sectionLabel}</p>}

        <ul className="side-menu">
          {items.map((item) => (
            <li key={item.id}>
              <NavLink
                to={getItemPath(item.id)}
                onClick={() => setMenuOpen(false)}
                end={item.id === "home"}
                className={({ isActive }) =>
                  isActive ? "side-item active" : "side-item"
                }
              >
                <Icon name={item.icon} />
                <span className="side-item-label">{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>

        {children}

        <div className="side-footer">
          <span className="side-avatar">{getInitials(userName)}</span>
          <div className="side-user">
            <p className="side-user-name">{userName}</p>
            <p className="side-user-sub">{userSub}</p>
          </div>
          <button className="side-logout" onClick={onLogout}>
            <Icon name="logout" />
            <span className="side-item-label">Sign out</span>
          </button>
        </div>
      </nav>
    </aside>
  );
}

export default Sidebar;

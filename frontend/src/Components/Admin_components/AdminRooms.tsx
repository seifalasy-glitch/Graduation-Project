import { useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import "./AdminRooms.css";
import PageHead from "../Shared_components/PageHead";
import Icon from "../Shared_components/Icon";
import RoomForm, { RoomInput } from "./RoomForm";
import { addRoom, updateRoom, getRooms, Room } from "../../backendAcademic";
import { errorText } from "../../backendApi";

// Real backend: GET/POST/PATCH /rooms.

function AdminRooms() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [editing, setEditing] = useState<Room | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [banner, setBanner] = useState("");
  const location = useLocation();
  const [search, setSearch] = useState<string>(location.state?.filter || "");
  useEffect(() => {
    if (location.state?.filter) {
      setSearch(location.state.filter);
    }
  }, [location]);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadRooms() {
      try {
        setRooms(await getRooms());
      } catch (err) {
        setError(errorText(err));
      }
    }
    loadRooms();
  }, []);

  useEffect(() => {
    if (banner === "") {
      return;
    }
    const timer = setTimeout(() => setBanner(""), 4500);
    return () => clearTimeout(timer);
  }, [banner]);

  async function handleSave(room: RoomInput) {
    setError("");
    try {
      if (editing) {
        const saved = await updateRoom(editing.roomId, room);
        setRooms(
          rooms.map((item) => (item.roomId === saved.roomId ? saved : item)),
        );
        setBanner(saved.name + " updated");
      } else {
        const saved = await addRoom(room);
        setRooms([saved, ...rooms]);
        setBanner(saved.name + " added");
      }
      setShowForm(false);
      setEditing(null);
    } catch (err) {
      setError(errorText(err));
    }
  }

  function networkText(room: Room) {
    if (room.networkMode === "LOCAL_ROUTER") {
      return room.ssid !== null ? room.ssid : "";
    }
    return room.subnet !== null ? room.subnet : "";
  }

  const text = search.toLowerCase();
  const visible = rooms.filter((room) =>
    [room.roomCode, room.name, room.building, networkText(room)]
      .join(" ")
      .toLowerCase()
      .includes(text),
  );
  const routers = rooms.filter(
    (room) => room.networkMode === "LOCAL_ROUTER",
  ).length;

  const stats = [
    { label: "Active rooms", value: rooms.length },
    { label: "Local router", value: routers },
    { label: "Campus Wi-Fi", value: rooms.length - routers },
  ];

  return (
    <div>
      <PageHead
        eyebrow="Admin · Infrastructure"
        title="Rooms Setup"
        desc="Lecture halls and labs, with their capacity and network profile."
      >
        <button
          className="btn-primary"
          onClick={() => {
            setError("");
            setEditing(null);
            setShowForm(true);
          }}
        >
          + Add New Room Profile
        </button>
      </PageHead>

      {!showForm && error !== "" && <p className="msg-error">{error}</p>}

      {banner !== "" && (
        <div className="rooms-banner">
          <span className="rooms-banner-check">✓</span>
          <span className="rooms-banner-text">
            <b>{banner}</b>
          </span>
          <button className="toast-close" onClick={() => setBanner("")}>
            <Icon name="x" />
          </button>
        </div>
      )}

      <div className="rooms-stats">
        {stats.map((stat) => (
          <div key={stat.label} className="card rooms-stat">
            <p className="rooms-stat-label">{stat.label}</p>
            <p className="rooms-stat-value">{stat.value}</p>
          </div>
        ))}
      </div>

      <section className="rooms-section">
        <div className="rooms-section-head">
          <h2 className="rooms-h2">Active rooms</h2>
          <label className="rooms-filter">
            <Icon name="search" />
            <input
              className="rooms-filter-input"
              value={search}
              placeholder="Filter rooms"
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        </div>
        <div className="table-wrap rooms-table">
          <table className="table responsive-table">
            <thead>
              <tr>
                <th>Room</th>
                <th>Building</th>
                <th>Capacity</th>
                <th>Network mode</th>
                <th>Network</th>
                <th>Code</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((room) => (
                <tr
                  key={room.roomId}
                  className={banner === room.name ? "rooms-new" : ""}
                >
                  <td className="rooms-strong">{room.name}</td>
                  <td data-label="Building" className="muted">
                    {room.building}
                  </td>
                  <td data-label="Capacity" className="muted">
                    {room.capacity}
                  </td>
                  <td data-label="Network mode">
                    <span
                      className={
                        room.networkMode === "LOCAL_ROUTER"
                          ? "pill purple"
                          : "pill blue"
                      }
                    >
                      {room.networkMode === "LOCAL_ROUTER"
                        ? "Local Router"
                        : "Campus Wi-Fi"}
                    </span>
                  </td>
                  <td data-label="Network" className="rooms-network">
                    {networkText(room)}
                    {room.routerMac !== null && room.routerMac !== "" && (
                      <span className="rooms-mac">{room.routerMac}</span>
                    )}
                  </td>
                  <td data-label="Code" className="muted">
                    {room.roomCode}
                  </td>
                  <td>
                    <button
                      className="btn-ghost btn-small"
                      onClick={() => {
                        setError("");
                        setEditing(room);
                        setShowForm(true);
                      }}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty">
                    No rooms match "{search}".
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showForm && (
        <RoomForm
          room={editing}
          error={error}
          existing={rooms
            .filter((r) => r.roomId !== editing?.roomId)
            .map((room) => room.name.toLowerCase())}
          onClose={() => {
            setShowForm(false);
            setError("");
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

export default AdminRooms;

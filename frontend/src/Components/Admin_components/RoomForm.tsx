import { useState } from "react";
import Icon from "../Shared_components/Icon";
import { NetworkMode, Room } from "../../backendAcademic";

export type RoomInput = {
  roomCode: string;
  name: string;
  building: string;
  capacity: number;
  networkMode: NetworkMode;
  ssid: string;
  routerMac: string;
  subnet: string;
};

const subnets = [
  "CS-Labs · 10.12.3.0/24",
  "Engineering · 10.8.0.0/22",
  "Main-Halls · 10.1.0.0/22",
  "Humanities · 10.20.2.0/24",
  "Library · 10.30.0.0/23",
];

type RoomFormProps = {
  room: Room | null;
  error: string;
  existing: string[];
  onClose: () => void;
  onSave: (room: RoomInput) => Promise<void>;
};

function isMacAddress(text: string) {
  const parts = text.toUpperCase().split(":");
  if (parts.length !== 6) {
    return false;
  }
  return parts.every(
    (part) =>
      part.length === 2 &&
      "0123456789ABCDEF".includes(part[0]) &&
      "0123456789ABCDEF".includes(part[1]),
  );
}

function RoomForm({ room, error, existing, onClose, onSave }: RoomFormProps) {
  const [name, setName] = useState(room?.name || "");
  const [roomCode, setRoomCode] = useState(room?.roomCode || "");
  const [building, setBuilding] = useState(room?.building || "");
  const [capacity, setCapacity] = useState(room ? String(room.capacity) : "");
  const [mode, setMode] = useState(
    room?.networkMode === "CAMPUS_WIFI" ? "campus" : "router",
  );
  const [ssid, setSsid] = useState(room?.ssid || "");
  const [mac, setMac] = useState(room?.routerMac || "");
  const [subnet, setSubnet] = useState(room?.subnet || "");
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);

  const duplicate = existing.includes(name.trim().toLowerCase());
  const macBad = mac.length > 0 && !isMacAddress(mac);
  const seats = Number(capacity);
  const basicOk =
    name.trim() !== "" &&
    !duplicate &&
    roomCode.trim() !== "" &&
    building.trim() !== "" &&
    Number.isInteger(seats) &&
    seats > 0;
  let networkOk = subnet !== "";
  if (mode === "router") {
    networkOk = ssid.trim() !== "" && isMacAddress(mac);
  }

  async function handleSubmit() {
    setTouched(true);
    if (!basicOk || !networkOk) {
      return;
    }
    setSaving(true);
    // The backend wants only the subnet, e.g. "10.12.3.0/24".
    const parts = subnet.split("· ");
    await onSave({
      roomCode: roomCode.trim().toUpperCase(),
      name: name.trim(),
      building: building.trim(),
      capacity: seats,
      networkMode: mode === "router" ? "LOCAL_ROUTER" : "CAMPUS_WIFI",
      ssid: mode === "router" ? ssid.trim() : "",
      routerMac: mode === "router" ? mac.toUpperCase() : "",
      subnet: mode === "router" ? "" : parts[parts.length - 1],
    });
    setSaving(false);
  }

  return (
    <div>
      <div className="overlay" onClick={onClose} />
      <div className="drawer room-drawer">
        <div className="room-head">
          <p className="room-head-small">Rooms Setup</p>
          <h2 className="room-head-title">
            {room ? "Edit room" : "Add New Room Profile"}
          </h2>
          <button className="modal-close" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>

        <div className="room-body">
          <p className="room-label">Basic info</p>

          <label className="field-label room-gap">Room Name</label>
          <input
            className="input"
            value={name}
            placeholder="e.g., Hall C-110"
            onChange={(e) => setName(e.target.value)}
          />
          {touched && name.trim() === "" && (
            <p className="room-error">Room name is required.</p>
          )}
          {name !== "" && duplicate && (
            <p className="room-error">A room with this name already exists.</p>
          )}

          <label className="field-label room-gap">Room Code</label>
          <input
            className="input"
            value={roomCode}
            placeholder="e.g., C-110"
            onChange={(e) => setRoomCode(e.target.value)}
          />
          {touched && roomCode.trim() === "" && (
            <p className="room-error">Room code is required.</p>
          )}

          <div className="room-row room-gap">
            <div className="room-building">
              <label className="field-label">Building</label>
              <input
                className="input"
                value={building}
                placeholder="e.g., Engineering C"
                onChange={(e) => setBuilding(e.target.value)}
              />
              {touched && building.trim() === "" && (
                <p className="room-error">Building is required.</p>
              )}
            </div>
            <div className="room-capacity">
              <label className="field-label">Capacity</label>
              <input
                className="input"
                type="number"
                min={1}
                value={capacity}
                placeholder="Seats"
                onChange={(e) => setCapacity(e.target.value)}
              />
              {touched && !(seats > 0) && (
                <p className="room-error">Enter seats.</p>
              )}
            </div>
          </div>

          <p className="room-label room-section">Network Infrastructure Mode</p>
          <p className="room-desc">The network this room is connected to.</p>
          <div className="room-modes">
            <button
              type="button"
              className={mode === "router" ? "room-mode on" : "room-mode"}
              onClick={() => setMode("router")}
            >
              <span className="room-mode-icon">
                <Icon name="wifi" size={20} />
              </span>
              <span className="room-mode-text">
                <b>Local Router</b>
                <span>A dedicated access point installed in the room.</span>
              </span>
              <span className="room-radio">
                {mode === "router" && <span className="room-radio-dot" />}
              </span>
            </button>
            <button
              type="button"
              className={
                mode === "campus" ? "room-mode on right" : "room-mode right"
              }
              onClick={() => setMode("campus")}
            >
              <span className="room-mode-icon">
                <Icon name="wifi" size={20} />
              </span>
              <span className="room-mode-text">
                <b>Campus Wi-Fi</b>
                <span>Use a predefined subnet of the campus network.</span>
              </span>
              <span className="room-radio">
                {mode === "campus" && <span className="room-radio-dot" />}
              </span>
            </button>
          </div>

          <div className="room-network">
            {mode === "router" ? (
              <div>
                <label className="field-label">Local Router SSID</label>
                <input
                  className="input"
                  value={ssid}
                  placeholder="e.g., EDU-C110"
                  onChange={(e) => setSsid(e.target.value)}
                />
                {touched && ssid.trim() === "" && (
                  <p className="room-error">SSID is required.</p>
                )}
                <label className="field-label room-gap">
                  MAC Address
                  <span className="field-hint">Format AA:BB:CC:DD:EE:FF</span>
                </label>
                <input
                  className={macBad ? "input bad room-mono" : "input room-mono"}
                  value={mac}
                  placeholder="00:1A:2B:3C:4D:5E"
                  onChange={(e) => setMac(e.target.value)}
                />
                {macBad && (
                  <p className="room-error">Enter a valid MAC address.</p>
                )}
                {touched && mac === "" && (
                  <p className="room-error">MAC address is required.</p>
                )}
              </div>
            ) : (
              <div>
                <label className="field-label">
                  Select Predefined Campus Wi-Fi Subnet
                </label>
                <select
                  className={subnet === "" ? "input placeholder" : "input"}
                  value={subnet}
                  onChange={(e) => setSubnet(e.target.value)}
                >
                  <option value="">Choose a subnet…</option>
                  {room?.subnet && <option>{room.subnet}</option>}
                  {subnets.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
                {touched && subnet === "" && (
                  <p className="room-error">Select a subnet.</p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="room-foot">
          {error && (
            <p className="msg-error" role="alert">
              {error}
            </p>
          )}
          <button className="btn-ghost" disabled={saving} onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn-primary"
            disabled={saving}
            onClick={handleSubmit}
          >
            {saving ? "Saving…" : "✓ Save Configuration"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default RoomForm;

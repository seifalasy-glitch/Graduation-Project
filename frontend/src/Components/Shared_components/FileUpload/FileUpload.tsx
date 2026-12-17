import { useRef, useState } from "react";
import BasketballUpload from "./BasketballUpload";
import "./FileUpload.css";

type Props = { onFile: (file: File) => void | Promise<void>; accept?: string; disabled?: boolean };
export default function FileUpload({ onFile, accept = ".xlsx", disabled = false }: Props) {
  const [mode, setMode] = useState<"standard" | "basketball">("standard");
  const [selection, setSelection] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  async function deliver(value: File) {
    if (lock.current || disabled) return;
    lock.current = true; setBusy(true); setError("");
    try { await onFile(value); setFile(null); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not process file. Try again."); }
    finally { lock.current = false; setBusy(false); }
  }
  function pick(value?: File) {
    if (!value || disabled || lock.current) return;
    setError("");
    const allowed = accept.split(",").map(s => s.trim().toLowerCase());
    if (!allowed.some(s => s.startsWith(".") && value.name.toLowerCase().endsWith(s))) {
      setFile(null); setError(`Choose a supported Excel file (${accept}).`); return;
    }
    setSelection(n => n + 1);
    setFile(value);
    if (mode === "standard") void deliver(value);
  }
  return <div className="es-upload">
    <div className="es-upload-tabs" role="group" aria-label="Upload method">
      <button type="button" aria-pressed={mode === "standard"} disabled={busy || disabled} onClick={() => { setMode("standard"); setFile(null); setError(""); }}>↑ Standard Upload</button>
      <button type="button" aria-pressed={mode === "basketball"} disabled={busy || disabled} onClick={() => { setMode("basketball"); setFile(null); setError(""); }}>🏀 Basketball Upload</button>
    </div>
    <input ref={input} type="file" accept={accept} hidden disabled={busy || disabled} onChange={e => { pick(e.target.files?.[0]); e.target.value = ""; }} />
    {mode === "standard" ? <div className="es-upload-drop" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}>
      <button type="button" disabled={busy || disabled} onClick={() => input.current?.click()}>Browse Excel files</button><p>or drag and drop here · {accept}</p>
      {file && error && <button type="button" disabled={busy || disabled} onClick={() => void deliver(file)}>Retry</button>}
    </div> : <>
      <BasketballUpload key={selection} file={file} disabled={busy || disabled} onScore={() => { if (file) void deliver(file); }} />
      <div className="es-upload-footer"><button type="button" disabled={busy || disabled} onClick={() => input.current?.click()}>Choose Excel file</button><span>{file?.name || "No file selected"}</span></div>
    </>}
    {busy && <p role="status">Processing file…</p>}{error && <p role="alert" className="es-upload-error">{error}</p>}
  </div>;
}

import { useEffect, useRef, useState } from "react";
import "./BasketballUpload.css";
type Props = { file: File | null; disabled: boolean; onScore: () => void };
const W = 640, H = 330, X = 110, Y = 260, HX = 490, HY = 125, G = 520;
type Point = { x: number; y: number };
export default function BasketballUpload({ file, disabled, onScore }: Props) {
  const [pos, setPos] = useState<Point>({ x: X, y: Y });
  const [aim, setAim] = useState<Point | null>(null);
  const [phase, setPhase] = useState<"ready" | "flying" | "miss" | "score">("ready");
  const frame = useRef(0); const scoreTimer = useRef<ReturnType<typeof setTimeout> | null>(null); const svg = useRef<SVGSVGElement>(null);
  const pull = useRef<Point | null>(null); const flying = useRef(false);
  useEffect(() => () => { cancelAnimationFrame(frame.current); if (scoreTimer.current !== null) clearTimeout(scoreTimer.current); }, []);
  function reset() { cancelAnimationFrame(frame.current); flying.current = false; pull.current = null; setAim(null); setPos({ x: X, y: Y }); setPhase("ready"); }
  function velocity(p: Point) { return { x: (X-p.x)*5, y: (Y-p.y)*5 }; }
  function launch(v: Point) {
    if (!file || disabled || flying.current) return;
    flying.current = true; setAim(null); setPhase("flying");
    let start: number | undefined; let previous = Y;
    const tick = (now: number) => {
      if (start === undefined) start = now;
      const t = (now-start)/1000, x = X+v.x*t, y = Y+v.y*t+G*t*t/2;
      setPos({x,y});
      if (previous < HY && y >= HY && v.y+G*t > 0 && Math.abs(x-HX)<35) {
        flying.current=false; setPos({x:HX,y:HY+30}); setPhase("score"); scoreTimer.current = setTimeout(onScore, 850); return;
      }
      if (t>4 || x>W+40 || x< -40 || y>H+40) { flying.current=false; setPos({x:X,y:Y}); setPhase("miss"); return; }
      previous=y; frame.current=requestAnimationFrame(tick);
    }; frame.current=requestAnimationFrame(tick);
  }
  function point(e: React.PointerEvent<SVGSVGElement>) { const p=svg.current!.createSVGPoint(); p.x=e.clientX;p.y=e.clientY; const q=p.matrixTransform(svg.current!.getScreenCTM()!.inverse()); return {x:q.x,y:q.y}; }
  const v=aim ? velocity(aim) : null;
  return <div className="es-court">
    <div className="es-court-top"><span>🏀 SHOOT TO UPLOAD</span><span aria-live="polite">{phase === "score" ? "Nice shot!" : phase === "miss" ? "Try again!" : "Excel challenge"}</span></div>
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="es-court-svg" aria-label="Basketball shooting area"
      onPointerDown={e => { if (!file || disabled || flying.current || phase === "score") return; const p=point(e); if(Math.hypot(p.x-X,p.y-Y)>45)return; e.currentTarget.setPointerCapture(e.pointerId); pull.current=p;setAim(p); }}
      onPointerMove={e => { if(pull.current){const p=point(e);pull.current=p;setAim(p);} }}
      onPointerUp={() => {if(pull.current){const p=pull.current;pull.current=null;setAim(null);launch(velocity(p));}}} onPointerCancel={()=>{pull.current=null;setAim(null);}}>
      <path d="M0 290 H640 M0 330 L320 290 L640 330 M180 330 Q320 250 460 330" fill="none" stroke="#a5b4fc" strokeWidth="2" />
      {[0,1,2,3,4,5,6,7].map(i=><circle key={i} className="es-court-orb" style={{animationDelay:`${-i*.6}s`}} cx={40+i*80} cy={50+(i*37)%170} r={5+i%3*3} fill="white" opacity=".65"/>)}
      <path d="M535 120 V290" stroke="#a5b4fc" strokeWidth="8"/><rect x="435" y="45" width="110" height="77" rx="10" fill="#ffffffc9" stroke="#a5b4fc" strokeWidth="3"/><rect x="467" y="82" width="46" height="38" fill="none" stroke="#818cf8" strokeWidth="2"/>
      <g className={phase === "score" ? "es-net-hit" : ""}>{Array.from({length:8},(_,i)=><path key={i} d={`M${450+i*11} 125 L${470+i*5.7} 172`} stroke="#94a3b8" fill="none"/>)}{[137,149,161].map((y,i)=><ellipse key={y} cx="490" cy={y} rx={34-i*6} ry="5" fill="none" stroke="#94a3b8"/>)}</g><ellipse cx="490" cy="125" rx="40" ry="7" fill="none" stroke="#f97316" strokeWidth="5"/>
      {v && Array.from({length:25},(_,i)=>{const t=(i+1)*.065;return <circle key={i} cx={X+v.x*t} cy={Y+v.y*t+G*t*t/2} r="3" fill="#6941c6" opacity={1-i/26}/>;})}
      {phase !== "score" && <g transform={`translate(${pos.x} ${pos.y})`} opacity={file?1:.45}><g className={phase === "flying" ? "es-file-spin" : "es-file-float"}><rect x="-21" y="-27" width="42" height="54" rx="7" fill="white" stroke="#a5b4fc"/><rect x="-16" y="-2" width="32" height="19" rx="4" fill="#16834b"/><text x="0" y="11" textAnchor="middle" fontSize="11" fontWeight="bold" fill="white">XLSX</text><path d="M-12 -16 H12 M-12 -10 H7" stroke="#a5b4fc" strokeWidth="3"/></g></g>}
      {phase === "score" && <g>{Array.from({length:28},(_,i)=><rect key={i} className="es-confetti" style={{animationDelay:`${i%5*.04}s`,transformOrigin:`${HX} ${HY}px`}} x={HX-155+(i*47)%310} y={35+(i*29)%190} width="8" height="12" rx="2" fill={["#6941c6","#22c55e","#f59e0b","#ec4899"][i%4]}/>)}<text x="320" y="80" textAnchor="middle" fill="#6941c6" fontWeight="800" fontSize="28">NICE SHOT!</text></g>}
    </svg>
    <p className="es-court-hint">{!file ? "Choose an Excel file to play." : phase === "score" ? "Nice shot — checking the file next." : "Pull the file backwards, aim and release."}</p>
    <div className="es-court-actions"><button type="button" disabled={!file || disabled || phase === "flying" || phase === "score"} onClick={()=>{const t=1.55;launch({x:(HX-X)/t,y:(HY-Y-G*t*t/2)/t});}}>✨ Take the shot for me</button><button type="button" disabled={disabled || !file || phase === "score"} onClick={reset}>Reset</button></div>
  </div>;
}

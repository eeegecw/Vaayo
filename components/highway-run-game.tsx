"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

type Traffic = { x: number; y: number; lane: number; kind: "car" | "truck" | "van"; color: string; speed: number };
const W = 900, H = 600;
const laneX = [335, 450, 565];

export default function HighwayRunGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const keys = useRef({ left: false, right: false });
  const game = useRef({ playerX: 450, traffic: [] as Traffic[], distance: 0, spawn: 0, frame: 0, speed: 4, running: false, over: false });
  const [running, setRunning] = useState(false);
  const [over, setOver] = useState(false);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);

  useEffect(() => {
    setBest(Number(window.localStorage.getItem("vayo-highway-best") || 0));
    const down = (e: KeyboardEvent) => {
      if (["ArrowLeft", "ArrowRight", "a", "d", "A", "D", " "].includes(e.key)) e.preventDefault();
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") keys.current.left = true;
      if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") keys.current.right = true;
      if (e.key === " " && game.current.over) start();
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") keys.current.left = false;
      if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") keys.current.right = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  const start = useCallback(() => {
    game.current = { playerX: 450, traffic: [], distance: 0, spawn: 0, frame: 0, speed: 4, running: true, over: false };
    keys.current = { left: false, right: false };
    setScore(0); setOver(false); setRunning(true);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let raf = 0;
    const drawCar = (x: number, y: number, color: string, truck = false, player = false) => {
      const width = truck ? 64 : 48, height = truck ? 104 : 82;
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.fillRect(-width/2+5, -height/2+8, width, height);
      ctx.fillStyle = "#17151a"; ctx.fillRect(-width/2-5, -height/2+15, 9, 22); ctx.fillRect(width/2-4, -height/2+15, 9, 22); ctx.fillRect(-width/2-5, height/2-35, 9, 22); ctx.fillRect(width/2-4, height/2-35, 9, 22);
      ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(-width/2, -height/2, width, height, 11); ctx.fill();
      ctx.fillStyle = truck ? "#d8d3dc" : "#c8d9d5"; ctx.beginPath(); ctx.roundRect(-width/2+7, -height/2+13, width-14, height*.28, 6); ctx.fill();
      ctx.fillStyle = "#222b2d"; ctx.beginPath(); ctx.roundRect(-width/2+7, height*.02, width-14, height*.26, 5); ctx.fill();
      ctx.fillStyle = player ? "#d5ff70" : "#fff1c5"; ctx.fillRect(-width/2+5, -height/2+3, 10, 5); ctx.fillRect(width/2-15, -height/2+3, 10, 5);
      ctx.restore();
    };
    const loop = () => {
      const g = game.current;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#284b3b"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#303036"; ctx.fillRect(270, 0, 360, H);
      ctx.fillStyle = "#f2e8cf"; ctx.fillRect(263, 0, 7, H); ctx.fillRect(630, 0, 7, H);
      ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 4; ctx.setLineDash([34, 30]);
      const offset = (g.frame * (g.running ? g.speed : 2)) % 64;
      [390, 510].forEach(x => { ctx.beginPath(); ctx.moveTo(x, -64 + offset); ctx.lineTo(x, H); ctx.stroke(); });
      ctx.setLineDash([]);
      for (let i = 0; i < 16; i++) {
        const y = (i * 53 + offset * 1.8) % (H + 30) - 20;
        ctx.fillStyle = "#71906c"; ctx.beginPath(); ctx.arc(90 + (i%2)*65, y, 13, 0, Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.arc(740 + (i%2)*65, y+22, 14, 0, Math.PI*2); ctx.fill();
      }
      if (g.running) {
        g.frame++; g.distance += g.speed; g.speed = Math.min(8.5, 4 + g.distance / 4200);
        g.playerX += (keys.current.left ? -5.5 : 0) + (keys.current.right ? 5.5 : 0);
        g.playerX = Math.max(300, Math.min(600, g.playerX));
        g.spawn++;
        if (g.spawn > 96) {
          g.spawn = 0;
          // Only spawn into a lane with a generous entry gap. This prevents
          // traffic from stacking on top of itself and keeps routes readable.
          const openLanes = [0, 1, 2].filter(lane =>
            !g.traffic.some(t => t.lane === lane && t.y < 105)
          );
          if (openLanes.length) {
            const lane = openLanes[Math.floor(Math.random() * openLanes.length)];
            const kind = Math.random() > .82 ? "truck" : Math.random() > .52 ? "van" : "car";
            g.traffic.push({
              x: laneX[lane], y: -125, lane, kind,
              color: ["#c77d56","#8b9cae","#d5c66b","#9a80a8","#e5e0d7"][Math.floor(Math.random()*5)],
              speed: 1.5 + Math.random() * 1.5
            });
          }
        }
        g.traffic.forEach(t => t.y += g.speed - t.speed);
        g.traffic = g.traffic.filter(t => t.y < H + 100);
        for (const t of g.traffic) {
          const hit = Math.abs(t.x - g.playerX) < (t.kind === "truck" ? 43 : 36) && Math.abs(t.y - 490) < (t.kind === "truck" ? 68 : 58);
          if (hit) {
            g.running = false; g.over = true; setRunning(false); setOver(true);
            const finalScore = Math.floor(g.distance / 10);
            setScore(finalScore);
            const old = Number(window.localStorage.getItem("vayo-highway-best") || 0);
            if (finalScore > old) { window.localStorage.setItem("vayo-highway-best", String(finalScore)); setBest(finalScore); }
            break;
          }
        }
        if (g.frame % 8 === 0) setScore(Math.floor(g.distance / 10));
      }
      g.traffic.forEach(t => drawCar(t.x, t.y, t.color, t.kind === "truck"));
      drawCar(g.playerX, 490, "#557b53", false, true);
      ctx.fillStyle = "rgba(13,22,17,.72)"; ctx.fillRect(22, 20, 155, 55);
      ctx.fillStyle = "#d8f58a"; ctx.font = "bold 13px Arial"; ctx.fillText("DISTANCE", 38, 42);
      ctx.fillStyle = "#fff"; ctx.font = "bold 22px Arial"; ctx.fillText(String(Math.floor(g.distance/10))+" m", 38, 65);
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, []);

  const hold = (direction: "left" | "right", value: boolean) => { keys.current[direction] = value; };
  return <main className="highway-game-page">
    <header className="highway-game-header"><Link href="/" className="highway-game-brand">VAYO<span> / HIGHWAY RUN</span></Link><Link href="/" className="highway-home-link">← Back to VAYO</Link></header>
    <section className="highway-game-intro"><span>THE VAYO ARCADE</span><h1>Highway Run</h1><p>Own the road. Dodge the traffic. How far can you go?</p></section>
    <div className="highway-game-shell">
      <div className="highway-game-hud"><span>DISTANCE <b>{score} m</b></span><span>BEST <b>{best} m</b></span><span>CONTROLS <b>← → / A D</b></span></div>
      <div className="highway-canvas-wrap"><canvas ref={canvasRef} width={W} height={H} aria-label="Highway driving game. Use left and right arrow keys to avoid traffic."/>
        {!running && !over && <div className="highway-game-overlay"><span>READY WHEN YOU ARE</span><h2>Take the wheel.</h2><p>Steer around cars, vans and trucks. Don&apos;t get caught in traffic.</p><button onClick={start}>START DRIVING</button></div>}
        {over && <div className="highway-game-overlay"><span>TRIP OVER</span><h2>That was a close one.</h2><p>You travelled <b>{score} metres</b>. {score >= best ? "New personal best!" : "Think you can beat that?"}</p><button onClick={start}>DRIVE AGAIN</button></div>}
      </div>
      <div className="highway-touch-controls"><button onPointerDown={() => hold("left",true)} onPointerUp={() => hold("left",false)} onPointerLeave={() => hold("left",false)} onPointerCancel={() => hold("left",false)}>←</button><span>STEER</span><button onPointerDown={() => hold("right",true)} onPointerUp={() => hold("right",false)} onPointerLeave={() => hold("right",false)} onPointerCancel={() => hold("right",false)}>→</button></div>
    </div>
    <p className="highway-game-footnote">A little VAYO detour. Drive safe out there.</p>
  </main>;
}
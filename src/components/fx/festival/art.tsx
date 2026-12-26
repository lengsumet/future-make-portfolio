import type { CSSProperties, ReactNode } from "react";
import type { FestivalId } from "@/lib/festivals/calendar";

/**
 * The drawings behind each festival theme. Pure SVG, no state: FestivalScene
 * decides where they go. Colours are the festival's own, not theme tokens,
 * because these only ever show inside that theme.
 *
 * `left` / `right` stand on the bottom edge of a 360 x 460 box. `swag` is one
 * 160-wide length of the garland along the top; its string dips from y 6 at
 * both ends to y 26 in the middle, and `i` lets neighbours differ.
 */
interface Art {
  left: ReactNode;
  right: ReactNode;
  /** Drawn in the sky, 200 x 200, top right. */
  sky?: ReactNode;
  swag: (i: number) => ReactNode;
  /** The line of the ground on a 1440 x 160 box, back to front. */
  ground: { d: string; fill: string }[];
  /** What drifts through the page. */
  bits: { path: string; color: string; line?: boolean; big?: boolean }[];
  rise?: boolean;
  /** Degrees a piece turns by the middle of its fall. */
  turn: number;
}

const delay = (s: number): CSSProperties => ({ animationDelay: `${-s}s` });
const HILLS_BACK = "M0 70 Q200 0 460 58 T940 48 T1440 40 V160 H0Z";
const HILLS_FRONT = "M0 104 Q260 44 560 92 T1100 88 T1440 76 V160 H0Z";
const WAVES_BACK = "M0 60 q45 -34 90 0 t90 0 90 0 90 0 90 0 90 0 90 0 90 0 90 0 90 0 90 0 90 0 90 0 90 0 90 0 90 0 V160 H0Z";
const WAVES_FRONT = "M0 92 q60 -36 120 0 t120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 V160 H0Z";

const HEART = "M0 10C-13 1-13-10-6-11-3-11.5-1-10 0-7 1-10 3-11.5 6-11 13-10 13 1 0 10Z";
const STAR = "M0-10 2.6-3.2 9.8-3 4 1.4 6 8.4 0 4.4-6 8.4-4 1.4-9.8-3-2.6-3.2Z";

/** A thing on a thread, swinging from (x, y). */
function Hang({ x, y, drop = 0, i = 0, thread = "#ffffff80", children }: { x: number; y: number; drop?: number; i?: number; thread?: string; children: ReactNode }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="festival-swing" style={delay(i * 0.7)}>
        {drop > 0 && <path d={`M0 0V${drop}`} stroke={thread} strokeWidth="1.2" />}
        <g transform={`translate(0 ${drop})`}>{children}</g>
      </g>
    </g>
  );
}
const Cord = ({ color }: { color: string }) => <path d="M0 6Q80 46 160 6" fill="none" stroke={color} strokeWidth="2" />;

/* ── Christmas ── */
function Pine({ x, s = 1, dark = false, lit = false }: { x: number; s?: number; dark?: boolean; lit?: boolean }) {
  const green = dark ? "#0E5B3E" : "#17804F";
  const balls = [[-22, -138, "#FF4D57"], [16, -120, "#FFD166"], [-34, -84, "#5CC8FF"], [6, -76, "#FF4D57"], [38, -66, "#FFD166"], [-52, -22, "#FFD166"], [-14, -34, "#FF4D57"], [24, -18, "#5CC8FF"], [56, -14, "#FF4D57"]] as const;
  return (
    <g transform={`translate(${x} 446) scale(${s})`}>
      <rect x="-10" y="-4" width="20" height="24" fill="#5B3A24" />
      <path d="M0-115 84 0Q0 22-84 0Z" fill={green} />
      <path d="M0-172 66-66Q0-46-66-66Z" fill={green} />
      <path d="M0-218 46-126Q0-110-46-126Z" fill={green} />
      <path d="M-46-126Q0-110 46-126L36-146Q20-134 8-142-8-132-20-142-28-134-37-144ZM-66-66Q0-46 66-66L54-85Q34-70 16-82-6-68-22-82-38-70-54-85ZM-84 0Q0 22 84 0L70-19Q46-2 24-16-2 2-26-16-46-2-70-19Z" fill="#F4FBFF" opacity="0.92" />
      {lit && balls.map(([cx, cy, c], i) => <circle key={i} cx={cx} cy={cy} r="6.5" fill={c} className="festival-blink" style={delay(i * 0.45)} />)}
      {lit && <path d={STAR} transform="translate(0 -224) scale(2)" fill="#FFD84D" />}
    </g>
  );
}
const Gift = ({ x, w, h, box, bow }: { x: number; w: number; h: number; box: string; bow: string }) => (
  <g transform={`translate(${x} ${452 - h})`}>
    <rect width={w} height={h} rx="4" fill={box} />
    <rect x={w / 2 - 6} width="12" height={h} fill={bow} />
    <rect x="-4" width={w + 8} height="15" rx="4" fill={box} />
    <rect x={w / 2 - 6} width="12" height="15" fill={bow} />
    <path d={`M${w / 2} 0q-26-24-28-6 2 10 28 6 26 4 28-6-2-18-28 6Z`} fill={bow} />
  </g>
);
const Snowman = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 452)`}>
    <path d="M-42-98-84-132M-74-124l-16 2M42-98l40-30M74-122l2-16" stroke="#6B4630" strokeWidth="6" strokeLinecap="round" />
    <circle cy="-46" r="54" fill="#F7FCFF" />
    <circle cy="-116" r="40" fill="#F7FCFF" />
    <circle cy="-172" r="30" fill="#F7FCFF" />
    <path d="M-28-150Q0-132 28-150L30-138Q0-120-30-138ZM12-136l20 40-18 4-14-38Z" fill="#E3343F" />
    <path d="M-25-190H25V-240H-25ZM-38-190H38V-182H-38Z" fill="#1D2B33" />
    <path d="M-25-202H25V-192H-25Z" fill="#E3343F" />
    <circle cx="-10" cy="-176" r="4" fill="#1D2B33" /><circle cx="12" cy="-176" r="4" fill="#1D2B33" />
    <path d="M0-168 30-162 0-158Z" fill="#FF8A2B" />
    <circle cy="-116" r="4.5" fill="#1D2B33" /><circle cy="-98" r="4.5" fill="#1D2B33" />
  </g>
);

/* ── New Year ── */
const Tower = ({ x, w, h, c, top }: { x: number; w: number; h: number; c: string; top?: "spire" | "slope" }) => (
  <g transform={`translate(${x} ${460 - h})`}>
    {top === "spire" && <path d={`M${w / 2}-60V0M${w / 2 - 12} 0 ${w / 2}-26 ${w / 2 + 12} 0Z`} stroke={c} strokeWidth="4" fill={c} />}
    <path d={top === "slope" ? `M0 0 ${w}-34V${h}H0Z` : `M0 0H${w}V${h}H0Z`} fill={c} />
    {Array.from({ length: Math.floor(w / 18) * Math.floor(h / 24) }, (_, i) => {
      const cols = Math.floor(w / 18);
      if ((i * 7 + x) % 5 < 2) return null;
      return <rect key={i} x={8 + (i % cols) * 18} y={12 + Math.floor(i / cols) * 24} width="8" height="12" rx="1" fill="#FFDF8A" opacity={(i * 3) % 4 ? 0.9 : 0.4} />;
    })}
  </g>
);
export function Firework({ x, y, r, c, at }: { x: number; y: number; r: number; c: string; at: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="festival-burst" style={delay(at)}>
        {Array.from({ length: 14 }, (_, i) => (
          <g key={i} transform={`rotate(${(i * 360) / 14})`}>
            <path d={`M0 ${-r * 0.35}V${-r * 0.85}`} stroke={c} strokeWidth="3.5" strokeLinecap="round" />
            <circle cy={-r} r="4" fill={i % 2 ? "#fff" : c} />
          </g>
        ))}
      </g>
    </g>
  );
}

/* ── Chinese New Year ── */
const Lantern = ({ s = 1 }: { s?: number }) => (
  <g transform={`scale(${s})`}>
    <circle cy="28" r="40" fill="#FFB347" opacity="0.18" />
    <rect x="-12" y="0" width="24" height="7" rx="2" fill="#FFD15C" />
    <ellipse cy="28" rx="29" ry="22" fill="#F0291F" />
    <path d="M0 6V50M-15 9Q-24 28-15 47M15 9Q24 28 15 47" stroke="#FFD15C" strokeWidth="1.8" fill="none" />
    <rect x="-12" y="49" width="24" height="7" rx="2" fill="#FFD15C" />
    <path d="M0 56V66M-6 66H6L8 92H-8Z" fill="#FFD15C" stroke="#FFD15C" />
  </g>
);
const Roof = ({ y, w }: { y: number; w: number }) => (
  <path d={`M${-w} ${y}Q${-w * 0.6} ${y - 8} ${-w * 0.45} ${y - 38}H${w * 0.45}Q${w * 0.6} ${y - 8} ${w} ${y}L${w - 4} ${y + 9}H${-w + 4}Z`} fill="#FFC23D" stroke="#B3150F" strokeWidth="3" />
);
const Pagoda = ({ x, s = 1 }: { x: number; s?: number }) => (
  <g transform={`translate(${x} 460) scale(${s})`}>
    <path d="M0-392V-340" stroke="#FFC23D" strokeWidth="6" /><circle cy="-392" r="8" fill="#FFC23D" />
    {[[-300, 40, 62], [-206, 56, 86], [-104, 72, 112]].map(([y, half, roof], i) => (
      <g key={i}>
        <rect x={-half} y={y} width={half * 2} height={i === 2 ? 104 : 62} fill="#D21F18" />
        {[-0.62, 0, 0.62].map((k) => <rect key={k} x={half * k - 9} y={y + 18} width="18" height="30" rx="9" fill="#FFE29A" />)}
        <Roof y={y} w={roof} />
      </g>
    ))}
    <path d="M-20 0V-34Q0-56 20-34V0Z" fill="#6E0C0A" />
  </g>
);
const Cloud = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke="#FFC23D" strokeWidth="5" strokeLinecap="round">
    <path d="M-70 20H70M-50 20q-26-4-20-24 8-18 28-8 4-28 34-26 28 2 28 28 20-8 28 8 4 18-18 22M-14 4q-4-16 10-16 12 2 8 14" />
  </g>
);
const Crackers = ({ x, n }: { x: number; n: number }) => (
  <g transform={`translate(${x} 60)`}>
    <g className="festival-swing">
      <path d={`M0-60V${n * 26}`} stroke="#FFC23D" strokeWidth="3" />
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(0 ${i * 26})`}>
          <g transform="rotate(28)"><rect x="-26" y="0" width="24" height="12" rx="3" fill="#F0291F" /><rect x="-26" y="0" width="5" height="12" fill="#FFC23D" /></g>
          <g transform="rotate(-28)"><rect x="2" y="0" width="24" height="12" rx="3" fill="#F0291F" /><rect x="21" y="0" width="5" height="12" fill="#FFC23D" /></g>
        </g>
      ))}
      <path d={STAR} transform={`translate(0 ${n * 26 + 14}) scale(2.2)`} fill="#FFE27A" className="festival-blink" />
    </g>
  </g>
);
const Ingot = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cy="-22" rx="26" ry="18" fill="#FFE27A" />
    <path d="M-58-26Q-30-8 0-8T58-26Q50 14 28 16H-28Q-50 14-58-26Z" fill="#FFC023" />
  </g>
);

/* ── Valentine ── */
const HeartBalloon = ({ x, y, s, c, i }: { x: number; y: number; s: number; c: string; i: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <g className="festival-bob" style={delay(i * 0.8)}>
      <path d={`M0 ${s * 10}Q${i % 2 ? 16 : -16} ${s * 10 + 70} 0 ${460 - y}`} stroke="#FFD6E4" strokeWidth="1.5" fill="none" opacity="0.7" />
      <path d={HEART} transform={`scale(${s})`} fill={c} />
      <ellipse cx={-s * 5.5} cy={-s * 6} rx={s * 1.7} ry={s * 2.6} fill="#fff" opacity="0.5" transform={`rotate(35 ${-s * 5.5} ${-s * 6})`} />
    </g>
  </g>
);

/* ── Songkran ── */
const Flower = ({ x, y, s = 1, c = "#FFFDF2" }: { x: number; y: number; s?: number; c?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {[0, 72, 144, 216, 288].map((a) => <path key={a} d="M0 0Q-11-10-5-21 6-24 8-11 7-4 0 0Z" fill={c} transform={`rotate(${a})`} />)}
    <circle r="5" fill="#FFC928" />
  </g>
);
const Elephant = () => (
  <g transform="translate(20 0)">
    {/* water from the trunk */}
    <g className="festival-bob">
      <path d="M262 214Q276 120 206 92M266 214Q300 120 336 96M264 210Q276 110 268 60" stroke="#BDF1FF" strokeWidth="7" strokeLinecap="round" strokeDasharray="2 17" fill="none" />
      <path d="M262 214Q262 140 234 74M268 214Q300 150 316 140" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeDasharray="1 21" fill="none" />
    </g>
    <path d="M26 330Q4 350 14 392" stroke="#6F8FB8" strokeWidth="8" strokeLinecap="round" fill="none" />
    <path d="M40 456V350Q40 270 126 270T214 350V456H176V404Q126 420 82 404V456Z" fill="#7FA3CC" />
    <path d="M214 330Q250 336 252 290T262 226" stroke="#7FA3CC" strokeWidth="26" strokeLinecap="round" fill="none" />
    <circle cx="190" cy="300" r="52" fill="#8DB2DA" />
    <path d="M176 262Q120 250 118 310 122 356 172 346 190 306 176 262Z" fill="#6F8FB8" />
    <path d="M168 276Q136 272 134 310 138 338 164 334 176 306 168 276Z" fill="#F5A9BF" />
    <circle cx="212" cy="290" r="6" fill="#14263D" /><circle cx="214" cy="288" r="2" fill="#fff" />
    <path d="M222 330q18 14 28 2" stroke="#fff" strokeWidth="8" strokeLinecap="round" fill="none" />
    {/* saddle cloth and a flower garland */}
    <path d="M72 284Q126 254 176 344L160 366Q116 382 70 362Z" fill="#E8386D" />
    <path d="M70 352Q116 372 164 356" stroke="#FFD23F" strokeWidth="8" fill="none" />
    <path d={STAR} transform="translate(116 322) scale(1.8)" fill="#FFD23F" />
    <Flower x={176} y={250} s={1.1} /><Flower x={200} y={246} s={0.9} c="#FFD1E0" /><Flower x={154} y={258} s={0.8} c="#FFD1E0" />
  </g>
);
const Chedi = ({ x, s, c }: { x: number; s: number; c: string }) => (
  <path transform={`translate(${x} 460) scale(${s})`} fill={c} d="M0-300 5-190Q8-170 18-164L20-150Q46-128 50-86H62V-62H78V-38H94V0H-94V-38H-78V-62H-62V-86H-50Q-46-128-20-150L-18-164Q-8-170-5-190Z" />
);

/* ── Loy Krathong ── */
const Krathong = ({ x, y, s = 1, i = 0 }: { x: number; y: number; s?: number; i?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <g className="festival-bob" style={delay(i * 1.1)}>
      <circle cy="-62" r="46" fill="#FFB84D" opacity="0.22" />
      <path d="M-14-30V-78M14-30V-74" stroke="#C98A5A" strokeWidth="2.5" />
      <circle cx="-14" cy="-79" r="2.5" fill="#FF6B3D" /><circle cx="14" cy="-75" r="2.5" fill="#FF6B3D" />
      <rect x="-4" y="-62" width="8" height="34" fill="#FFF3D6" />
      <path d="M0-84Q9-70 0-62-9-70 0-84Z" fill="#FFC93D" className="festival-blink" />
      {[-60, -34, 34, 60, -12, 12].map((a) => <path key={a} d="M0-22Q-13-42 0-58 13-42 0-22Z" fill={Math.abs(a) > 40 ? "#F078B4" : "#FFA9D2"} transform={`rotate(${a} 0 -18)`} />)}
      {[-54, -36, -18, 0, 18, 36, 54].map((d) => <path key={d} d={`M${d - 11} 2 ${d}-30 ${d + 11} 2Z`} fill={d % 36 ? "#2F9E5B" : "#48C078"} />)}
      <path d="M-64-2H64Q56 22 30 24H-30Q-56 22-64-2Z" fill="#1F7A45" />
      <ellipse cy="30" rx="78" ry="7" fill="#FFCF7A" opacity="0.35" />
    </g>
  </g>
);
const PaperLantern = ({ c }: { c: string }) => (
  <g>
    <circle cy="26" r="36" fill="#FFC46B" opacity="0.2" />
    <path d="M-10 0H10L24 18V34L10 52H-10L-24 34V18Z" fill={c} />
    <path d="M-10 0 0 52 10 0M-24 18H24M-24 34H24" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.5" fill="none" />
    <path d="M-7 52-9 88M0 52V94M7 52 9 88" stroke={c} strokeWidth="4" />
  </g>
);

/* ── Halloween ── */
const Pumpkin = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-4-62Q-6-82 10-86L14-78Q4-74 6-60Z" fill="#4E8B3A" />
    <ellipse cx="-30" cy="-30" rx="26" ry="31" fill="#E56A0C" /><ellipse cx="30" cy="-30" rx="26" ry="31" fill="#E56A0C" />
    <ellipse cy="-30" rx="30" ry="34" fill="#FF861F" />
    <g fill="#FFE66B" className="festival-blink"><path d="M-30-34-18-50-8-34ZM30-34 18-50 8-34ZM-5-26 0-34 5-26ZM-34-20Q0-8 34-20 24 0 12-2L8-9 2 0-6-1-10-9-16-3Q-28-4-34-20Z" /></g>
  </g>
);
const Ghost = () => (
  <g>
    <path d="M-20 50V22Q-20-2 0-2T20 22V50L13 43 7 50 0 43-7 50-13 43Z" fill="#F7F1FF" />
    <ellipse cx="-7" cy="20" rx="3" ry="4.5" fill="#2A1240" /><ellipse cx="7" cy="20" rx="3" ry="4.5" fill="#2A1240" /><ellipse cy="31" rx="3.5" ry="4.5" fill="#2A1240" />
  </g>
);

const PENNANTS = ["#FF4F87", "#FFD23F", "#3EE08F", "#FFFFFF", "#FF8A3D"];
const pennants = (colors: string[], i: number, label?: string) =>
  [0.1, 0.3, 0.5, 0.7, 0.9].map((t, k) => (
    <Hang key={k} x={160 * t} y={6 + 80 * t * (1 - t)} i={k + i}>
      <path d="M-14-1H14L0 34Z" fill={colors[(k + i) % colors.length]} />
      {label && <path d={STAR} transform="translate(0 9) scale(0.55)" fill={label} />}
    </Hang>
  ));

const DISC = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z";
const SPARK = "M12 1c1 7 4 10 11 11-7 1-10 4-11 11-1-7-4-10-11-11 7-1 10-4 11-11Z";
const FLAKE = "M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5";
const RIBBON = "M8 2h8v20H8Z";
const HEART24 = "M12 21S4 15.7 4 10a4.4 4.4 0 0 1 8-2.6A4.4 4.4 0 0 1 20 10c0 5.7-8 11-8 11Z";
const DROP = "M12 2s7 8.5 7 13a7 7 0 0 1-14 0c0-4.5 7-13 7-13Z";
const PETAL = "M12 2Q22 10 12 22 2 10 12 2Z";
const BAT = "M1 9c3-2 6-1 7 2 1 0 1.5-2 2-4l2 2 2-2c.5 2 1 4 2 4 1-3 4-4 7-2-2 1-2.5 3-2.5 5-2-1-4-.5-5 1.5L12 19l-1.5-3.5c-1-2-3-2.5-5-1.5 0-2-.5-4-4.5-5Z";

export const ART: Record<FestivalId, Art> = {
  christmas: {
    left: <><Pine x={262} s={0.95} dark /><Pine x={120} s={1.5} lit /><Gift x={196} w={62} h={50} box="#E3343F" bow="#FFD84D" /></>,
    right: <><Pine x={80} s={1.05} dark /><Pine x={290} s={1.25} lit /><Snowman x={190} /><Gift x={52} w={56} h={44} box="#2F7DE1" bow="#fff" /></>,
    swag: (i) => (
      <>
        <Cord color="#0B3A28" />
        {[0.1, 0.3, 0.5, 0.7, 0.9].map((t, k) => {
          const c = ["#FF4D57", "#FFD84D", "#4DE38A", "#5CC8FF"][(k + i * 5) % 4];
          return (
            <Hang key={k} x={160 * t} y={6 + 80 * t * (1 - t)} i={k}>
              <g className="festival-blink" style={delay(k * 0.6 + i)}><circle cy="16" r="19" fill={c} opacity="0.28" /><path d="M0 4Q11 12 0 28-11 12 0 4Z" fill={c} /></g>
              <rect x="-4" y="-1" width="8" height="7" rx="1.5" fill="#D7E5DD" />
            </Hang>
          );
        })}
      </>
    ),
    ground: [{ d: HILLS_BACK, fill: "#A9D3E0" }, { d: HILLS_FRONT, fill: "#F4FBFF" }],
    bits: [{ path: FLAKE, color: "#fff", line: true, big: true }, { path: DISC, color: "#fff" }, { path: FLAKE, color: "#BFE9FF", line: true }, { path: DISC, color: "#E4F6FF" }],
    turn: 120,
  },
  newyear: {
    left: (
      <>
        <Firework x={120} y={110} r={84} c="#FFD84D" at={0} /><Firework x={270} y={190} r={56} c="#FF6FB1" at={1.3} />
        <Tower x={0} w={70} h={170} c="#2B2A7A" /><Tower x={62} w={64} h={236} c="#37349A" top="spire" /><Tower x={132} w={78} h={150} c="#25246B" top="slope" /><Tower x={204} w={58} h={196} c="#322F8C" /><Tower x={268} w={86} h={104} c="#25246B" />
      </>
    ),
    right: (
      <>
        <Firework x={240} y={100} r={92} c="#63E6FF" at={0.8} /><Firework x={90} y={176} r={60} c="#FFD84D" at={2.1} />
        <Tower x={4} w={82} h={110} c="#25246B" top="slope" /><Tower x={92} w={60} h={186} c="#322F8C" /><Tower x={156} w={76} h={252} c="#37349A" top="spire" /><Tower x={236} w={60} h={160} c="#2B2A7A" /><Tower x={296} w={64} h={208} c="#25246B" />
      </>
    ),
    swag: (i) => <><Cord color="#FFD84D" />{pennants(["#FFD84D", "#8F7BFF", "#FF6FB1", "#63E6FF"], i, "#fff")}</>,
    ground: [{ d: "M0 96H1440V160H0Z", fill: "#25246B" }],
    bits: [{ path: SPARK, color: "#FFE27A", big: true }, { path: RIBBON, color: "#FF6FB1" }, { path: RIBBON, color: "#63E6FF" }, { path: SPARK, color: "#fff" }, { path: RIBBON, color: "#FFD84D" }],
    turn: 200,
  },
  "chinese-newyear": {
    left: <><Cloud x={250} y={150} /><Cloud x={286} y={330} s={0.8} /><Pagoda x={128} s={1.05} /></>,
    right: <><Cloud x={84} y={170} s={0.9} /><Crackers x={262} n={10} /><Crackers x={320} n={7} /><Ingot x={110} y={440} s={1.1} /><Ingot x={214} y={440} s={1.1} /><Ingot x={162} y={392} s={1.1} /></>,
    swag: (i) => <><Cord color="#FFC23D" /><Hang x={80} y={24} i={i}><Lantern s={i % 2 ? 0.82 : 1.08} /></Hang></>,
    ground: [{ d: HILLS_BACK, fill: "#C01A14" }, { d: HILLS_FRONT, fill: "#E8A21D" }],
    bits: [{ path: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM9 9h6v6H9Z", color: "#FFC93D", big: true }, { path: PETAL, color: "#FFB3C1" }, { path: PETAL, color: "#FFE27A" }],
    turn: 160,
  },
  valentine: {
    left: <><HeartBalloon x={232} y={210} s={5} c="#FF9CBD" i={3} /><HeartBalloon x={96} y={110} s={7} c="#FF3D7F" i={0} /><HeartBalloon x={190} y={330} s={4} c="#FFC7D9" i={1} /><HeartBalloon x={66} y={286} s={5.5} c="#F0145F" i={2} /></>,
    right: <><HeartBalloon x={110} y={230} s={5} c="#FFC7D9" i={1} /><HeartBalloon x={262} y={120} s={7.5} c="#F0145F" i={2} /><HeartBalloon x={170} y={350} s={4} c="#FF3D7F" i={0} /><HeartBalloon x={296} y={306} s={5.5} c="#FF9CBD" i={3} /></>,
    swag: (i) => <><Cord color="#FFD6E4" />{[0.18, 0.5, 0.82].map((t, k) => <Hang key={k} x={160 * t} y={6 + 80 * t * (1 - t)} drop={(k + i) % 2 ? 44 : 20} i={k + i} thread="#FFD6E4"><path d={HEART} transform="translate(0 16) scale(1.7)" fill={["#FF3D7F", "#FFC7D9", "#FF86AE"][(k + i) % 3]} /></Hang>)}</>,
    ground: [{ d: HILLS_BACK, fill: "#B51E58" }, { d: HILLS_FRONT, fill: "#FF7FA9" }],
    bits: [{ path: HEART24, color: "#FF5C93", big: true }, { path: HEART24, color: "#FFC7D9" }, { path: PETAL, color: "#FF9CBD" }],
    rise: true,
    turn: 0,
  },
  songkran: {
    left: <Elephant />,
    right: <><Chedi x={86} s={0.9} c="#2C8FBF" /><Chedi x={246} s={1.35} c="#FFC93D" /><path d="M156 352H336V366H156ZM168 320H324V332H168Z" fill="#E8386D" /><Flower x={110} y={430} s={1.5} /><Flower x={154} y={444} s={1.1} c="#FFD1E0" /><Flower x={340} y={436} s={1.3} /></>,
    sky: <><circle cx="100" cy="100" r="96" fill="#FFE680" opacity="0.2" /><circle cx="100" cy="100" r="62" fill="#FFDB4D" /></>,
    swag: (i) => <><Cord color="#fff" />{pennants(PENNANTS, i)}</>,
    ground: [{ d: WAVES_BACK, fill: "#1BA7DE" }, { d: WAVES_FRONT, fill: "#7FE3FF" }],
    bits: [{ path: DROP, color: "#A6EEFF", big: true }, { path: PETAL, color: "#FFE27A" }, { path: DROP, color: "#fff" }, { path: PETAL, color: "#FF9CC0" }],
    turn: 0,
  },
  loykrathong: {
    left: <><Chedi x={104} s={1.05} c="#4B2F9E" /><Chedi x={228} s={0.7} c="#3E2787" /><Krathong x={190} y={424} s={1.25} /></>,
    right: <><Chedi x={276} s={0.8} c="#3E2787" /><Krathong x={110} y={420} s={1} i={1} /><Krathong x={252} y={428} s={1.35} i={2} /></>,
    sky: <><circle cx="100" cy="100" r="98" fill="#FFF0C2" opacity="0.14" /><circle cx="100" cy="100" r="72" fill="#FFF0C2" /><g fill="#EBD595"><circle cx="78" cy="84" r="13" /><circle cx="122" cy="116" r="17" /><circle cx="112" cy="66" r="8" /></g></>,
    swag: (i) => <><Cord color="#C9A6FF" /><Hang x={40} y={21} i={i}><PaperLantern c={["#FF8FC4", "#FFC14D", "#9B7BFF"][i % 3]} /></Hang><Hang x={120} y={21} i={i + 2}><PaperLantern c={["#FFC14D", "#9B7BFF", "#FF8FC4"][i % 3]} /></Hang></>,
    ground: [{ d: WAVES_BACK, fill: "#33309A" }, { d: WAVES_FRONT, fill: "#4C49C4" }],
    bits: [{ path: "M7 3h10l2.5 12-3.5 5H8l-3.5-5Z", color: "#FFB03B", big: true }, { path: DISC, color: "#FFE9A8" }, { path: "M7 3h10l2.5 12-3.5 5H8l-3.5-5Z", color: "#FF8A3D", big: true }],
    rise: true,
    turn: 0,
  },
  halloween: {
    left: (
      <>
        <g fill="#7A4BB8">
          <path d="M40 460V270L30 272 92 176 154 272 144 270V460ZM144 460V320H262V460ZM134 322 203 250 272 322ZM196 280V214H226V300ZM186 218 211 172 236 218Z" />
          <path d="M0 460V430H290V460Z" />
        </g>
        <g fill="#FFC23D" className="festival-blink"><path d="M78 300V276Q92 260 106 276V300ZM166 372V346Q178 332 190 346V372ZM216 372V346Q228 332 240 346V372ZM205 250V236Q211 228 217 236V250Z" /><path d="M76 460V404Q92 384 108 404V460Z" opacity="0.7" /></g>
        <Pumpkin x={306} y={456} s={0.9} />
      </>
    ),
    right: (
      <>
        <path d="M250 460Q262 360 236 290L176 236 132 240M206 262 190 196M240 300 300 214 296 150M282 240 340 212M258 380 320 330 352 336M236 290 238 200 210 150M238 220 262 170" stroke="#7A4BB8" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M226 460Q250 420 248 360H270Q270 420 300 460Z" fill="#7A4BB8" />
        <path d="M24 460V392Q24 362 52 362T80 392V460Z" fill="#6A5A80" /><path d="M52 380V414M40 392H64" stroke="#3A2A50" strokeWidth="6" />
        <Pumpkin x={140} y={456} s={1.2} /><Pumpkin x={322} y={458} s={0.8} />
      </>
    ),
    sky: <><circle cx="100" cy="100" r="99" fill="#FF9A2E" opacity="0.2" /><circle cx="100" cy="100" r="76" fill="#FFAE3D" /><path d={BAT} transform="translate(40 60) scale(2.6)" fill="#2A1240" /><path d={BAT} transform="translate(98 108) scale(1.7)" fill="#2A1240" /></>,
    swag: (i) => <><Cord color="#1B0A2B" />{[0.25, 0.75].map((t, k) => <Hang key={k} x={160 * t} y={21} drop={(i + k) % 2 ? 4 : 18} i={i + k * 2} thread="#C9A6FF">{(i + k) % 2 ? <g transform="translate(0 44)"><Pumpkin x={0} y={0} s={0.55} /></g> : <Ghost />}</Hang>)}</>,
    ground: [{ d: HILLS_BACK, fill: "#5B2785" }, { d: HILLS_FRONT, fill: "#1B0A2B" }],
    bits: [{ path: BAT, color: "#12051F", big: true }, { path: DISC, color: "#FF9A2E" }, { path: BAT, color: "#B07BE8" }],
    rise: true,
    turn: 0,
  },
};

/** The hat the cat wears, in head coordinates: centre at 0,0, crown at y -12. */
export const HATS: Record<FestivalId, ReactNode> = {
  christmas: <><path d="M-10-10Q-8-28 6-29 16-28 19-17L15-15Q12-21 9-19L11-9Z" fill="#E3343F" /><rect x="-13" y="-13" width="26" height="6" rx="3" fill="#fff" /><circle cx="18" cy="-15" r="4" fill="#fff" /></>,
  newyear: <><path d="M-8-10 1-34 10-10Z" fill="#8F7BFF" /><path d="M-5.5-17 7.5-17M-2.5-25 4.5-25" stroke="#FFD84D" strokeWidth="2.5" /><circle cx="1" cy="-34" r="3.5" fill="#FF6FB1" /></>,
  "chinese-newyear": <><path d="M-11-9Q-10-24 1-24T13-9Z" fill="#E3231B" /><rect x="-13" y="-12" width="28" height="5" rx="2.5" fill="#FFC23D" /><circle cx="1" cy="-25" r="3" fill="#FFC23D" /></>,
  valentine: <g transform="translate(-6 -15) rotate(-14)"><path d={HEART} transform="translate(-7 0) rotate(80) scale(0.7)" fill="#FF3D7F" /><path d={HEART} transform="translate(7 0) rotate(-80) scale(0.7)" fill="#FF3D7F" /><circle r="3" fill="#FFC7D9" /></g>,
  songkran: <><Flower x={-7} y={-13} s={0.42} c="#FF9CC0" /><Flower x={1} y={-15} s={0.5} /><Flower x={9} y={-12} s={0.42} c="#FF9CC0" /></>,
  loykrathong: <><Flower x={-6} y={-14} s={0.52} c="#FF8FC4" /><Flower x={3} y={-14} s={0.36} /></>,
  halloween: <><path d="M-9-11Q-4-22-3-36L10-28 5-27Q7-18 11-11Z" fill="#2A1240" /><ellipse cx="1" cy="-10" rx="18" ry="3.5" fill="#2A1240" /><path d="M-8-14.5Q1-11 10-14.5L9-18Q1-15-7-18Z" fill="#FF861F" /></>,
};

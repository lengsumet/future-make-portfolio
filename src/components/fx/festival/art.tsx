import type { CSSProperties, ReactNode } from "react";
import type { FestivalId } from "@/lib/festivals/calendar";

/**
 * What each festival theme shows. The pictures are Microsoft's Fluent Emoji 3D
 * (MIT, see public/images/festivals/LICENSE.txt), trimmed to their edges and
 * at most 256 px; here they are only arranged. Pure markup, no state:
 * FestivalScene decides where it goes.
 *
 * `left` / `right` stand on the bottom edge of a 360 x 460 box. `hang` is what
 * hangs from the cord along the top, in turn.
 */
interface Art {
  left: ReactNode;
  right: ReactNode;
  /** Up in the sky, 200 x 200, top right. */
  sky?: ReactNode;
  hang: Pic[];
  cord: string;
  /** The line of the ground on a 1440 x 160 box, back to front. */
  ground: { d: string; fill: string }[];
  /** What drifts through the page. */
  bits: Pic[];
  rise?: boolean;
  /** Degrees a piece turns by the middle of its fall. */
  turn: number;
}

type Pic =
  | "alarm-clock" | "balloon" | "bat" | "bell" | "black-cat" | "blossom" | "bottle-with-popping-cork" | "bouquet" | "bucket"
  | "candle" | "candy" | "canoe" | "cherry-blossom" | "chocolate-bar" | "christmas-tree" | "clinking-glasses" | "coin"
  | "confetti-ball" | "deer" | "derelict-house" | "dragon" | "droplet" | "elephant" | "evergreen-tree" | "firecracker"
  | "full-moon" | "ghost" | "glowing-star" | "headstone" | "heart-with-arrow" | "heart-with-ribbon" | "hibiscus"
  | "hindu-temple" | "jack-o-lantern" | "lotus" | "love-letter" | "money-bag" | "palm-tree" | "party-popper" | "pink-heart"
  | "red-envelope" | "red-heart" | "red-paper-lantern" | "ribbon" | "rose" | "rosette" | "sled" | "snowflake"
  | "snowman-without-snow" | "sparkles" | "spider" | "spider-web" | "star" | "sun-with-face" | "tangerine" | "teddy-bear"
  | "water-pistol" | "watermelon" | "wrapped-gift";

const delay = (s: number): CSSProperties => ({ animationDelay: `${-s}s` });
const src = (name: Pic) => `/images/festivals/${name}.webp`;

/** A picture whose bottom edge is centred on (x, y), inside a w x w square. */
export function Picture({ name, x, y, w, flip, turn = 0, move, at = 0 }: { name: Pic; x: number; y: number; w: number; flip?: boolean; turn?: number; move?: "bob"; at?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})${flip ? " scale(-1 1)" : ""}`}>
      <image href={src(name)} x={-w / 2} y={-w} width={w} height={w} preserveAspectRatio="xMidYMax meet" className={move && `festival-${move}`} style={at ? delay(at) : undefined} />
    </g>
  );
}

/** One 160-wide length of the garland: a cord with two pictures swinging from it. */
export function Swag({ art, i }: { art: Art; i: number }) {
  return (
    <>
      <path d="M0 6Q80 46 160 6" fill="none" stroke={art.cord} strokeWidth="2" />
      {[0.25, 0.75].map((t, k) => {
        const n = i * 2 + k;
        const drop = n % 2 ? 8 : 24;
        return (
          <g key={k} transform={`translate(${160 * t} 21)`}>
            <g className="festival-swing" style={delay(n * 0.7)}>
              <path d={`M0 0V${drop + 4}`} stroke={art.cord} strokeWidth="1.4" />
              <image href={src(art.hang[n % art.hang.length])} x="-23" y={drop} width="46" height="46" preserveAspectRatio="xMidYMin meet" />
            </g>
          </g>
        );
      })}
    </>
  );
}

/** A krathong: a lit candle in a lotus. */
const Krathong = ({ x, y, w, at }: { x: number; y: number; w: number; at: number }) => (
  <g className="festival-bob" style={delay(at)}>
    <Picture name="candle" x={x} y={y - w * 0.5} w={w * 0.8} />
    <Picture name="lotus" x={x} y={y} w={w} />
  </g>
);

const HILLS_BACK = "M0 70 Q200 0 460 58 T940 48 T1440 40 V160 H0Z";
const HILLS_FRONT = "M0 104 Q260 44 560 92 T1100 88 T1440 76 V160 H0Z";
const WAVES_BACK = "M0 60 q45 -34 90 0 t90 0 90 0 90 0 90 0 90 0 90 0 90 0 90 0 90 0 90 0 90 0 90 0 90 0 90 0 90 0 V160 H0Z";
const WAVES_FRONT = "M0 92 q60 -36 120 0 t120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 V160 H0Z";

export const ART: Record<FestivalId, Art> = {
  christmas: {
    left: <><Picture name="evergreen-tree" x={268} y={440} w={190} /><Picture name="christmas-tree" x={126} y={452} w={250} /><Picture name="deer" x={286} y={458} w={128} flip /><Picture name="wrapped-gift" x={196} y={460} w={78} /></>,
    right: <><Picture name="evergreen-tree" x={78} y={436} w={176} /><Picture name="christmas-tree" x={284} y={444} w={226} /><Picture name="snowman-without-snow" x={176} y={458} w={176} /><Picture name="sled" x={56} y={462} w={110} /><Picture name="wrapped-gift" x={62} y={418} w={58} /></>,
    hang: ["bell", "star", "candy", "snowflake", "ribbon"],
    cord: "#FFE3A3",
    ground: [{ d: HILLS_BACK, fill: "#A9D3E0" }, { d: HILLS_FRONT, fill: "#F4FBFF" }],
    bits: ["snowflake"],
    turn: 120,
  },
  newyear: {
    left: <><Picture name="balloon" x={84} y={236} w={150} move="bob" /><Picture name="balloon" x={222} y={170} w={116} move="bob" at={2} /><Picture name="bottle-with-popping-cork" x={112} y={456} w={210} /><Picture name="clinking-glasses" x={264} y={458} w={150} /></>,
    right: <><Picture name="balloon" x={272} y={196} w={140} move="bob" at={1} /><Picture name="confetti-ball" x={116} y={230} w={130} move="bob" at={3} /><Picture name="alarm-clock" x={240} y={456} w={200} /><Picture name="party-popper" x={86} y={458} w={160} /></>,
    hang: ["star", "ribbon", "glowing-star", "bell"],
    cord: "#FFD84D",
    ground: [{ d: HILLS_BACK, fill: "#37349A" }, { d: HILLS_FRONT, fill: "#25246B" }],
    bits: ["star", "sparkles", "glowing-star"],
    turn: 160,
  },
  "chinese-newyear": {
    left: <><Picture name="dragon" x={150} y={452} w={256} flip /><Picture name="tangerine" x={286} y={458} w={86} /><Picture name="tangerine" x={236} y={462} w={66} /><Picture name="cherry-blossom" x={52} y={462} w={62} /></>,
    right: <><Picture name="firecracker" x={92} y={300} w={120} move="bob" /><Picture name="red-envelope" x={236} y={320} w={132} turn={10} move="bob" at={2} /><Picture name="money-bag" x={236} y={456} w={176} /><Picture name="coin" x={92} y={458} w={92} /><Picture name="coin" x={142} y={464} w={66} /><Picture name="cherry-blossom" x={326} y={462} w={60} /></>,
    hang: ["red-paper-lantern", "red-envelope", "red-paper-lantern", "coin"],
    cord: "#FFC23D",
    ground: [{ d: HILLS_BACK, fill: "#C01A14" }, { d: HILLS_FRONT, fill: "#E8A21D" }],
    bits: ["cherry-blossom", "coin"],
    turn: 140,
  },
  valentine: {
    left: <><Picture name="balloon" x={78} y={210} w={140} move="bob" /><Picture name="heart-with-ribbon" x={226} y={206} w={112} move="bob" at={2} /><Picture name="teddy-bear" x={132} y={458} w={232} /><Picture name="rose" x={284} y={458} w={150} /></>,
    right: <><Picture name="heart-with-arrow" x={216} y={226} w={164} move="bob" at={1} /><Picture name="bouquet" x={236} y={458} w={206} /><Picture name="chocolate-bar" x={92} y={458} w={126} /><Picture name="love-letter" x={96} y={318} w={96} turn={-8} move="bob" at={3} /></>,
    hang: ["red-heart", "love-letter", "pink-heart", "ribbon"],
    cord: "#FFD6E4",
    ground: [{ d: HILLS_BACK, fill: "#B51E58" }, { d: HILLS_FRONT, fill: "#FF7FA9" }],
    bits: ["red-heart", "pink-heart"],
    rise: true,
    turn: 0,
  },
  songkran: {
    left: <><Picture name="palm-tree" x={78} y={440} w={256} /><Picture name="elephant" x={206} y={458} w={214} flip /><Picture name="bucket" x={62} y={464} w={96} /></>,
    right: <><Picture name="hindu-temple" x={222} y={446} w={250} /><Picture name="water-pistol" x={90} y={330} w={130} move="bob" at={1} /><Picture name="watermelon" x={78} y={460} w={102} /><Picture name="hibiscus" x={154} y={464} w={76} /><Picture name="hibiscus" x={318} y={464} w={70} /></>,
    sky: <Picture name="sun-with-face" x={100} y={190} w={180} move="bob" />,
    hang: ["rosette", "blossom", "hibiscus", "blossom"],
    cord: "#ffffff",
    ground: [{ d: WAVES_BACK, fill: "#1BA7DE" }, { d: WAVES_FRONT, fill: "#7FE3FF" }],
    bits: ["droplet", "droplet", "blossom"],
    turn: 0,
  },
  loykrathong: {
    left: <><Picture name="hindu-temple" x={120} y={440} w={230} /><Krathong x={250} y={462} w={128} at={0} /></>,
    right: <><Picture name="red-paper-lantern" x={86} y={210} w={92} move="bob" at={2} /><Picture name="red-paper-lantern" x={286} y={250} w={124} move="bob" at={3} /><Krathong x={228} y={458} w={168} at={1.4} /><Krathong x={86} y={464} w={108} at={3} /></>,
    sky: <Picture name="full-moon" x={100} y={190} w={180} />,
    hang: ["red-paper-lantern", "lotus", "red-paper-lantern", "star"],
    cord: "#C9A6FF",
    ground: [{ d: WAVES_BACK, fill: "#33309A" }, { d: WAVES_FRONT, fill: "#4C49C4" }],
    bits: ["red-paper-lantern", "sparkles"],
    rise: true,
    turn: 0,
  },
  halloween: {
    left: <><Picture name="derelict-house" x={150} y={448} w={256} /><Picture name="black-cat" x={302} y={458} w={112} flip /><Picture name="jack-o-lantern" x={62} y={464} w={106} /></>,
    right: <><Picture name="ghost" x={98} y={300} w={136} move="bob" /><Picture name="headstone" x={262} y={446} w={170} /><Picture name="jack-o-lantern" x={132} y={462} w={164} /><Picture name="spider-web" x={300} y={240} w={120} /></>,
    sky: <><Picture name="full-moon" x={100} y={190} w={180} /><Picture name="bat" x={-6} y={112} w={100} move="bob" /><Picture name="bat" x={34} y={216} w={70} flip move="bob" at={2} /></>,
    hang: ["jack-o-lantern", "spider", "ghost", "bat"],
    cord: "#C9A6FF",
    ground: [{ d: HILLS_BACK, fill: "#5B2785" }, { d: HILLS_FRONT, fill: "#1B0A2B" }],
    bits: ["bat", "sparkles"],
    rise: true,
    turn: 0,
  },
};

/* ── The cat's hats: drawn, because they have to fit its head. ── */
const HEART = "M0 10C-13 1-13-10-6-11-3-11.5-1-10 0-7 1-10 3-11.5 6-11 13-10 13 1 0 10Z";
const Flower = ({ x, y, s = 1, c = "#FFFDF2" }: { x: number; y: number; s?: number; c?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {[0, 72, 144, 216, 288].map((a) => <path key={a} d="M0 0Q-11-10-5-21 6-24 8-11 7-4 0 0Z" fill={c} transform={`rotate(${a})`} />)}
    <circle r="5" fill="#FFC928" />
  </g>
);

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

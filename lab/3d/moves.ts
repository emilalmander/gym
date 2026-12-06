// Övningar som 3D-animationer. Varje övning är några nyckelposer med ledvinklar.
// Lägg till en ny övning genom att skriva in posen i botten, vändläget och
// eventuella mellanlägen – resten (golvkontakt, fötter, mjuka övergångar) sköts av motorn.
import { both, type Pose, type Region } from "./rig";

export type Key = { t: number; pose: Pose };

export type Move = {
  /** Samma slug som i övningsbanken (src/content/ovningar). */
  slug: string;
  /** Sekunder per repetition. */
  seconds: number;
  base: Pose;
  keys: Key[];
  /** Två grupper som båda ska ligga mot golvet (motorn lutar kroppen tills de gör det). */
  contacts?: [string[], string[]];
  /** Markörer som står still i sidled (t.ex. fötterna i en knäböj). */
  anchor: string[];
  props?: "hantlar" | "kettlebell";
  muscles: Region[];
  /** Kort kamerahint: vilken vinkel visar rörelsen bäst. */
  view?: "sida" | "fram" | "snett";
};

const FEET = ["toeL", "heelL", "toeR", "heelR"];
const k = (t: number, p: Pose): Key => ({ t, pose: both(p) });

const SQUAT_BOTTOM = { pitch: 38, spine: 8, neck: -28, hip: 122, kn: 118, hipAbd: 12, hipRot: 8 };

export const MOVES: Move[] = [
  {
    slug: "knaboj-kroppsvikt",
    seconds: 3.2,
    base: both({ hipAbd: 5, hipRot: 8 }),
    keys: [
      k(0, { shFlex: 10 }),
      k(0.45, { ...SQUAT_BOTTOM, shFlex: 125, el: 0 }),
      k(0.6, { ...SQUAT_BOTTOM, shFlex: 125, el: 0 }),
      k(1, { shFlex: 10 }),
    ],
    anchor: FEET,
    muscles: ["thighs", "glutes", "core"],
    view: "snett",
  },
  {
    slug: "goblet-knaboj",
    seconds: 3.4,
    base: both({ hipAbd: 6, hipRot: 10, shFlex: 25, shAbd: -12, shRot: -25, el: 140 }),
    keys: [
      k(0, {}),
      k(0.45, { pitch: 32, spine: 4, neck: -22, hip: 122, kn: 122, hipAbd: 16, hipRot: 12, shFlex: 35, shAbd: -12, shRot: -25, el: 138 }),
      k(0.6, { pitch: 32, spine: 4, neck: -22, hip: 122, kn: 122, hipAbd: 16, hipRot: 12, shFlex: 35, shAbd: -12, shRot: -25, el: 138 }),
      k(1, {}),
    ],
    anchor: FEET,
    props: "kettlebell",
    muscles: ["thighs", "glutes", "core"],
    view: "snett",
  },
  {
    slug: "rumansk-marklyft-hantlar",
    seconds: 3.6,
    base: both({ hipAbd: 2, shFlex: 6, shAbd: 2, el: 2 }),
    keys: [
      k(0, { kn: 6 }),
      k(0.5, { pitch: 72, spine: 0, neck: -12, hip: 84, kn: 22, shFlex: 74 }),
      k(0.6, { pitch: 72, spine: 0, neck: -12, hip: 84, kn: 22, shFlex: 74 }),
      k(1, { kn: 6 }),
    ],
    anchor: FEET,
    props: "hantlar",
    muscles: ["glutes", "thighs", "back"],
    view: "sida",
  },
  {
    slug: "utfall-bakat",
    seconds: 3.6,
    base: both({ hipAbd: 3 }),
    keys: [
      k(0, {}),
      { t: 0.22, pose: { ...both({}), hipR: 25, knR: 70, flatR: 0, anR: 20, hipL: 10, knL: 12 } },
      { t: 0.45, pose: { ...both({ spine: 4, neck: -4, shFlex: 10, el: 30 }), pitch: 6, hipL: 92, knL: 92, hipR: -18, knR: 76, flatR: 0, anR: -18 } },
      { t: 0.58, pose: { ...both({ spine: 4, neck: -4, shFlex: 10, el: 30 }), pitch: 6, hipL: 92, knL: 92, hipR: -18, knR: 76, flatR: 0, anR: -18 } },
      { t: 0.8, pose: { ...both({}), hipR: 25, knR: 70, flatR: 0, anR: 20, hipL: 10, knL: 12 } },
      k(1, {}),
    ],
    anchor: ["toeL", "heelL"],
    muscles: ["thighs", "glutes"],
    view: "sida",
  },
  {
    slug: "hoftlyft",
    seconds: 3,
    base: { ...both({ hipAbd: 8, shAbd: 12, el: 0 }), pitch: -90 },
    keys: [
      k(0, { pitch: -90, hip: 42, kn: 118, hipAbd: 8, shAbd: 12, shFlex: 0, el: 0 }),
      k(0.45, { pitch: -62, hip: 0, kn: 82, hipAbd: 8, shAbd: 12, shFlex: 26, el: 0, neck: 20 }),
      k(0.62, { pitch: -62, hip: 0, kn: 82, hipAbd: 8, shAbd: 12, shFlex: 26, el: 0, neck: 20 }),
      k(1, { pitch: -90, hip: 42, kn: 118, hipAbd: 8, shAbd: 12, shFlex: 0, el: 0 }),
    ],
    contacts: [["upperBack"], ["heelL", "heelR"]],
    anchor: ["heelL", "heelR"],
    muscles: ["glutes", "core"],
    view: "sida",
  },
  {
    slug: "armhavningar",
    seconds: 2.6,
    base: { ...both({ flat: 0, an: 10, shAbd: 14, hipAbd: 4 }), pitch: 78 },
    keys: [
      k(0, { flat: 0, an: 10, shAbd: 14, hipAbd: 4, shFlex: 84, el: 0, neck: -8 }),
      k(0.45, { flat: 0, an: 10, shAbd: 30, hipAbd: 4, shFlex: 22, el: 78, neck: -8 }),
      k(0.55, { flat: 0, an: 10, shAbd: 30, hipAbd: 4, shFlex: 22, el: 78, neck: -8 }),
      k(1, { flat: 0, an: 10, shAbd: 14, hipAbd: 4, shFlex: 84, el: 0, neck: -8 }),
    ],
    contacts: [["handL", "handR"], ["toeL", "toeR"]],
    anchor: ["toeL", "toeR"],
    muscles: ["chest", "arms", "shoulders", "core"],
    view: "sida",
  },
  {
    slug: "planka",
    seconds: 4,
    base: { ...both({ flat: 0, an: 12, shAbd: 4, hipAbd: 4, shFlex: 88, el: 92, shRot: -4 }), pitch: 86, neck: -6 },
    keys: [
      { t: 0, pose: { spine: 0 } },
      { t: 0.5, pose: { spine: 2.5, neck: -3 } },
      { t: 1, pose: { spine: 0 } },
    ],
    contacts: [["elbowL", "elbowR"], ["toeL", "toeR"]],
    anchor: ["toeL", "toeR"],
    muscles: ["core", "shoulders"],
    view: "sida",
  },
  {
    slug: "dead-bug",
    seconds: 4.4,
    base: { ...both({ hip: 90, kn: 90, shFlex: 90, el: 0, shAbd: 4, hipAbd: 6, flat: 0, an: 10 }), pitch: -90 },
    keys: [
      { t: 0, pose: {} },
      { t: 0.22, pose: { shFlexR: 172, hipL: 22, knL: 4 } },
      { t: 0.3, pose: { shFlexR: 172, hipL: 22, knL: 4 } },
      { t: 0.5, pose: {} },
      { t: 0.72, pose: { shFlexL: 172, hipR: 22, knR: 4 } },
      { t: 0.8, pose: { shFlexL: 172, hipR: 22, knR: 4 } },
      { t: 1, pose: {} },
    ],
    anchor: ["butt"],
    muscles: ["core"],
    view: "sida",
  },
  {
    slug: "kettlebell-swing",
    seconds: 2,
    base: both({ hipAbd: 10, hipRot: 10, shAbd: -14, el: 0, shRot: -10 }),
    keys: [
      k(0, { hipAbd: 10, hipRot: 10, shAbd: -14, shRot: -10, el: 0, shFlex: 92, kn: 4 }),
      k(0.5, { hipAbd: 10, hipRot: 10, shAbd: -14, shRot: -10, el: 0, pitch: 58, neck: -18, hip: 78, kn: 30, shFlex: 30 }),
      k(1, { hipAbd: 10, hipRot: 10, shAbd: -14, shRot: -10, el: 0, shFlex: 92, kn: 4 }),
    ],
    anchor: FEET,
    props: "kettlebell",
    muscles: ["glutes", "thighs", "back", "core"],
    view: "sida",
  },
  {
    slug: "upphopp-landning",
    seconds: 2.4,
    base: both({ hipAbd: 5, hipRot: 6 }),
    keys: [
      k(0, { shFlex: 5 }),
      k(0.24, { pitch: 30, neck: -20, hip: 92, kn: 88, shFlex: -50, el: 10 }),
      k(0.38, { shFlex: 165, el: 5, flat: 0, an: 40 }),
      { t: 0.5, pose: { ...both({ shFlex: 150, el: 10, flat: 0, an: 30, hipAbd: 5, hipRot: 6, kn: 8, hip: 8 }), lift: 0.3 } },
      k(0.62, { shFlex: 70, el: 10, flat: 0.4, an: 20, kn: 10, hip: 10 }),
      k(0.74, { pitch: 28, neck: -18, hip: 88, kn: 84, shFlex: 55, el: 15 }),
      k(0.86, { pitch: 28, neck: -18, hip: 88, kn: 84, shFlex: 55, el: 15 }),
      k(1, { shFlex: 5 }),
    ],
    anchor: FEET,
    muscles: ["thighs", "glutes", "calves"],
    view: "snett",
  },
];

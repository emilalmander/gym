// Procedurell 3D-gubbe: ett enkelt skelett av leder där varje övning bara är
// en lista med ledvinklar (nyckelbilder). Ingen 3D-modell eller motion capture
// behövs, så det går snabbt att lägga till nya övningar i banken.
import * as THREE from "three";

export type Side = "L" | "R";
export type Pose = Record<string, number>;
export type Region = "core" | "chest" | "back" | "shoulders" | "arms" | "glutes" | "thighs" | "calves";

const D = THREE.MathUtils.DEG2RAD;

/** Grundpose. Vinklar i grader, positiv flex = framåt (knä och fotled: böjt/tår nedåt). */
export const NEUTRAL: Pose = {
  pitch: 0, roll: 0, yaw: 0, lift: 0, spine: 0, twist: 0, neck: 0, side: 0,
  shFlexL: 0, shFlexR: 0, shAbdL: 6, shAbdR: 6, shRotL: 0, shRotR: 0, elL: 8, elR: 8,
  hipL: 0, hipR: 0, hipAbdL: 3, hipAbdR: 3, hipRotL: 0, hipRotR: 0, knL: 0, knR: 0,
  anL: 0, anR: 0, flatL: 1, flatR: 1,
};

/** Skriv { shFlex: 90 } i stället för { shFlexL: 90, shFlexR: 90 }. */
export function both(p: Pose): Pose {
  const out: Pose = {};
  for (const [k, v] of Object.entries(p)) {
    if (k in NEUTRAL) out[k] = v;
    else if (`${k}L` in NEUTRAL) {
      out[`${k}L`] = v;
      out[`${k}R`] = v;
    } else throw new Error(`Okänd led: ${k}`);
  }
  return out;
}

type Marker = { obj: THREE.Object3D; r: number };

const BODY = new THREE.MeshStandardMaterial({ color: 0xd8d0d2, roughness: 0.55, metalness: 0.05 });
const JOINT = new THREE.MeshStandardMaterial({ color: 0x3a2a2e, roughness: 0.6 });
const HOT = new THREE.MeshStandardMaterial({ color: 0xff3346, roughness: 0.45, emissive: 0x5a0610, emissiveIntensity: 0.6 });
const VISOR = new THREE.MeshStandardMaterial({ color: 0x140a0c, roughness: 0.25, metalness: 0.4 });

export class Rig {
  root = new THREE.Group();
  private j: Record<string, THREE.Object3D> = {};
  private markers: Record<string, Marker> = {};
  private regions: Partial<Record<Region, THREE.Mesh[]>> = {};
  private tmpV = new THREE.Vector3();
  private tmpQ = new THREE.Quaternion();
  private tmpQ2 = new THREE.Quaternion();

  constructor() {
    const r = this.root;
    this.part(r, "glutes", capsule(0.1, 0.13, true), 0, -0.02, -0.01, 1, 1, 0.85);
    const s1 = this.joint("spine1", r, 0, 0.06, 0);
    this.part(s1, "core", capsule(0.105, 0.1), 0, 0.12, 0, 1.12, 1, 0.8);
    const s2 = this.joint("spine2", s1, 0, 0.2, 0);
    this.part(s2, "chest", capsule(0.15, 0.1), 0, 0.15, 0.005, 1.18, 1, 0.72);
    this.part(s2, "back", capsule(0.12, 0.08), 0, 0.15, -0.035, 1.25, 1, 0.6);
    const neck = this.joint("neck", s2, 0, 0.31, 0);
    this.part(neck, null, capsule(0.045, 0.06), 0, 0.04, 0);
    const head = new THREE.Group();
    head.position.set(0, 0.15, 0.01);
    neck.add(head);
    this.part(head, null, new THREE.SphereGeometry(0.1, 32, 20), 0, 0, 0, 0.92, 1.12, 1);
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 12, -0.9, 1.8, 1.15, 0.6), VISOR);
    visor.position.z = 0.012;
    visor.scale.set(0.95, 1.12, 1);
    head.add(visor);
    this.mark("head", head, 0, 0, 0, 0.11);
    this.mark("upperBack", s2, 0, 0.17, -0.06, 0.1);
    this.mark("butt", r, 0, -0.04, -0.05, 0.1);
    this.mark("chestFront", s2, 0, 0.12, 0.05, 0.1);

    for (const side of ["L", "R"] as Side[]) {
      const x = side === "L" ? 1 : -1;
      // Arm
      const sh = this.joint(`sh${side}`, s2, 0.19 * x, 0.26, 0, "ZXY");
      this.part(sh, "shoulders", new THREE.SphereGeometry(0.065, 20, 14), 0, -0.01, 0);
      this.part(sh, "arms", capsule(0.05, 0.19), 0, -0.155, 0);
      const el = this.joint(`el${side}`, sh, 0, -0.3, 0);
      this.part(el, null, new THREE.SphereGeometry(0.046, 16, 12), 0, 0, 0, 1, 1, 1, JOINT);
      this.part(el, "arms", capsule(0.042, 0.18), 0, -0.135, 0);
      const wr = this.joint(`wr${side}`, el, 0, -0.27, 0);
      this.part(wr, null, new THREE.BoxGeometry(0.045, 0.1, 0.075), 0, -0.045, 0.005, 1, 1, 1, JOINT);
      this.mark(`hand${side}`, wr, 0, -0.06, 0, 0.04);
      this.mark(`elbow${side}`, el, 0, 0, 0, 0.05);
      // Ben
      const hip = this.joint(`hip${side}`, r, 0.095 * x, -0.06, 0, "ZXY");
      this.part(hip, "thighs", capsule(0.075, 0.28), 0, -0.21, 0);
      const kn = this.joint(`kn${side}`, hip, 0, -0.44, 0);
      this.part(kn, null, new THREE.SphereGeometry(0.058, 16, 12), 0, 0, 0, 1, 1, 1, JOINT);
      this.part(kn, "calves", capsule(0.055, 0.3), 0, -0.21, -0.005);
      const an = this.joint(`an${side}`, kn, 0, -0.43, 0);
      this.part(an, null, new THREE.BoxGeometry(0.085, 0.06, 0.25), 0, -0.04, 0.055, 1, 1, 1, JOINT);
      this.mark(`toe${side}`, an, 0, -0.07, 0.18, 0);
      this.mark(`heel${side}`, an, 0, -0.07, -0.07, 0);
      this.mark(`knee${side}`, kn, 0, 0, 0, 0.06);
      this.mark(`shoulder${side}`, sh, 0, 0, 0, 0.07);
    }
    r.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
  }

  private joint(name: string, parent: THREE.Object3D, x: number, y: number, z: number, order: THREE.EulerOrder = "XYZ") {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.order = order;
    parent.add(g);
    this.j[name] = g;
    return g;
  }

  private part(parent: THREE.Object3D, region: Region | null, geo: THREE.BufferGeometry, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, mat = BODY) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    parent.add(m);
    if (region) (this.regions[region] ??= []).push(m);
    return m;
  }

  private mark(name: string, parent: THREE.Object3D, x: number, y: number, z: number, r: number) {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    this.markers[name] = { obj: o, r };
  }

  bone(name: string) {
    return this.j[name];
  }

  highlight(regions: Region[]) {
    for (const [k, meshes] of Object.entries(this.regions)) {
      for (const m of meshes!) m.material = regions.includes(k as Region) ? HOT : BODY;
    }
  }

  /** Världsposition för en markör (anropa efter updateMatrixWorld). */
  point(name: string, out = new THREE.Vector3()) {
    return this.markers[name].obj.getWorldPosition(out);
  }

  /** Lägsta y för en grupp markörer, med radie (yta mot golvet). */
  lowest(names: string[]) {
    let min = Infinity;
    for (const n of names) {
      const m = this.markers[n];
      min = Math.min(min, m.obj.getWorldPosition(this.tmpV).y - m.r);
    }
    return min;
  }

  allMarkers() {
    return Object.keys(this.markers);
  }

  /** Sätter lederna från en pose (grader). Rot hamnar i origo; golvanpassning görs separat. */
  apply(p: Pose) {
    const j = this.j;
    this.root.position.set(0, 1, 0);
    this.root.rotation.set(p.pitch * D, p.yaw * D, p.roll * D, "YXZ");
    j.spine1.rotation.set((p.spine / 2) * D, (p.twist / 2) * D, (p.side / 2) * D);
    j.spine2.rotation.set((p.spine / 2) * D, (p.twist / 2) * D, (p.side / 2) * D);
    j.neck.rotation.set(p.neck * D, 0, 0);
    for (const s of ["L", "R"] as Side[]) {
      const m = s === "L" ? 1 : -1;
      j[`sh${s}`].rotation.set(-p[`shFlex${s}`] * D, p[`shRot${s}`] * D * m, p[`shAbd${s}`] * D * m);
      j[`el${s}`].rotation.set(-p[`el${s}`] * D, 0, 0);
      j[`hip${s}`].rotation.set(-p[`hip${s}`] * D, p[`hipRot${s}`] * D * m, p[`hipAbd${s}`] * D * m);
      j[`kn${s}`].rotation.set(p[`kn${s}`] * D, 0, 0);
      j[`an${s}`].rotation.set(p[`an${s}`] * D, 0, 0);
    }
    this.root.updateMatrixWorld(true);
    // Platta fötter: vrid fotleden så att foten ligger plant mot golvet (bara gir följer med).
    for (const s of ["L", "R"] as Side[]) {
      const w = p[`flat${s}`];
      if (w <= 0) continue;
      const an = j[`an${s}`];
      const parentQ = an.parent!.getWorldQuaternion(this.tmpQ);
      const target = this.tmpQ2.setFromEuler(new THREE.Euler(0, (p.yaw + p[`hipRot${s}`] * (s === "L" ? 1 : -1)) * D, 0));
      const flatLocal = parentQ.invert().multiply(target);
      an.quaternion.slerp(flatLocal, Math.min(1, w));
    }
    this.root.updateMatrixWorld(true);
  }
}

function capsule(r: number, len: number, sideways = false) {
  const g = new THREE.CapsuleGeometry(r, len, 6, 20);
  if (sideways) g.rotateZ(Math.PI / 2);
  return g;
}

// ---------------------------------------------------------------- Redskap

const STEEL = new THREE.MeshStandardMaterial({ color: 0x9aa0aa, roughness: 0.35, metalness: 0.8 });
const IRON = new THREE.MeshStandardMaterial({ color: 0x55505a, roughness: 0.4, metalness: 0.6 });

export function dumbbell() {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 12), STEEL);
  bar.rotation.z = Math.PI / 2;
  g.add(bar);
  for (const x of [-0.08, 0.08]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 6), IRON);
    w.rotation.z = Math.PI / 2;
    w.position.x = x;
    g.add(w);
  }
  g.traverse((o) => (o.castShadow = true));
  return g;
}

export function kettlebell() {
  const g = new THREE.Group();
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 16), IRON);
  bell.position.y = -0.13;
  bell.scale.y = 0.92;
  g.add(bell);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 8, 24, Math.PI), IRON);
  handle.position.y = -0.04;
  g.add(handle);
  g.traverse((o) => (o.castShadow = true));
  return g;
}

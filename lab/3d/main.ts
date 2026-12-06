import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CATEGORY_LABEL, EQUIPMENT_LABEL, EXERCISES, LEVEL_LABEL, getExercise } from "@/content/ovningar";
import { MOVES, type Move } from "./moves";
import { NEUTRAL, Rig, dumbbell, kettlebell, type Pose, type Region } from "./rig";

const REGION_LABEL: Record<Region, string> = {
  core: "Bål",
  chest: "Bröst",
  back: "Rygg",
  shoulders: "Axlar",
  arms: "Armar",
  glutes: "Säte",
  thighs: "Lår",
  calves: "Vader",
};

// ---------------------------------------------------------------- Scen

const stage = document.getElementById("stage")!;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x0b0507, 6, 14);
const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 50);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 1.6;
controls.maxDistance = 7;
controls.maxPolarAngle = Math.PI * 0.53;

scene.add(new THREE.HemisphereLight(0xfff1f2, 0x1a0808, 1.1));
const key = new THREE.DirectionalLight(0xffffff, 2.2);
key.position.set(2.5, 4.5, 3);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = key.shadow.camera.bottom = -2.5;
key.shadow.camera.right = key.shadow.camera.top = 2.5;
key.shadow.bias = -0.0005;
key.shadow.radius = 4;
scene.add(key);
const rim = new THREE.DirectionalLight(0xff3346, 2.4);
rim.position.set(-3, 2.5, -3);
scene.add(rim);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(2.6, 72),
  new THREE.MeshStandardMaterial({ color: 0x1a0d10, roughness: 0.9 }),
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const ring = new THREE.Mesh(new THREE.RingGeometry(2.55, 2.6, 96), new THREE.MeshBasicMaterial({ color: 0xff3346 }));
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.002;
scene.add(ring);
const grid = new THREE.PolarGridHelper(2.5, 12, 6, 64, 0x3a1c22, 0x2a1418);
grid.position.y = 0.001;
scene.add(grid);

const rig = new Rig();
scene.add(rig.root);

const dbL = dumbbell();
const dbR = dumbbell();
dbL.position.set(0, -0.05, 0.005);
dbR.position.set(0, -0.05, 0.005);
rig.bone("wrL").add(dbL);
rig.bone("wrR").add(dbR);
const kb = kettlebell();
scene.add(kb);

// ---------------------------------------------------------------- Motor

const ease = (u: number) => u * u * (3 - 2 * u);

function poseAt(m: Move, t: number): Pose {
  const keys = m.keys;
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const a = keys[i];
  const b = keys[i + 1] ?? a;
  const u = b.t === a.t ? 0 : ease(Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))));
  const pa = { ...NEUTRAL, ...m.base, ...a.pose };
  const pb = { ...NEUTRAL, ...m.base, ...b.pose };
  const out: Pose = {};
  for (const k of Object.keys(pa)) out[k] = pa[k] + (pb[k] - pa[k]) * u;
  return out;
}

const ALL = rig.allMarkers();
const tmp = new THREE.Vector3();

function anchorXZ(names: string[]) {
  let x = 0;
  let z = 0;
  for (const n of names) {
    rig.point(n, tmp);
    x += tmp.x;
    z += tmp.z;
  }
  return { x: x / names.length, z: z / names.length };
}

/** Lägger posen på gubben och ställer den på golvet. */
function place(m: Move, pose: Pose, anchor: { x: number; z: number } | null) {
  rig.apply(pose);
  if (m.contacts) {
    // Luta kroppen tills båda kontaktgrupperna når golvet samtidigt.
    const [A, B] = m.contacts;
    const f = (d: number) => {
      rig.apply({ ...pose, pitch: pose.pitch + d });
      return rig.lowest(A) - rig.lowest(B);
    };
    let best = 0;
    let bestErr = Infinity;
    for (let d = -40; d <= 40; d += 1) {
      const err = Math.abs(f(d)) + Math.abs(d) * 0.0004;
      if (err < bestErr) {
        bestErr = err;
        best = d;
      }
    }
    for (let d = best - 1; d <= best + 1; d += 0.05) {
      const err = Math.abs(f(d));
      if (err < bestErr) {
        bestErr = err;
        best = d;
      }
    }
    rig.apply({ ...pose, pitch: pose.pitch + best });
  }
  const min = rig.lowest(ALL);
  rig.root.position.y += -min + pose.lift;
  rig.root.updateMatrixWorld(true);
  if (anchor) {
    const now = anchorXZ(m.anchor);
    rig.root.position.x += anchor.x - now.x;
    rig.root.position.z += anchor.z - now.z;
    rig.root.updateMatrixWorld(true);
  }
  if (m.props === "kettlebell") {
    const a = rig.point("handL", new THREE.Vector3());
    const b = rig.point("handR", new THREE.Vector3());
    kb.position.copy(a.add(b).multiplyScalar(0.5));
    kb.position.y += 0.03;
  }
}

// ---------------------------------------------------------------- Tillstånd

let move = MOVES[0];
let anchor = { x: 0, z: 0 };
let phase = 0;
let playing = true;
let speed = 1;
let showMuscles = true;
let target = new THREE.Vector3(0, 0.8, 0);

function setMove(m: Move, view = true) {
  move = m;
  phase = 0;
  rig.highlight(showMuscles ? m.muscles : []);
  dbL.visible = dbR.visible = m.props === "hantlar";
  kb.visible = m.props === "kettlebell";
  // Fäst ankaret i origo, och centrera kameran på gubben i startläget.
  place(m, poseAt(m, 0), null);
  const a0 = anchorXZ(m.anchor);
  rig.root.position.x -= a0.x;
  rig.root.position.z -= a0.z;
  rig.root.updateMatrixWorld(true);
  anchor = anchorXZ(m.anchor);
  const box = new THREE.Box3().setFromObject(rig.root);
  // Ta med hela rörelsen i ramen (t.ex. hopp och utfall).
  for (let t = 0.1; t < 1; t += 0.1) {
    place(m, poseAt(m, t), anchor);
    box.union(new THREE.Box3().setFromObject(rig.root));
  }
  const c = box.getCenter(new THREE.Vector3());
  // Flytta gubben så att rörelsen är centrerad över plattan.
  anchor = { x: anchor.x - c.x, z: anchor.z - c.z };
  box.translate(new THREE.Vector3(-c.x, 0, -c.z));
  target = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  fitDist = Math.max(2.4, Math.max(size.x, size.y, size.z) * 1.8);
  if (view) setView(m.view ?? "snett");
  renderInfo();
}

let fitDist = 3;
function setView(v: "sida" | "fram" | "snett") {
  const dir = v === "sida" ? new THREE.Vector3(1, 0.22, 0) : v === "fram" ? new THREE.Vector3(0, 0.18, 1) : new THREE.Vector3(0.8, 0.3, 0.8);
  dir.normalize().multiplyScalar(fitDist);
  camera.position.copy(target).add(dir);
  controls.target.copy(target);
  controls.update();
  document.querySelectorAll<HTMLButtonElement>("[data-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === v)));
}

function resize() {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);

const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  if (playing) phase = (phase + (dt * speed) / move.seconds) % 1;
  place(move, poseAt(move, phase), anchor);
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- Gränssnitt

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function renderInfo() {
  const e = getExercise(move.slug);
  if (!e) return;
  $("ex-name").textContent = e.name;
  $("ex-meta").innerHTML = [CATEGORY_LABEL[e.category], EQUIPMENT_LABEL[e.needs], LEVEL_LABEL[e.level], e.perSide ? "Per sida" : ""]
    .filter(Boolean)
    .map((s) => `<span>${esc(s)}</span>`)
    .join("");
  $("ex-instr").textContent = e.instruction;
  $("ex-muscles").innerHTML = move.muscles.map((r) => `<span class="mus">${REGION_LABEL[r]}</span>`).join("");
  $("ex-mistakes").innerHTML = e.mistakes.map((m) => `<li>${esc(m)}</li>`).join("");
  $("ex-why").textContent = e.why;
  document.querySelectorAll<HTMLButtonElement>("[data-slug]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.slug === move.slug)));
  clearMedia();
}

function buildPicker() {
  const list = $("picker");
  list.innerHTML = MOVES.map((m) => {
    const e = getExercise(m.slug);
    return `<button class="chip" data-slug="${m.slug}">${esc(e?.name ?? m.slug)}</button>`;
  }).join("");
  list.addEventListener("click", (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>("[data-slug]");
    if (!b) return;
    const m = MOVES.find((x) => x.slug === b.dataset.slug);
    if (m) {
      setMove(m);
      setTab("3d");
    }
  });
  const ready = new Set(MOVES.map((m) => m.slug));
  const missing = EXERCISES.filter((e) => !ready.has(e.slug));
  $("missing-count").textContent = `${MOVES.length} av ${EXERCISES.length} övningar har 3D just nu`;
  $("missing").innerHTML = missing.map((e) => `<li>${esc(e.name)}</li>`).join("");
}

function setPlaying(p: boolean) {
  playing = p;
  $("play").setAttribute("aria-label", p ? "Pausa" : "Spela");
  $("play").innerHTML = p ? PAUSE : PLAY;
}

const PLAY = `<svg viewBox="0 0 24 24" width="20" height="20"><path d="M7 4.5v15l12-7.5z" fill="currentColor"/></svg>`;
const PAUSE = `<svg viewBox="0 0 24 24" width="20" height="20"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" fill="currentColor"/></svg>`;

// Media: provar idén med egen video/bild per övning. Filen stannar i webbläsaren.
let mediaUrl: string | null = null;
function clearMedia() {
  if (mediaUrl) URL.revokeObjectURL(mediaUrl);
  mediaUrl = null;
  $("media-video").innerHTML = "";
  $("media-image").innerHTML = "";
  $("media-video").hidden = $("media-image").hidden = true;
}
function setTab(t: "3d" | "video" | "bild") {
  document.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === t)));
  $("pane-3d").hidden = t !== "3d";
  $("pane-media").hidden = t === "3d";
  if (t !== "3d") {
    $("media-kind").textContent = t === "video" ? "video" : "bild";
    ($("media-file") as HTMLInputElement).accept = t === "video" ? "video/*" : "image/*";
    $("media-video").hidden = t !== "video" || !$("media-video").innerHTML;
    $("media-image").hidden = t !== "bild" || !$("media-image").innerHTML;
  }
}

function wire() {
  $("play").addEventListener("click", () => setPlaying(!playing));
  document.querySelectorAll<HTMLButtonElement>("[data-view]").forEach((b) =>
    b.addEventListener("click", () => setView(b.dataset.view as "sida" | "fram" | "snett")),
  );
  $("speed").addEventListener("click", () => {
    speed = speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : 1;
    $("speed").textContent = `${speed === 0.25 ? "¼" : speed === 0.5 ? "½" : "1"}×`;
  });
  $("muscles").addEventListener("click", () => {
    showMuscles = !showMuscles;
    $("muscles").setAttribute("aria-pressed", String(showMuscles));
    rig.highlight(showMuscles ? move.muscles : []);
  });
  document.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) =>
    b.addEventListener("click", () => setTab(b.dataset.tab as "3d" | "video" | "bild")),
  );
  $("media-file").addEventListener("change", (ev) => {
    const f = (ev.target as HTMLInputElement).files?.[0];
    if (!f) return;
    clearMedia();
    mediaUrl = URL.createObjectURL(f);
    if (f.type.startsWith("video")) {
      $("media-video").innerHTML = `<video src="${mediaUrl}" controls loop muted playsinline autoplay></video>`;
      setTab("video");
    } else {
      $("media-image").innerHTML = `<img src="${mediaUrl}" alt="Egen bild på övningen">`;
      setTab("bild");
    }
    (ev.target as HTMLInputElement).value = "";
  });
  const scrub = $("scrub") as HTMLInputElement;
  scrub.addEventListener("input", () => {
    setPlaying(false);
    phase = Number(scrub.value) / 1000;
  });
  setInterval(() => {
    if (playing) scrub.value = String(Math.round(phase * 1000));
  }, 100);
}

buildPicker();
wire();
setPlaying(true);
resize();
setMove(MOVES[0]);
setTab("3d");
frame();

// För automatiska tester: hoppa till en övning och fas.
(window as unknown as { lab: unknown }).lab = {
  show(slug: string, t: number, view?: "sida" | "fram" | "snett") {
    const m = MOVES.find((x) => x.slug === slug)!;
    setMove(m, !view);
    if (view) setView(view);
    setPlaying(false);
    phase = t;
  },
  heights() {
    return Object.fromEntries(ALL.map((n) => [n, +(rig.lowest([n])).toFixed(3)]));
  },
};

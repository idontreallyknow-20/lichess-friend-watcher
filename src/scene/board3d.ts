// A chessboard in 3D that is handed one position after another and moves the pieces between them.
// It draws only while something is moving, so an idle board costs nothing.
import {
  ACESFilmicToneMapping, BoxGeometry, BufferAttribute, BufferGeometry, Color, DirectionalLight, Group, InstancedMesh, Matrix4,
  Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PCFSoftShadowMap, PMREMGenerator, PerspectiveCamera, PlaneGeometry, Scene,
  ShadowMaterial, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import piecesUrl from '../assets/pieces.bin?url';

export type Side = 'white' | 'black';
interface Piece { code: string; mesh: Mesh; square: number }
interface Motion { from: number; length: number; step: (t: number) => void; end?: () => void }

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
const smooth = (t: number) => t * t * (3 - 2 * t);
/** 0 is a8 and 63 is h1, the order a FEN reads in. */
const spot = (square: number): [number, number] => [(square % 8) - 3.5, Math.floor(square / 8) - 3.5];
const squareOf = (name: string) => name.charCodeAt(0) - 97 + (8 - Number(name[1])) * 8;

function readFen(fen: string): (string | null)[] {
  const out: (string | null)[] = [];
  for (const c of fen.split(' ')[0]) {
    if (c === '/') continue;
    if (/\d/.test(c)) out.push(...Array<null>(Number(c)).fill(null));
    else out.push(c);
  }
  return out;
}

async function loadPieces(): Promise<Record<string, BufferGeometry>> {
  const res = await fetch(piecesUrl);
  if (!res.ok) throw new Error('The pieces did not load.');
  const file = await res.arrayBuffer();
  const size = new DataView(file).getUint32(0, true);
  const meta: Record<string, [number, number]> = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size)));
  const all = Object.values(meta);
  const vertices = all.reduce((n, m) => n + m[0], 0);
  const corners = all.reduce((n, m) => n + m[1], 0);
  let p = 4 + size, i = p + vertices * 6, n = i + corners * 2;
  const out: Record<string, BufferGeometry> = {};
  for (const [name, [count, indices]] of Object.entries(meta)) {
    const at = new Float32Array(new Int16Array(file.slice(p, p + count * 6))).map((v) => v / 14000);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(at, 3));
    g.setAttribute('normal', new BufferAttribute(new Int8Array(file.slice(n, n + count * 3)), 3, true));
    g.setIndex(new BufferAttribute(new Uint16Array(file.slice(i, i + indices * 2)), 1));
    out[name] = g;
    p += count * 6; i += indices * 2; n += count * 3;
  }
  return out;
}

export async function createBoard(canvas: HTMLCanvasElement) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const shapes = await loadPieces();
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.38;
  const sun = new DirectionalLight(0xfff6ea, 2.7);
  sun.position.set(-6.5, 10, -3.5);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -7.5, right: 7.5, top: 7.5, bottom: -7.5, near: 1, far: 28 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 5;
  scene.add(sun, sun.target);

  // the board turns with its light fixed, so that Black's side is lit as well as White's
  const table = new Group();
  scene.add(table);
  const light = new MeshStandardMaterial({ roughness: 0.55 });
  const dark = new MeshStandardMaterial({ roughness: 0.42 });
  const flag = new MeshStandardMaterial({ roughness: 0.5 });
  const edge = new MeshStandardMaterial({ roughness: 0.5 });
  const white = new MeshPhysicalMaterial({ roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const black = new MeshPhysicalMaterial({ roughness: 0.26, clearcoat: 0.9, clearcoatRoughness: 0.18 });

  const tile = new BoxGeometry(1, 0.12, 1);
  const place = new Matrix4();
  for (const tone of [0, 1]) {
    const tiles = new InstancedMesh(tile, tone ? dark : light, 32);
    let k = 0;
    for (let s = 0; s < 64; s++) if (((s % 8) + Math.floor(s / 8)) % 2 === tone) { const [x, z] = spot(s); tiles.setMatrixAt(k++, place.makeTranslation(x, -0.06, z)); }
    tiles.receiveShadow = true;
    table.add(tiles);
  }
  const slab = new Mesh(new BoxGeometry(8.24, 0.42, 8.24), edge);
  slab.position.y = -0.27;
  slab.castShadow = slab.receiveShadow = true;
  table.add(slab);
  const floor = new Mesh(new PlaneGeometry(60, 60), new ShadowMaterial({ opacity: 0.3 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.478;
  floor.receiveShadow = true;
  scene.add(floor);
  const marks = [0, 1].map(() => {
    const m = new Mesh(new BoxGeometry(1, 0.02, 1), flag);
    m.receiveShadow = true;
    m.visible = false;
    table.add(m);
    return m;
  });

  const camera = new PerspectiveCamera(26, 1, 1, 60);
  let pieces: Piece[] = [];
  let motions: Motion[] = [];
  let raf = 0, dead = false, turn = 0;
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };

  function aim() {
    // far enough that the whole board fits, whatever the shape of the window
    const wide = camera.aspect, lift = 0.92 + lean.y * 0.06, side = lean.x * 0.13;
    const far = (wide > 1 ? 22.5 : 21.4 / Math.max(0.55, wide)) * (wide < 1 ? 0.99 : 1);
    camera.position.set(Math.sin(side) * Math.cos(lift) * far, Math.sin(lift) * far, Math.cos(side) * Math.cos(lift) * far);
    camera.lookAt(0, 0.12, 0.1);
  }
  function draw(now: number) {
    raf = 0;
    if (dead) return;
    const running = motions;
    motions = [];
    for (const m of running) {
      const t = (now - m.from) / m.length;
      if (t < 0) motions.push(m);
      else if (t < 1) { m.step(t); motions.push(m); }
      else { m.step(1); m.end?.(); }
    }
    lean.x += (lean.tx - lean.x) * 0.09;
    lean.y += (lean.ty - lean.y) * 0.09;
    aim();
    renderer.render(scene, camera);
    if (motions.length || Math.abs(lean.tx - lean.x) + Math.abs(lean.ty - lean.y) > 0.004) ask();
  }
  function ask() { if (!raf && !dead) raf = requestAnimationFrame(draw); }
  function move(length: number, step: (t: number) => void, end?: () => void, wait = 0) {
    if (still || document.hidden) { step(1); end?.(); ask(); return; }
    motions.push({ from: performance.now() + wait, length, step, end });
    ask();
  }

  function add(code: string, square: number): Piece {
    const mesh = new Mesh(shapes[code.toLowerCase()], code === code.toLowerCase() ? black : white);
    const [x, z] = spot(square);
    mesh.position.set(x, 0, z);
    // knights turn partly side-on, so that they read as knights from either end
    mesh.rotation.y = code === 'n' ? -0.75 : code === 'N' ? 0.75 : 0;
    mesh.castShadow = mesh.receiveShadow = true;
    table.add(mesh);
    const piece = { code, mesh, square };
    pieces.push(piece);
    return piece;
  }
  function take(piece: Piece, wait: number) {
    pieces = pieces.filter((p) => p !== piece);
    const { mesh } = piece, x = mesh.position.x, z = mesh.position.z, way = (x < 0 ? -1 : 1);
    move(420, (t) => {
      mesh.position.set(x + way * t * 0.9, Math.sin(t * Math.PI) * 0.5, z);
      mesh.rotation.z = -way * t * 1.5;
      mesh.scale.setScalar(Math.max(0.001, 1 - t * t * t));
    }, () => table.remove(mesh), wait);
  }
  function slide(piece: Piece, to: number) {
    const { mesh } = piece, x0 = mesh.position.x, z0 = mesh.position.z, [x1, z1] = spot(to);
    const far = Math.hypot(x1 - x0, z1 - z0), high = piece.code.toLowerCase() === 'n' ? 1.5 : 0.28 + far * 0.05;
    piece.square = to;
    move(240 + far * 28, (t) => {
      const s = smooth(t);
      mesh.position.set(x0 + (x1 - x0) * s, Math.sin(Math.PI * s) * high, z0 + (z1 - z0) * s);
    });
  }

  function setMarks(last: string | null) {
    marks.forEach((m, i) => {
      m.visible = !!last;
      if (!last) return;
      const [x, z] = spot(squareOf(last.slice(i * 2, i * 2 + 2)));
      m.position.set(x, 0, z);
    });
  }

  /** Put up a new game: the old pieces go and the new ones drop in, file by file. */
  function setUp(fen: string, side: Side, last: string | null = null) {
    motions = motions.filter((m) => { m.step(1); m.end?.(); return false; });
    pieces.forEach((p) => table.remove(p.mesh));
    pieces = [];
    setMarks(last);
    readFen(fen).forEach((code, square) => {
      if (!code) return;
      const { mesh } = add(code, square);
      const wait = still ? 0 : (square % 8) * 28 + Math.floor(square / 8) * 18;
      if (!still && !document.hidden) mesh.visible = false;
      move(420, (t) => {
        mesh.visible = true;
        const fall = 1 - t;
        mesh.position.y = fall * fall * 2.6;
        mesh.scale.setScalar(Math.min(1, 0.4 + t));
      }, undefined, wait);
    });
    const goal = side === 'black' ? Math.PI : 0, was = turn;
    if (goal !== was) move(900, (t) => { table.rotation.y = turn = was + (goal - was) * smooth(t); });
    ask();
  }

  /** Go to the next position. Works from the difference, so castling, en passant and promotion need no rules. */
  function play(fen: string, last: string | null) {
    const next = readFen(fen);
    const now: (string | null)[] = Array(64).fill(null);
    pieces.forEach((p) => { now[p.square] = p.code; });
    const gone = pieces.filter((p) => next[p.square] !== p.code);
    const need: { code: string; square: number }[] = [];
    next.forEach((code, square) => { if (code && now[square] !== code) need.push({ code, square }); });
    if (need.length > 4 || gone.length > 5) { sync(next); setMarks(last); return; }
    for (const n of need) {
      let i = gone.findIndex((p) => p.code === n.code);
      const pawn = n.code === n.code.toUpperCase() ? 'P' : 'p';
      if (i < 0) i = gone.findIndex((p) => p.code === pawn && Math.abs((p.square % 8) - (n.square % 8)) < 2);
      const [mover] = i < 0 ? [] : gone.splice(i, 1);
      if (!mover) { add(n.code, n.square); continue; }
      slide(mover, n.square);
      if (mover.code !== n.code) { mover.code = n.code; mover.mesh.geometry = shapes[n.code.toLowerCase()]; }
    }
    gone.forEach((p) => take(p, 120));
    setMarks(last);
    ask();
  }
  function sync(next: (string | null)[]) {
    pieces.forEach((p) => table.remove(p.mesh));
    pieces = [];
    next.forEach((code, square) => { if (code) add(code, square); });
    ask();
  }

  function paint() {
    const css = getComputedStyle(document.documentElement), get = (n: string) => css.getPropertyValue(n).trim();
    const ground = new Color(get('--ground')), ink = new Color(get('--dark')), paper = new Color(get('--light'));
    light.color.copy(paper).lerp(ground, 0.16);
    dark.color.copy(ink).lerp(ground, 0.42);
    edge.color.copy(ink);
    white.color.copy(paper).multiplyScalar(0.8);
    black.color.copy(ink).multiplyScalar(0.55);
    flag.color.set(get('--flag'));
    ask();
  }
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    ask();
  }
  const watcher = new ResizeObserver(size);
  watcher.observe(canvas);
  const theme = new MutationObserver(paint);
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const onMove = (e: PointerEvent) => {
    lean.tx = (e.clientX / window.innerWidth) * 2 - 1;
    lean.ty = 1 - (e.clientY / window.innerHeight) * 2;
    ask();
  };
  if (!still && window.matchMedia('(pointer: fine)').matches) window.addEventListener('pointermove', onMove, { passive: true });

  paint();
  size();
  setUp(START, 'white');

  return {
    setUp,
    play,
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      watcher.disconnect();
      theme.disconnect();
      window.removeEventListener('pointermove', onMove);
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
export type Board = Awaited<ReturnType<typeof createBoard>>;

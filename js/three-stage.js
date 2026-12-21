// 3D-scener: terninger (med raflebæger) og flaske. Three.js hentes kun, når det skal bruges.
// Kan telefonen ikke lave 3D, bruges flade terninger og en tegnet flaske i stedet.
import { h, rollDie, reducedMotion, die2d, clear, diceHit } from './ui.js?v=mxxn0rtq';

let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = Promise.all([
      import('three'),
      import('three/addons/geometries/RoundedBoxGeometry.js'),
    ]).then(([THREE, rb]) => ({ THREE, RoundedBoxGeometry: rb.RoundedBoxGeometry }));
  }
  return threePromise;
}
// På dårligt net i byen venter vi ikke på 3D: efter seks sekunder bruges de flade terninger.
function loadThreeSoon(ms = 6000) {
  return Promise.race([loadThree(), new Promise((_, no) => setTimeout(() => no(new Error('for langsomt')), ms))]);
}

const IVORY = '#f4ecd8';
const INK = '#0b1f19';
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const dur = (ms) => (reducedMotion() ? Math.min(ms, 160) : ms);

// ---------- Fælles scene med tweens og "tegn kun når noget bevæger sig" ----------
function makeStage(THREE, container, { fov = 32 } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.domElement.className = 'stage-canvas';
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);

  scene.add(new THREE.HemisphereLight(0xfff4dd, 0x12352b, 1.25));
  const sun = new THREE.DirectionalLight(0xffffff, 2.3);
  sun.position.set(-3.5, 9, 4.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -7;
  sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7;
  sun.shadow.camera.bottom = -7;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 30;
  sun.shadow.radius = 4;
  scene.add(sun);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.38 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const tweens = new Set();
  let running = false;
  let dirty = true;
  let disposed = false;
  let onResize = () => {};

  const frame = () => {
    const now = performance.now();
    for (const tw of [...tweens]) {
      const t = Math.min(1, (now - tw.t0) / tw.ms);
      if (t < 0) continue;
      tw.update(t);
      if (t >= 1) {
        tweens.delete(tw);
        tw.resolve();
      }
    }
    renderer.render(scene, camera);
    dirty = false;
    if (!tweens.size) {
      running = false;
      renderer.setAnimationLoop(null);
    }
  };
  const kick = () => {
    if (disposed) return;
    dirty = true;
    if (!running) {
      running = true;
      renderer.setAnimationLoop(frame);
    }
  };
  renderer.domElement.addEventListener('webglcontextrestored', kick);
  const tween = (ms, update, delay = 0) =>
    new Promise((resolve) => {
      if (disposed) return resolve();
      tweens.add({ t0: performance.now() + delay, ms: Math.max(1, ms), update, resolve });
      kick();
    });

  const resize = () => {
    const w = container.clientWidth || 300;
    const hgt = container.clientHeight || 220;
    renderer.setSize(w, hgt, false);
    camera.aspect = w / hgt;
    onResize(w / hgt);
    camera.updateProjectionMatrix();
    kick();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  return {
    THREE,
    renderer,
    scene,
    camera,
    tween,
    kick,
    setResize(fn) {
      onResize = fn;
      resize();
    },
    dispose() {
      disposed = true;
      ro.disconnect();
      for (const tw of tweens) tw.resolve();
      tweens.clear();
      renderer.setAnimationLoop(null);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        mats.forEach((m) => {
          if (m.map) m.map.dispose();
          m.dispose();
        });
      });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

// ---------- Terningens sider ----------
const PIP_POS = {
  1: [[0.5, 0.5]],
  2: [[0.27, 0.27], [0.73, 0.73]],
  3: [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]],
  4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
  5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
  6: [[0.27, 0.25], [0.73, 0.25], [0.27, 0.5], [0.73, 0.5], [0.27, 0.75], [0.73, 0.75]],
};
function faceTexture(THREE, value) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = IVORY;
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = value === 1 ? '#d4372f' : INK;
  for (const [x, y] of PIP_POS[value]) {
    g.beginPath();
    g.arc(x * 256, y * 256, value === 1 ? 34 : 24, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
// Materialerækkefølge på en kasse: +x, -x, +y, -y, +z, -z. Modsatte sider giver 7.
const FACE_ORDER = [2, 5, 1, 6, 3, 4];
const FACE_NORMAL = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [1, 0, 0], 5: [-1, 0, 0], 3: [0, 0, 1], 4: [0, 0, -1] };

function layoutFor(n) {
  const gap = 1.55;
  const rows = n <= 3 ? [n] : n === 4 ? [2, 2] : n === 5 ? [3, 2] : [3, 3];
  const out = [];
  rows.forEach((cols, r) => {
    for (let c = 0; c < cols; c++) {
      out.push([(c - (cols - 1) / 2) * gap, (r - (rows.length - 1) / 2) * gap]);
    }
  });
  return { pos: out, halfW: (Math.max(...rows) * gap) / 2 + 0.5, halfD: (rows.length * gap) / 2 + 0.5 };
}

// ---------- Terninger ----------
// createDice(container, { count, cup }) -> Promise<api>
// api: values, roll(), setCount(n), setState(i, 'free'|'held'|'locked'), state(i), onTap, cup(pos), shakeRoll(), dispose()
export async function createDice(container, opts = {}) {
  container.classList.add('stage');
  try {
    const { THREE, RoundedBoxGeometry } = await loadThreeSoon();
    if (!container.isConnected) return fallbackDice(container, opts);
    return webglDice(THREE, RoundedBoxGeometry, container, opts);
  } catch (err) {
    return fallbackDice(container, opts);
  }
}

function webglDice(THREE, RoundedBoxGeometry, container, { count = 2, cup = false }) {
  const stage = makeStage(THREE, container);
  const { scene, camera, tween } = stage;
  const geo = new RoundedBoxGeometry(1, 1, 1, 5, 0.14);
  const textures = {};
  for (let v = 1; v <= 6; v++) textures[v] = faceTexture(THREE, v);
  const up = new THREE.Vector3(0, 1, 0);
  const dice = [];
  let layout = layoutFor(count);

  const api = { values: [], onTap: null, busy: false, is3d: true };

  const makeDie = () => {
    const mats = FACE_ORDER.map((v) => new THREE.MeshStandardMaterial({ map: textures[v], roughness: 0.32, metalness: 0.02 }));
    const mesh = new THREE.Mesh(geo, mats);
    mesh.castShadow = true;
    scene.add(mesh);
    return { mesh, mats, value: 1, state: 'free' };
  };
  const quatFor = (value) => {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...FACE_NORMAL[value]), up);
    const yaw = new THREE.Quaternion().setFromAxisAngle(up, (Math.random() - 0.5) * 0.7 + (Math.floor(Math.random() * 4) * Math.PI) / 2);
    return yaw.multiply(q);
  };
  const paint = (d) => {
    const col = d.state === 'held' ? 0xffa24a : d.state === 'locked' ? 0x8fa398 : 0xffffff;
    d.mats.forEach((m) => m.color.setHex(col));
    const s = d.state === 'free' ? 1 : 0.9;
    d.mesh.scale.setScalar(s);
    d.mesh.position.y = 0.5 * s;
    stage.kick();
  };
  const place = () => {
    layout = layoutFor(dice.length);
    dice.forEach((d, i) => {
      d.home = layout.pos[i];
      d.mesh.position.set(d.home[0], 0.5, d.home[1]);
    });
    fit();
  };
  let aspect = 1;
  const fit = () => {
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const padW = cup ? 2.9 : layout.halfW + 0.25;
    const padD = cup ? 3.4 : layout.halfD + 0.3;
    const dist = Math.max(padW / (tan * aspect), padD / tan) * 1.08;
    const dir = new THREE.Vector3(0, 1, cup ? 0.62 : 0.3).normalize();
    camera.position.copy(dir.multiplyScalar(dist));
    camera.lookAt(0, cup ? 0.9 : 0.3, 0);
    camera.updateProjectionMatrix();
  };
  const setCount = (n) => {
    while (dice.length < n) dice.push(makeDie());
    while (dice.length > n) {
      const d = dice.pop();
      scene.remove(d.mesh);
      d.mats.forEach((m) => m.dispose());
    }
    dice.forEach((d) => {
      d.state = 'free';
      d.mesh.quaternion.copy(quatFor(d.value));
      paint(d);
    });
    api.values = dice.map((d) => d.value);
    place();
    stage.kick();
  };

  // Raflebæger
  let cupGroup = null;
  let cupPos = 'off';
  const CUP = {
    down: { y: 0, z: 0, rx: 0 },
    peek: { y: 1.5, z: -1.7, rx: -0.62 },
    off: { y: 3.2, z: -5.4, rx: -1.15 },
  };
  if (cup) {
    cupGroup = new THREE.Group();
    const leather = new THREE.MeshStandardMaterial({ color: 0x7a4526, roughness: 0.78, side: THREE.DoubleSide });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.95, 2.7, 48, 1, true), leather);
    wall.position.y = 1.35;
    const top = new THREE.Mesh(new THREE.CircleGeometry(1.45, 48), leather);
    top.rotation.x = -Math.PI / 2;
    top.position.y = 2.7;
    const brass = new THREE.MeshStandardMaterial({ color: 0xf5b841, roughness: 0.35, metalness: 0.6 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.07, 10, 48), brass);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.07;
    const band2 = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.05, 10, 48), brass);
    band2.rotation.x = Math.PI / 2;
    band2.position.y = 2.5;
    [wall, top, band, band2].forEach((m) => {
      m.castShadow = true;
      cupGroup.add(m);
    });
    scene.add(cupGroup);
    const p = CUP.off;
    cupGroup.position.set(0, p.y, p.z);
    cupGroup.rotation.x = p.rx;
  }
  api.cupPos = () => cupPos;
  let cupGen = 0;
  api.cup = (pos, ms = 420) => {
    if (!cupGroup || pos === cupPos) return Promise.resolve();
    const a = { y: cupGroup.position.y, z: cupGroup.position.z, rx: cupGroup.rotation.x };
    const b = CUP[pos];
    cupPos = pos;
    const gen = ++cupGen;
    return tween(dur(ms), (t) => {
      if (gen !== cupGen) return;
      const e = easeInOut(t);
      cupGroup.position.set(0, a.y + (b.y - a.y) * e, a.z + (b.z - a.z) * e);
      cupGroup.rotation.set(a.rx + (b.rx - a.rx) * e, 0, 0);
    });
  };
  // Ryst bægeret og slå i skjul.
  api.shakeRoll = async () => {
    api.busy = true;
    await api.cup('down', 300);
    dice.forEach((d) => {
      d.value = rollDie();
      d.mesh.quaternion.copy(quatFor(d.value));
      const a = Math.random() * Math.PI * 2;
      const r = dice.length > 1 ? 0.62 + Math.random() * 0.2 : 0;
      d.home = [Math.cos(a) * r, Math.sin(a) * r];
    });
    if (dice.length === 2) {
      const a = Math.random() * Math.PI;
      dice[0].home = [Math.cos(a) * 0.72, Math.sin(a) * 0.72];
      dice[1].home = [-Math.cos(a) * 0.72, -Math.sin(a) * 0.72];
    }
    dice.forEach((d) => d.mesh.position.set(d.home[0], 0.5, d.home[1]));
    api.values = dice.map((d) => d.value);
    await tween(dur(720), (t) => {
      const k = Math.sin(t * Math.PI * 9) * (1 - t);
      cupGroup.position.set(k * 0.38, Math.abs(k) * 0.22, Math.cos(t * Math.PI * 7) * (1 - t) * 0.2);
      cupGroup.rotation.set(0, 0, k * 0.16);
    });
    cupGroup.position.set(0, 0, 0);
    cupGroup.rotation.set(0, 0, 0);
    stage.kick();
    api.busy = false;
    return api.values.slice();
  };

  api.setCount = setCount;
  api.state = (i) => dice[i] && dice[i].state;
  api.setState = (i, s) => {
    if (!dice[i]) return;
    dice[i].state = s;
    paint(dice[i]);
  };
  api.setValues = (vals) => {
    vals.forEach((v, i) => {
      if (!dice[i]) return;
      dice[i].value = v;
      dice[i].mesh.quaternion.copy(quatFor(v));
    });
    api.values = dice.map((d) => d.value);
    stage.kick();
  };
  // Slår alle frie terninger. Returnerer de nye værdier for alle terninger.
  // Kastet er regnet som fysik: terningen falder med tyngdekraft, hopper med tab af fart ved hvert
  // nedslag, bremses af bordet og glider det sidste stykke. Lyden spilles præcis ved hvert nedslag.
  const mTmp = new THREE.Matrix4();
  const qTumble = new THREE.Quaternion();
  const qYaw = new THREE.Quaternion();
  // Areal under en stykkevis lineær fartkurve fra 0 til tid.
  const area = (pieces, time) => {
    let sum = 0;
    for (const p of pieces) {
      if (time <= p.a) break;
      const x = Math.min(time, p.b) - p.a;
      const len = p.b - p.a;
      sum += p.s0 * x + ((p.s1 - p.s0) * x * x) / (2 * len);
    }
    return sum;
  };
  api.roll = async () => {
    if (api.busy) return api.values.slice();
    api.busy = true;
    const G = 34;
    const still = dur(1000) < 200;
    // Kastet kommer altid nede fra, mod spilleren. Vinkel, længde og kraft trækkes på ny hver gang.
    const throwX = (Math.random() - 0.5) * 3.4;
    const throwZ = 4.2 + Math.random() * 2.2;
    const power = 0.75 + Math.random() * 0.6;
    const plans = [];
    dice.forEach((d) => {
      if (d.state !== 'free') return;
      d.value = rollDie();
      const qEnd = quatFor(d.value);
      if (still) {
        d.mesh.quaternion.copy(qEnd);
        d.mesh.position.set(d.home[0], 0.5, d.home[1]);
        return;
      }
      // Hver terning har sin egen højde, sit eget spring og sin egen rotation.
      const h0 = (1.5 + Math.random() * 1.9) * power;
      const rest = 0.3 + Math.random() * 0.28;
      const T0 = Math.sqrt((2 * h0) / G);
      let v = Math.sqrt(2 * G * h0);
      const hops = [];
      const impacts = [];
      let tt = T0;
      for (let k = 0; k < 5; k++) {
        impacts.push({ t: tt, v, done: false });
        v *= rest;
        if (v < 1.3) break;
        const air = (2 * v) / G;
        hops.push({ t0: tt, air, v });
        tt += air;
      }
      const spin = [{ a: 0, b: T0, s0: 1, s1: 1 }];
      hops.forEach((hp, k) => spin.push({ a: hp.t0, b: hp.t0 + hp.air, s0: Math.pow(0.55, k + 1), s1: Math.pow(0.55, k + 1) }));
      plans.push({
        d, qEnd, h0, T0, hops, impacts, spin,
        tLast: tt,
        spinAll: area(spin, tt),
        turns: (0.7 + Math.random() * 2.6) * power * Math.PI * 2 * (Math.random() < 0.5 ? -1 : 1),
        yawAll: (Math.random() - 0.5) * 5,
        axis: new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.6, Math.random() - 0.5).normalize(),
        toX: d.home[0] + (Math.random() - 0.5) * 0.24,
        toZ: d.home[1] + (Math.random() - 0.5) * 0.24,
        rate: 0.82 + Math.random() * 0.4,
      });
    });
    // Alle terninger følger samme bane hen over bordet, bare forskudt til hver sin plads.
    // Så holder de afstand hele vejen og kan ikke ramme hinanden.
    const total = plans.reduce((m, pl) => Math.max(m, pl.tLast), 0) + 0.22 + Math.random() * 0.14;
    const curve = 1.8 + Math.random() * 1.2;
    const jobs = plans.map((pl) =>
      tween(total * 1000, (t) => {
        const { d } = pl;
        const time = t * total;
        const p = t >= 1 ? 1 : 1 - Math.pow(1 - t, curve);
        let hgt = 0;
        if (time < pl.T0) hgt = pl.h0 - 0.5 * G * time * time;
        else {
          for (const hp of pl.hops) {
            const tau = time - hp.t0;
            if (tau >= 0 && tau < hp.air) hgt = hp.v * tau - 0.5 * G * tau * tau;
          }
        }
        const left = t >= 1 ? 0 : 1 - area(pl.spin, Math.min(time, pl.tLast)) / pl.spinAll;
        qTumble.setFromAxisAngle(pl.axis, left * pl.turns);
        qYaw.setFromAxisAngle(up, (1 - p) * pl.yawAll);
        d.mesh.quaternion.copy(qYaw).multiply(qTumble).multiply(pl.qEnd);
        // En terning på højkant har centrum højere oppe. Så rammer hjørnet bordet, ikke midten.
        const e = mTmp.makeRotationFromQuaternion(d.mesh.quaternion).elements;
        const support = 0.5 * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9]));
        d.mesh.position.set(pl.toX + throwX * (1 - p), Math.max(0, hgt) + support, pl.toZ + throwZ * (1 - p));
        for (let k = 0; k < pl.impacts.length; k++) {
          const im = pl.impacts[k];
          if (!im.done && time >= im.t) {
            im.done = true;
            // Hakker billedet, er nedslaget allerede forbi, og så er stilhed bedre end en forsinket lyd.
            if (time - im.t < 0.12) diceHit(Math.min(1, im.v / 13), pl.rate * (1 + k * 0.07));
          }
        }
      }),
    );
    await Promise.all(jobs);
    stage.kick();
    api.values = dice.map((d) => d.value);
    api.busy = false;
    return api.values.slice();
  };

  // Tryk på en terning
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  const onDown = (e) => {
    if (!api.onTap || api.busy) return;
    const r = stage.renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    // Lidt større trykflade end selve terningen: nærmeste terning inden for 0,95.
    const hit = ray.ray.intersectPlane(new THREE.Plane(up, -0.5), new THREE.Vector3());
    if (!hit) return;
    let best = -1;
    let bestD = 0.95;
    dice.forEach((d, i) => {
      const dd = Math.hypot(d.mesh.position.x - hit.x, d.mesh.position.z - hit.z);
      if (dd < bestD) {
        bestD = dd;
        best = i;
      }
    });
    if (best >= 0) api.onTap(best);
  };
  stage.renderer.domElement.addEventListener('pointerdown', onDown);

  stage.setResize((a) => {
    aspect = a;
    fit();
  });
  container.classList.add('is-ready');
  setCount(count);
  dice.forEach((d) => (d.value = rollDie()));
  api.setValues(dice.map((d) => d.value));
  api.dispose = () => {
    stage.renderer.domElement.removeEventListener('pointerdown', onDown);
    Object.values(textures).forEach((t) => t.dispose());
    stage.dispose();
    container.classList.remove('stage');
  };
  return api;
}

// ---------- Reserve uden 3D ----------
function fallbackDice(container, { count = 2, cup = false }) {
  const row = h('div', { class: 'fb-dice' });
  const cupEl = cup ? h('div', { class: 'fb-cup', 'data-pos': 'off' }, h('span', {}, 'Bæger')) : null;
  const wrap = h('div', { class: 'fb-stage' }, row, cupEl);
  container.append(wrap);
  let values = [];
  let states = [];
  let cupPos = 'off';
  const api = { values: [], onTap: null, busy: false, is3d: false };
  const draw = (rolling) => {
    clear(row);
    values.forEach((v, i) => {
      const d = die2d(v, 'die2d-big ' + (states[i] !== 'free' ? 'is-' + states[i] : '') + (rolling && states[i] === 'free' ? ' is-rolling' : ''));
      const b = h('button', { class: 'fb-die', type: 'button', 'aria-pressed': states[i] === 'held' ? 'true' : 'false', onclick: () => api.onTap && !api.busy && api.onTap(i) }, d);
      row.append(b);
    });
    api.values = values.slice();
  };
  api.setCount = (n) => {
    values = Array.from({ length: n }, (_, i) => values[i] || rollDie());
    states = Array.from({ length: n }, () => 'free');
    draw();
  };
  api.state = (i) => states[i];
  api.setState = (i, s) => {
    states[i] = s;
    draw();
  };
  api.setValues = (v) => {
    values = v.slice();
    draw();
  };
  api.roll = async () => {
    if (api.busy) return values.slice();
    api.busy = true;
    values = values.map((v, i) => (states[i] === 'free' ? rollDie() : v));
    draw(true);
    await new Promise((r) => setTimeout(r, dur(520)));
    draw();
    api.busy = false;
    return values.slice();
  };
  api.cupPos = () => cupPos;
  api.cup = async (pos) => {
    cupPos = pos;
    if (cupEl) cupEl.dataset.pos = pos;
    await new Promise((r) => setTimeout(r, dur(300)));
  };
  api.shakeRoll = async () => {
    api.busy = true;
    await api.cup('down');
    values = values.map(() => rollDie());
    draw();
    if (cupEl) {
      cupEl.classList.add('is-shaking');
      await new Promise((r) => setTimeout(r, dur(650)));
      cupEl.classList.remove('is-shaking');
    }
    api.busy = false;
    return values.slice();
  };
  api.dispose = () => {
    wrap.remove();
    container.classList.remove('stage');
  };
  api.setCount(count);
  return api;
}

// ---------- Flaske ----------
// createBottle(container) -> Promise<{ spinTo(deg, ms), angle, dispose }>
// Vinkel i grader, 0 = flaskehalsen peger op på skærmen, med uret.
export async function createBottle(container) {
  container.classList.add('stage');
  try {
    const { THREE } = await loadThreeSoon();
    if (!container.isConnected) throw new Error('væk');
    return webglBottle(THREE, container);
  } catch {
    return fallbackBottle(container);
  }
}

function webglBottle(THREE, container) {
  const stage = makeStage(THREE, container, { fov: 30 });
  const { scene, camera, tween } = stage;
  camera.up.set(0, 0, -1);
  const pts = [
    [0.0, -1.9], [0.62, -1.9], [0.7, -1.8], [0.7, 0.1], [0.66, 0.45], [0.4, 0.95], [0.27, 1.25], [0.25, 1.95], [0.3, 2.0], [0.3, 2.12], [0.0, 2.12],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const glass = new THREE.MeshStandardMaterial({ color: 0x2f9f6b, roughness: 0.16, metalness: 0.15, emissive: 0x0c3a26, emissiveIntensity: 0.5 });
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), glass);
  body.castShadow = true;
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.715, 0.715, 1.0, 40, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.7 }),
  );
  label.position.y = -0.85;
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.16, 24),
    new THREE.MeshStandardMaterial({ color: 0xf5b841, roughness: 0.35, metalness: 0.7 }),
  );
  cap.position.y = 2.1;
  const lying = new THREE.Group();
  lying.add(body, label, cap);
  lying.rotation.x = -Math.PI / 2; // halsen peger mod -z = op på skærmen
  lying.position.y = 0.7;
  const spinner = new THREE.Group();
  spinner.add(lying);
  scene.add(spinner);

  stage.setResize((aspect) => {
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const dist = Math.max(2.6 / (tan * aspect), 2.6 / tan);
    camera.position.set(0, dist, 0.001);
    camera.lookAt(0, 0, 0);
  });

  const api = { angle: 0, is3d: true };
  const apply = () => {
    spinner.rotation.y = (-api.angle * Math.PI) / 180;
    lying.rotation.y = (api.angle * Math.PI) / 90; // flasken ruller lidt om sig selv
  };
  api.spinTo = (deg, ms = 3600) => {
    const from = api.angle;
    return tween(dur(ms), (t) => {
      const e = 1 - Math.pow(1 - t, 4);
      api.angle = from + (deg - from) * e;
      apply();
    });
  };
  api.dispose = () => {
    stage.dispose();
    container.classList.remove('stage');
  };
  container.classList.add('is-ready');
  apply();
  stage.kick();
  return api;
}

function fallbackBottle(container) {
  const el = h('div', {
    class: 'fb-bottle',
    html: '<svg viewBox="0 0 60 200" aria-hidden="true"><path d="M24 4h12v8l-2 4v36c0 12 12 18 12 34v96c0 8-4 12-12 12H26c-8 0-12-4-12-12V86c0-16 12-22 12-34V16l-2-4z" fill="#2f9f6b"/><rect x="15" y="110" width="30" height="46" rx="3" fill="#f4ecd8"/><rect x="23" y="2" width="14" height="10" rx="2" fill="#f5b841"/></svg>',
  });
  container.append(el);
  const api = { angle: 0, is3d: false };
  api.spinTo = (deg, ms = 3600) =>
    new Promise((resolve) => {
      const d = dur(ms);
      el.style.transition = `transform ${d}ms cubic-bezier(.12,.72,.1,1)`;
      el.style.transform = `rotate(${deg}deg)`;
      api.angle = deg;
      setTimeout(resolve, d + 30);
    });
  api.dispose = () => {
    el.remove();
    container.classList.remove('stage');
  };
  return api;
}

// ---------- Mønt ----------
// createCoin(container) -> Promise<api | null>. api: flip() -> Promise<'Krone' | 'Plat'>, dispose().
// Kan telefonen ikke lave 3D, returneres null, og den flade mønt bruges i stedet.
export async function createCoin(container) {
  try {
    const { THREE } = await loadThreeSoon();
    if (!container.isConnected) return null;
    container.classList.add('stage');
    return webglCoin(THREE, container);
  } catch {
    return null;
  }
}

function coinTexture(THREE, side) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const krone = side === 'Krone';
  g.fillStyle = krone ? '#f5b841' : '#efe2bd';
  g.fillRect(0, 0, 512, 512);
  // Cylinderens endeflader har drejede UV'er, så motivet drejes, så det står ret op set fra spilleren.
  g.translate(256, 256);
  g.rotate(krone ? -Math.PI / 2 : Math.PI / 2);
  g.translate(-256, -256);
  // Rand og prikker langs kanten
  g.strokeStyle = krone ? '#b9801a' : '#a8996f';
  g.lineWidth = 14;
  g.beginPath();
  g.arc(256, 256, 226, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = krone ? '#b9801a' : '#a8996f';
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    g.beginPath();
    g.arc(256 + Math.cos(a) * 198, 256 + Math.sin(a) * 198, 5, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = krone ? '#5a3a06' : '#4a4128';
  if (krone) {
    // En enkel krone
    g.beginPath();
    g.moveTo(150, 250);
    g.lineTo(150, 150);
    g.lineTo(203, 205);
    g.lineTo(256, 130);
    g.lineTo(309, 205);
    g.lineTo(362, 150);
    g.lineTo(362, 250);
    g.closePath();
    g.fill();
    g.fillRect(150, 262, 212, 26);
  } else {
    g.font = '800 190px "Bricolage Grotesque", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('1', 256, 205);
  }
  g.font = '800 62px "Bricolage Grotesque", system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(side, 256, 360);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function webglCoin(THREE, container) {
  const stage = makeStage(THREE, container, { fov: 30 });
  const { scene, camera, tween } = stage;
  const R = 1.35;
  const TH = 0.17;
  const edge = new THREE.MeshStandardMaterial({ color: 0xc9952a, roughness: 0.4, metalness: 0.75 });
  const top = new THREE.MeshStandardMaterial({ map: coinTexture(THREE, 'Krone'), roughness: 0.42, metalness: 0.35 });
  const bottom = new THREE.MeshStandardMaterial({ map: coinTexture(THREE, 'Plat'), roughness: 0.42, metalness: 0.35 });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(R, R, TH, 64), [edge, top, bottom]);
  coin.castShadow = true;
  // spinner vender mønten (krone/plat), wob giver vuggen til sidst, og yaw drejer den fladt på bordet.
  const yaw = new THREE.Group();
  const wob = new THREE.Group();
  wob.add(coin);
  yaw.add(wob);
  scene.add(yaw);
  yaw.position.y = TH / 2;

  stage.setResize((aspect) => {
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const dist = Math.max(2.1 / (tan * aspect), 2.2 / tan);
    camera.position.copy(new THREE.Vector3(0, 1, 0.42).normalize().multiplyScalar(dist));
    camera.lookAt(0, 0.9, 0);
    camera.updateProjectionMatrix();
  });

  let side = 'Krone';
  let busy = false;
  const G = 22;
  const wobAxis = new THREE.Vector3();
  const api = {
    is3d: true,
    // Vis en bestemt side uden kast (når den flade mønt allerede har vist et resultat).
    show(s) {
      side = s;
      coin.rotation.x = s === 'Krone' ? 0 : Math.PI;
      stage.kick();
    },
    async flip() {
      if (busy) return side;
      busy = true;
      const next = Math.random() < 0.5 ? 'Krone' : 'Plat';
      const from = side === 'Krone' ? 0 : Math.PI;
      if (dur(1000) < 200) {
        side = next;
        coin.rotation.x = side === 'Krone' ? 0 : Math.PI;
        stage.kick();
        busy = false;
        return side;
      }
      // Kastet: lige op med tilfældig kraft. Mønten snurrer et helt antal halve omgange, så den lander fladt.
      const v0 = 8 + Math.random() * 2;
      const T = (2 * v0) / G;
      let halves = 6 + Math.floor(Math.random() * 6);
      if ((halves % 2 === 0) !== (next === side)) halves++;
      const dirSign = Math.random() < 0.5 ? -1 : 1;
      const yaw0 = yaw.rotation.y;
      const yawAll = (Math.random() - 0.5) * 0.5 - yaw0;
      const driftX = (Math.random() - 0.5) * 0.7;
      const driftZ = (Math.random() - 0.5) * 0.5;
      const x0 = yaw.position.x;
      const z0 = yaw.position.z;
      // To små hop efter landingen, og så vugger mønten til ro.
      const b1 = v0 * (0.2 + Math.random() * 0.1);
      const t1 = (2 * b1) / G;
      const b2 = b1 * 0.4;
      const t2 = (2 * b2) / G;
      const settle = 0.55 + Math.random() * 0.25;
      const total = T + t1 + t2 + settle;
      const hits = [
        { t: T, s: 1, done: false },
        { t: T + t1, s: 0.5, done: false },
        { t: T + t1 + t2, s: 0.25, done: false },
      ];
      const tilt0 = 0.22 + Math.random() * 0.12;
      const wobTurns = 5 + Math.random() * 3;
      const rate = 0.92 + Math.random() * 0.2;
      await tween(total * 1000, (t) => {
        const time = t * total;
        let y = 0;
        if (time < T) y = v0 * time - 0.5 * G * time * time;
        else if (time < T + t1) {
          const u = time - T;
          y = b1 * u - 0.5 * G * u * u;
        } else if (time < T + t1 + t2) {
          const u = time - T - t1;
          y = b2 * u - 0.5 * G * u * u;
        }
        const flight = Math.min(1, time / T);
        coin.rotation.x = from + dirSign * halves * Math.PI * flight;
        // Vuggen: mønten står lidt på kanten efter landingen og falder til ro i en hurtigere og hurtigere cirkel.
        let tilt = 0;
        if (time >= T) {
          const u = Math.min(1, (time - T) / (total - T));
          tilt = tilt0 * Math.pow(1 - u, 2);
          const ang = wobTurns * Math.PI * 2 * (1 - Math.pow(1 - u, 2.2));
          wobAxis.set(Math.cos(ang), 0, Math.sin(ang));
          wob.quaternion.setFromAxisAngle(wobAxis, tilt);
        } else wob.quaternion.identity();
        const p = easeOut(t);
        yaw.rotation.y = yaw0 + yawAll * p;
        // En mønt på skrå hviler på kanten, så centrum ligger højere.
        const lift = Math.abs(Math.sin(tilt)) * R;
        yaw.position.set(x0 + (driftX - x0) * p, TH / 2 + Math.max(0, y) + lift, z0 + (driftZ - z0) * p);
        for (const hit of hits) {
          if (!hit.done && time >= hit.t) {
            hit.done = true;
            if (time - hit.t < 0.12) diceHit(hit.s, rate * (1 + (1 - hit.s) * 0.25), 'coin');
          }
        }
      });
      wob.quaternion.identity();
      side = next;
      coin.rotation.x = side === 'Krone' ? 0 : Math.PI;
      stage.kick();
      busy = false;
      return side;
    },
    dispose() {
      stage.dispose();
    },
  };
  container.classList.add('is-ready');
  stage.kick();
  return api;
}

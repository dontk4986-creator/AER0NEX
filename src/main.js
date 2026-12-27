
import * as THREE from 'three';
import './style.css';

const app = document.querySelector('#app') || document.body;

app.innerHTML = `
  <div id="game">
    <div id="hud">
      <div class="brand">AERONEX <small>COMBAT SYSTEM</small></div>
      <div class="stats">
        <span>❤️ <b id="hp">100</b></span>
        <span>⚡ <b id="energy">100</b></span>
        <span>⭐ <b id="score">0</b></span>
        <span>WAVE <b id="wave">1</b></span>
      </div>
      <div id="message">ELIMINATE HOSTILE DRONES</div>
    </div>
    <div id="crosshair">+</div>
    <div id="controls">
      <div class="stick-area" id="moveArea">
        <div class="stick" id="moveStick"></div>
        <small>MOVE</small>
      </div>
      <div class="right-controls">
        <div class="stick-area aim-area" id="aimArea">
          <div class="stick" id="aimStick"></div>
          <small>AIM</small>
        </div>
        <button id="fire">FIRE</button>
        <button id="dash">DASH</button>
      </div>
    </div>
    <div id="overlay">
      <div class="panel">
        <div class="logo">AERONEX</div>
        <p>DRONE COMBAT ARENA</p>
        <h2 id="overlayTitle">READY FOR COMBAT?</h2>
        <p id="overlayText">Survive enemy waves. Collect energy. Eliminate hostile drones.</p>
        <button id="start">START MISSION</button>
      </div>
    </div>
    <div id="toast"></div>
  </div>
`;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07111f);
scene.fog = new THREE.Fog(0x07111f, 35, 105);

const camera = new THREE.PerspectiveCamera(
  65, innerWidth / innerHeight, 0.1, 180
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.querySelector('#game').prepend(renderer.domElement);

scene.add(new THREE.HemisphereLight(0x9ccaff, 0x101827, 2));

const sun = new THREE.DirectionalLight(0xffffff, 2.4);
sun.position.set(-15, 25, 12);
sun.castShadow = true;
scene.add(sun);

const cyan = new THREE.MeshStandardMaterial({
  color: 0x16cfff, metalness: 0.65, roughness: 0.28
});
const dark = new THREE.MeshStandardMaterial({
  color: 0x172538, metalness: 0.8, roughness: 0.35
});
const red = new THREE.MeshStandardMaterial({
  color: 0xff263f, metalness: 0.55, roughness: 0.3,
  emissive: 0x48000b
});
const white = new THREE.MeshStandardMaterial({
  color: 0xc7e9ff, metalness: 0.5, roughness: 0.3
});
const floorMat = new THREE.MeshStandardMaterial({
  color: 0x101d2d, metalness: 0.35, roughness: 0.8
});

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(120, 120), floorMat
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(120, 60, 0x1689bb, 0x18334a);
grid.position.y = 0.025;
scene.add(grid);

function box(parent, w, h, d, material, x, y, z) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d), material
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Arena structures
for (let i = 0; i < 4; i++) {
  for (let j = 0; j < 4; j++) {
    if (i === 1 && j === 1) continue;
    const x = (i - 1.5) * 20;
    const z = (j - 1.5) * 20;
    const h = 2 + Math.random() * 4;
    box(scene, 4, h, 4, dark, x, h / 2, z);
    box(scene, 4.15, 0.12, 4.15, cyan, x, h, z);
  }
}

const walls = [
  [0, 3, -48, 100, 6, 2],
  [0, 3, 48, 100, 6, 2],
  [-48, 3, 0, 2, 6, 100],
  [48, 3, 0, 2, 6, 100]
];
walls.forEach(([x,y,z,w,h,d]) => {
  box(scene, w, h, d, dark, x, y, z);
});

function makeDrone(colorMaterial, scale = 1) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const core = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.34, 1.25), colorMaterial
  );
  core.castShadow = true;
  body.add(core);

  const cockpit = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 16, 12),
    white
  );
  cockpit.scale.set(1, 0.55, 1);
  cockpit.position.y = 0.25;
  body.add(cockpit);

  const rotors = [];
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.12, 0.12), dark
      );
      arm.position.set(x * 0.65, 0, z * 0.65);
      arm.rotation.y = x * z * 0.4;
      body.add(arm);

      const rotor = new THREE.Group();
      rotor.position.set(x * 1.25, 0.12, z * 1.25);

      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.12, 12),
        white
      );
      rotor.add(hub);

      const blade1 = box(rotor, 0.95, 0.035, 0.12, colorMaterial, 0, 0.09, 0);
      const blade2 = box(rotor, 0.12, 0.035, 0.95, colorMaterial, 0, 0.09, 0);
      rotors.push(rotor);
      body.add(rotor);
    }
  }

  const tail = box(body, 0.25, 0.12, 0.8, dark, 0, 0, 0.9);
  group.scale.setScalar(scale);
  group.userData.rotors = rotors;
  return group;
}

const player = makeDrone(cyan, 0.85);
player.position.set(0, 2.4, 0);
scene.add(player);

let hp = 100;
let energy = 100;
let score = 0;
let wave = 1;
let running = false;
let gameOver = false;
let lastShot = 0;
let dashCooldown = 0;
let enemySpawnTimer = 0;
let waveTimer = 0;

const enemies = [];
const bullets = [];
const pickups = [];
const clock = new THREE.Clock();

const moveInput = { x: 0, y: 0 };
const aimInput = { x: 0, y: 0 };
let yaw = 0;
let pitch = 0;

const hpEl = document.querySelector('#hp');
const energyEl = document.querySelector('#energy');
const scoreEl = document.querySelector('#score');
const waveEl = document.querySelector('#wave');
const overlay = document.querySelector('#overlay');
const toast = document.querySelector('#toast');

function updateHUD() {
  hpEl.textContent = Math.max(0, Math.round(hp));
  energyEl.textContent = Math.round(energy);
  scoreEl.textContent = score;
  waveEl.textContent = wave;
}

function notify(message) {
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 1300);
}

function spawnEnemy() {
  const angle = Math.random() * Math.PI * 2;
  const distance = 22 + Math.random() * 12;
  const enemy = makeDrone(red, 0.8 + Math.random() * 0.12);

  enemy.position.set(
    Math.cos(angle) * distance, 2.5 + Math.random() * 2,
    Math.sin(angle) * distance
  );
  scene.add(enemy);

  enemies.push({
    mesh: enemy,
    hp: 3 + Math.floor(wave / 2),
    speed: 3.2 + Math.random() * 1.1 + wave * 0.12,
    shotTimer: 1 + Math.random() * 2
  });
}

function createBullet(position, direction, friendly) {
  const material = new THREE.MeshBasicMaterial({
    color: friendly ? 0x35eaff : 0xff294d
  });
  const bullet = new THREE.Mesh(
    new THREE.SphereGeometry(friendly ? 0.16 : 0.2, 10, 10),
    material
  );
  bullet.position.copy(position);
  scene.add(bullet);
  bullets.push({
    mesh: bullet,
    velocity: direction.clone().normalize().multiplyScalar(friendly ? 34 : 16),
    friendly,
    life: 3
  });
}

function shoot() {
  if (!running || energy < 2) return;
  const now = performance.now();
  if (now - lastShot < 220) return;
  lastShot = now;
  energy = Math.max(0, energy - 2);

  const direction = new THREE.Vector3(
    -Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    -Math.cos(yaw) * Math.cos(pitch)
  ).normalize();

  const origin = player.position.clone().add(new THREE.Vector3(0, 0.15, 0));
  createBullet(origin.add(direction.clone().multiplyScalar(1.3)), direction, true);
}

function enemyShoot(enemy) {
  const direction = player.position.clone()
    .sub(enemy.mesh.position).normalize();
  createBullet(enemy.mesh.position.clone(), direction, false);
}

function spawnPickup(position) {
  const mesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.65),
    new THREE.MeshStandardMaterial({
      color: 0x53ff9a,
      emissive: 0x087b37,
      metalness: 0.3,
      roughness: 0.25
    })
  );
  mesh.position.copy(position);
  scene.add(mesh);
  pickups.push(mesh);
}

function damageEnemy(enemy) {
  enemy.hp--;
  enemy.mesh.scale.multiplyScalar(0.94);

  if (enemy.hp <= 0) {
    scene.remove(enemy.mesh);
    const index = enemies.indexOf(enemy);
    if (index !== -1) enemies.splice(index, 1);
    score += 100;
    if (Math.random() < 0.25) spawnPickup(enemy.mesh.position.clone());
    updateHUD();
  }
}

function endGame() {
  running = false;
  gameOver = true;
  document.querySelector('#overlayTitle').textContent = 'MISSION FAILED';
  document.querySelector('#overlayText').textContent =
    `Final score: ${score} | Wave reached: ${wave}`;
  document.querySelector('#start').textContent = 'RETRY MISSION';
  overlay.classList.remove('hidden');
}

function startGame() {
  enemies.forEach(e => scene.remove(e.mesh));
  bullets.forEach(b => scene.remove(b.mesh));
  pickups.forEach(p => scene.remove(p));
  enemies.length = 0;
  bullets.length = 0;
  pickups.length = 0;

  hp = 100;
  energy = 100;
  score = 0;
  wave = 1;
  enemySpawnTimer = 0;
  waveTimer = 0;
  gameOver = false;
  player.position.set(0, 2.4, 0);
  yaw = 0;
  pitch = 0;
  updateHUD();

  for (let i = 0; i < 4; i++) spawnEnemy();
  overlay.classList.add('hidden');
  running = true;
  notify('MISSION STARTED');
}

document.querySelector('#start').addEventListener('click', startGame);

function bindJoystick(areaId, stickId, output) {
  const area = document.getElementById(areaId);
  const stick = document.getElementById(stickId);
  let pointer = null;

  function update(e) {
    const rect = area.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const max = rect.width * 0.32;
    const length = Math.hypot(dx, dy);
    if (length > max) {
      dx = dx / length * max;
      dy = dy / length * max;
    }
    output.x = dx / max;
    output.y = dy / max;
    stick.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  area.addEventListener('pointerdown', e => {
    pointer = e.pointerId;
    area.setPointerCapture(pointer);
    update(e);
  });
  area.addEventListener('pointermove', e => {
    if (e.pointerId === pointer) update(e);
  });
  function reset(e) {
    if (e.pointerId !== pointer) return;
    pointer = null;
    output.x = 0;
    output.y = 0;
    stick.style.transform = 'translate(0,0)';
  }
  area.addEventListener('pointerup', reset);
  area.addEventListener('pointercancel', reset);
}

bindJoystick('moveArea', 'moveStick', moveInput);
bindJoystick('aimArea', 'aimStick', aimInput);

document.querySelector('#fire').addEventListener('pointerdown', e => {
  e.preventDefault();
  shoot();
});

document.querySelector('#fire').addEventListener('pointermove', e => {
  if (e.buttons || e.pressure > 0) shoot();
});

document.querySelector('#dash').addEventListener('click', () => {
  if (!running || dashCooldown > 0 || energy < 20) return;
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  player.position.add(forward.multiplyScalar(7));
  energy -= 20;
  dashCooldown = 3;
  notify('DASH BOOST');
});

window.addEventListener('keydown', e => {
  if (e.code === 'Space') shoot();
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') moveInput.x = -1;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') moveInput.x = 1;
  if (e.code === 'ArrowUp' || e.code === 'KeyW') moveInput.y = -1;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') moveInput.y = 1;
});
window.addEventListener('keyup', e => {
  if (['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)) moveInput.x = 0;
  if (['ArrowUp','ArrowDown','KeyW','KeyS'].includes(e.code)) moveInput.y = 0;
});

function update(dt) {
  if (!running) return;

  energy = Math.min(100, energy + dt * 5);
  dashCooldown = Math.max(0, dashCooldown - dt);

  yaw -= aimInput.x * dt * 2.4;
  pitch = THREE.MathUtils.clamp(
    pitch - aimInput.y * dt * 1.4, -0.45, 0.45
  );

  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));

  player.position.addScaledVector(forward, -moveInput.y * 12 * dt);
  player.position.addScaledVector(right, moveInput.x * 12 * dt);
  player.position.x = THREE.MathUtils.clamp(player.position.x, -44, 44);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -44, 44);
  player.position.y = 2.4 + Math.sin(performance.now() * 0.003) * 0.15;

  player.rotation.y = yaw;
  player.rotation.z = -moveInput.x * 0.18;
  player.userData.rotors.forEach(r => r.rotation.y += dt * 35);

  enemySpawnTimer += dt;
  if (enemySpawnTimer > Math.max(1.5, 4 - wave * 0.18) && enemies.length < 4 + wave) {
    spawnEnemy();
    enemySpawnTimer = 0;
  }

  waveTimer += dt;
  if (waveTimer > 25) {
    wave++;
    waveTimer = 0;
    notify(`WAVE ${wave}`);
    updateHUD();
  }

  for (const enemy of [...enemies]) {
    const mesh = enemy.mesh;
    const toPlayer = player.position.clone().sub(mesh.position);
    const distance = toPlayer.length();
    const dir = toPlayer.normalize();

    if (distance > 8) mesh.position.addScaledVector(dir, enemy.speed * dt);
    else mesh.position.addScaledVector(dir, -enemy.speed * 0.35 * dt);

    mesh.position.y = 2.5 + Math.sin(performance.now() * 0.003 + mesh.id) * 0.3;
    mesh.lookAt(player.position);
    mesh.userData.rotors.forEach(r => r.rotation.y += dt * 32);

    enemy.shotTimer -= dt;
    if (enemy.shotTimer <= 0 && distance < 32) {
      enemyShoot(enemy);
      enemy.shotTimer = Math.max(0.8, 2.4 - wave * 0.08);
    }

    if (distance < 2.2) {
      hp -= 12 * dt;
      if (hp <= 0) {
        hp = 0;
        updateHUD();
        endGame();
        return;
      }
    }
  }

  for (const bullet of [...bullets]) {
    bullet.mesh.position.addScaledVector(bullet.velocity, dt);
    bullet.life -= dt;
    let remove = bullet.life <= 0;

    if (bullet.friendly) {
      for (const enemy of [...enemies]) {
        if (bullet.mesh.position.distanceTo(enemy.mesh.position) < 1.5) {
          damageEnemy(enemy);
          remove = true;
          break;
        }
      }
    } else if (bullet.mesh.position.distanceTo(player.position) < 1.25) {
      hp -= 9;
      remove = true;
      if (hp <= 0) {
        hp = 0;
        updateHUD();
        endGame();
        return;
      }
    }

    if (remove) {
      scene.remove(bullet.mesh);
      const index = bullets.indexOf(bullet);
      if (index !== -1) bullets.splice(index, 1);
    }
  }

  for (const pickup of [...pickups]) {
    pickup.rotation.y += dt * 2;
    pickup.rotation.x += dt;
    if (pickup.position.distanceTo(player.position) < 2) {
      hp = Math.min(100, hp + 20);
      energy = Math.min(100, energy + 30);
      scene.remove(pickup);
      pickups.splice(pickups.indexOf(pickup), 1);
      notify('SUPPLY COLLECTED +');
    }
  }

  updateHUD();

  const cameraTarget = player.position.clone().add(
    new THREE.Vector3(0, 5.5, 10).applyAxisAngle(
      new THREE.Vector3(0, 1, 0), yaw
    )
  );
  camera.position.lerp(cameraTarget, 1 - Math.pow(0.001, dt));
  camera.lookAt(player.position);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.04);
  update(dt);
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

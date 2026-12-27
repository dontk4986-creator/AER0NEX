
import * as THREE from 'three';
import './style.css';

const app = document.querySelector('#app');

app.innerHTML = `
<video id="camera" autoplay playsinline muted></video>
<div id="stage"></div>

<header>
  <div class="logo">AERONEX <small>AR SURVIVAL</small></div>
  <div class="stats">
    <span>HP <b id="hp">100</b></span>
    <span>SCORE <b id="score">0</b></span>
    <span>WAVE <b id="wave">1</b></span>
  </div>
</header>

<div id="mission">MISSION: ELIMINATE HOSTILE DRONES</div>
<div id="crosshair"><i></i><b></b></div>
<div id="notice">SYSTEM READY</div>

<div id="weapon">
  <div class="weapon-name">PULSE RIFLE <small>ENERGY CLASS</small></div>
  <div id="ammo">30 / 120</div>
</div>

<div id="controls">
  <button id="heal">✚<small>MEDKIT</small></button>
  <button id="reload">↻<small>RELOAD</small></button>
  <button id="fire">FIRE</button>
</div>

<div id="start">
  <div class="title">AERONEX</div>
  <p>AR SURVIVAL PROTOCOL</p>
  <div class="description">
    Live camera environment<br>
    3D hostile drones · Supply drops · Survival missions
  </div>
  <button id="startBtn">START MISSION</button>
  <small>Fictional augmented-reality game.</small>
</div>
`;

const $ = id => document.getElementById(id);
const video = $('camera');

let scene, camera, renderer, playerDevice;
let enemies = [];
let drops = [];
let particles = [];
let running = false;
let hp = 100;
let score = 0;
let wave = 1;
let ammo = 30;
let reserve = 120;
let medkits = 2;
let lastShot = 0;
let lastDrop = 0;
let lastSpawn = 0;
let noticeTimer;
let heading = 0;

const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();
const center = new THREE.Vector2(0, 0);

function notice(text) {
  $('notice').textContent = text;
  $('notice').classList.add('show');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    $('notice').classList.remove('show');
  }, 1300);
}

function updateHUD() {
  $('hp').textContent = hp;
  $('score').textContent = score;
  $('wave').textContent = wave;
  $('ammo').textContent = `${ammo} / ${reserve}`;
}

function resize() {
  if (!renderer || !camera) return;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);

async function startCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: { ideal: 'environment' },
      width: { ideal: 1280 },
      height: { ideal: 720 }
    }
  });
  video.srcObject = stream;
  await video.play();
}

function createWorld() {
  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(
    65, innerWidth / innerHeight, 0.1, 150
  );
  camera.position.set(0, 1.6, 0);
  camera.lookAt(0, 1.6, -10);

  renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true
  });

  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.setClearColor(0x000000, 0);

  $('stage').appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x26334c, 2));

  const light = new THREE.DirectionalLight(0xffffff, 2);
  light.position.set(3, 8, 5);
  scene.add(light);

  createDevice();
  resize();
}

function createDevice() {
  playerDevice = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.19, 0.75),
    new THREE.MeshStandardMaterial({
      color: 0x182e43,
      metalness: 0.8,
      roughness: 0.25
    })
  );

  body.position.set(0.55, -0.55, -1.25);
  playerDevice.add(body);

  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.055, 0.65, 16),
    new THREE.MeshStandardMaterial({
      color: 0x48cce9,
      metalness: 0.7,
      emissive: 0x063c58
    })
  );

  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0.55, -0.48, -1.7);
  playerDevice.add(barrel);

  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 16, 16),
    new THREE.MeshBasicMaterial({
      color: 0x55eaff
    })
  );

  glow.position.set(0.55, -0.48, -2.02);
  playerDevice.add(glow);

  camera.add(playerDevice);
  scene.add(camera);
}

function makeDrone() {
  const group = new THREE.Group();

  const dark = new THREE.MeshStandardMaterial({
    color: 0x263448,
    metalness: 0.8,
    roughness: 0.3
  });

  const red = new THREE.MeshStandardMaterial({
    color: 0xd92849,
    emissive: 0x670014
  });

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 20, 16),
    dark
  );
  core.scale.set(1.35, 0.55, 0.8);
  group.add(core);

  const eye = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xff334f })
  );
  eye.position.set(0, 0, -0.38);
  group.add(eye);

  const rotors = [];

  for (const x of [-0.8, 0.8]) {
    for (const z of [-0.65, 0.65]) {
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.08, 0.08),
        dark
      );
      arm.position.set(x * 0.48, 0, z * 0.45);
      group.add(arm);

      const rotor = new THREE.Group();
      rotor.position.set(x, 0.08, z);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.3, 0.035, 8, 20),
        red
      );
      rotor.add(ring);

      const blade1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.52, 0.025, 0.09),
        dark
      );
      const blade2 = blade1.clone();
      blade2.rotation.y = Math.PI / 2;
      rotor.add(blade1, blade2);

      group.add(rotor);
      rotors.push(rotor);
    }
  }

  const healthBack = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.1),
    new THREE.MeshBasicMaterial({ color: 0x222222 })
  );
  healthBack.position.y = 0.85;
  group.add(healthBack);

  const healthFront = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 0.065),
    new THREE.MeshBasicMaterial({ color: 0xff4055 })
  );
  healthFront.position.set(0, 0.85, 0.01);
  group.add(healthFront);

  return { group, rotors, healthFront };
}

function spawnEnemy() {
  const drone = makeDrone();

  const x = THREE.MathUtils.randFloat(-5, 5);
  const y = THREE.MathUtils.randFloat(1.3, 3.8);
  const z = THREE.MathUtils.randFloat(-12, -22);

  drone.group.position.set(x, y, z);
  drone.group.scale.setScalar(THREE.MathUtils.randFloat(0.8, 1.2));

  scene.add(drone.group);

  enemies.push({
    ...drone,
    hp: 8 + wave * 2,
    maxHp: 8 + wave * 2,
    phase: Math.random() * 10,
    speed: THREE.MathUtils.randFloat(0.3, 0.8),
    attack: 0,
    alive: true
  });
}

function spawnDrop() {
  const group = new THREE.Group();

  const crate = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.85, 1.1),
    new THREE.MeshStandardMaterial({
      color: 0x246c91,
      metalness: 0.5,
      roughness: 0.4
    })
  );

  group.add(crate);

  const cross = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.65, 0.12),
    new THREE.MeshBasicMaterial({ color: 0x69ffad })
  );
  group.add(cross);

  const cross2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.12, 0.12),
    new THREE.MeshBasicMaterial({ color: 0x69ffad })
  );
  group.add(cross2);

  const parachute = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0xe9f5ff,
      side: THREE.DoubleSide
    })
  );

  parachute.position.y = 1.9;
  group.add(parachute);

  group.position.set(
    THREE.MathUtils.randFloat(-3, 3),
    8,
    THREE.MathUtils.randFloat(-7, -12)
  );

  scene.add(group);

  drops.push({
    group,
    landed: false,
    collected: false,
    time: 0
  });

  notice('SUPPLY DROP INCOMING');
}

function explosion(position) {
  const geometry = new THREE.SphereGeometry(0.12, 8, 8);

  for (let i = 0; i < 25; i++) {
    const material = new THREE.MeshBasicMaterial({
      color: i % 2 ? 0xff632d : 0xffd66b
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(position);

    const velocity = new THREE.Vector3(
      THREE.MathUtils.randFloatSpread(5),
      THREE.MathUtils.randFloat(0, 4),
      THREE.MathUtils.randFloatSpread(5)
    );

    scene.add(mesh);
    particles.push({
      mesh,
      velocity,
      life: 1
    });
  }

  const flash = new THREE.PointLight(0xff682e, 8, 7);
  flash.position.copy(position);
  scene.add(flash);

  setTimeout(() => scene.remove(flash), 180);
}

function shoot() {
  if (!running || Date.now() - lastShot < 250) return;
  lastShot = Date.now();

  if (ammo <= 0) {
    notice('RELOAD REQUIRED');
    return;
  }

  ammo--;
  updateHUD();

  playerDevice.position.z = 0.12;
  setTimeout(() => {
    if (playerDevice) playerDevice.position.z = 0;
  }, 90);

  raycaster.setFromCamera(center, camera);

  const targets = enemies
    .filter(e => e.alive)
    .map(e => e.group);

  const hits = raycaster.intersectObjects(targets, true);

  if (hits.length) {
    let object = hits[0].object;

    while (object.parent && !enemies.some(e => e.group === object)) {
      object = object.parent;
    }

    const enemy = enemies.find(e => e.group === object);

    if (enemy) {
      enemy.hp -= 1;

      const ratio = Math.max(0, enemy.hp / enemy.maxHp);
      enemy.healthFront.scale.x = ratio;
      enemy.healthFront.position.x = -(1.05 * (1 - ratio)) / 2;

      if (enemy.hp <= 0) {
        enemy.alive = false;
        explosion(enemy.group.position.clone());
        scene.remove(enemy.group);

        score += 100;
        updateHUD();
        notice('DRONE DESTROYED +100');
      } else {
        notice('TARGET DAMAGED');
      }
    }
  }
}

function reload() {
  if (!running || ammo === 30 || reserve <= 0) return;

  $('reload').disabled = true;
  notice('RECHARGING...');

  setTimeout(() => {
    const amount = Math.min(30 - ammo, reserve);
    ammo += amount;
    reserve -= amount;
    updateHUD();
    $('reload').disabled = false;
    notice('ENERGY RECHARGED');
  }, 1400);
}

function heal() {
  if (!running || medkits <= 0 || hp >= 100) {
    notice('MEDKIT NOT AVAILABLE');
    return;
  }

  medkits--;
  hp = Math.min(100, hp + 40);
  updateHUD();
  $('heal').innerHTML = `✚<small>MEDKIT ${medkits}</small>`;
  notice('HEALTH RESTORED');
}

function updateEnemies(delta, time) {
  for (const e of enemies) {
    if (!e.alive) continue;

    e.phase += delta * 2;

    e.group.position.x +=
      Math.sin(e.phase) * delta * e.speed;

    e.group.position.y +=
      Math.sin(e.phase * 1.4) * delta * 0.3;

    e.group.position.z += delta * e.speed * 0.2;

    e.group.rotation.z = Math.sin(e.phase) * 0.1;
    e.group.rotation.y = Math.sin(e.phase * 0.7) * 0.2;

    for (const rotor of e.rotors) {
      rotor.rotation.y += delta * 18;
    }

    e.attack += delta;

    if (e.attack > 5) {
      e.attack = 0;
      hp = Math.max(0, hp - 3);
      updateHUD();
      notice('DRONE ATTACK DETECTED');

      if (hp <= 0) {
        gameOver();
        return;
      }
    }

    if (e.group.position.z > -2) {
      e.group.position.z = -20;
    }
  }

  enemies = enemies.filter(e => e.alive);
}

function updateDrops(delta) {
  for (const d of drops) {
    if (d.collected) continue;

    if (!d.landed) {
      d.group.position.y -= delta * 1.8;

      if (d.group.position.y <= 0) {
        d.group.position.y = 0;
        d.landed = true;
        notice('SUPPLY DROP LANDED');
      }
    } else {
      d.time += delta;
      d.group.rotation.y += delta * 0.5;

      if (d.time > 30) {
        d.collected = true;
        scene.remove(d.group);
      }
    }
  }

  drops = drops.filter(d => !d.collected);
}

function collectDrop() {
  if (!running) return;

  raycaster.setFromCamera(center, camera);

  const available = drops.filter(d => d.landed && !d.collected);
  const objects = available.map(d => d.group);
  const hits = raycaster.intersectObjects(objects, true);

  if (!hits.length) {
    notice('AIM AT A SUPPLY DROP');
    return;
  }

  let object = hits[0].object;

  while (object.parent && !available.some(d => d.group === object)) {
    object = object.parent;
  }

  const drop = available.find(d => d.group === object);
  if (!drop) return;

  drop.collected = true;
  scene.remove(drop.group);

  reserve += 60;
  medkits++;
  hp = Math.min(100, hp + 20);

  $('heal').innerHTML = `✚<small>MEDKIT ${medkits}</small>`;
  updateHUD();
  notice('SUPPLY COLLECTED');
}

function gameOver() {
  running = false;
  $('start').style.display = 'flex';
  $('start').querySelector('.title').textContent = 'MISSION OVER';
  $('start').querySelector('p').textContent = `FINAL SCORE: ${score}`;
  $('startBtn').textContent = 'PLAY AGAIN';
}

function animate() {
  if (!running) return;

  const delta = Math.min(clock.getDelta(), 0.04);
  const time = clock.elapsedTime;

  updateEnemies(delta, time);
  updateDrops(delta);

  for (const p of particles) {
    p.life -= delta * 1.6;
    p.mesh.position.addScaledVector(p.velocity, delta);
    p.velocity.y -= delta * 2;

    p.mesh.scale.setScalar(Math.max(0, p.life));
  }

  particles = particles.filter(p => {
    if (p.life <= 0) {
      scene.remove(p.mesh);
      return false;
    }
    return true;
  });

  if (enemies.length === 0 && time - lastSpawn > 2) {
    wave++;
    lastSpawn = time;
    for (let i = 0; i < Math.min(3 + wave, 8); i++) {
      spawnEnemy();
    }
    $('wave').textContent = wave;
    notice(`WAVE ${wave}`);
  }

  if (time - lastDrop > 35) {
    lastDrop = time;
    spawnDrop();
  }

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

$('fire').addEventListener('pointerdown', e => {
  e.preventDefault();
  shoot();
});

$('reload').addEventListener('click', reload);
$('heal').addEventListener('click', heal);
$('mission').addEventListener('click', collectDrop);

$('startBtn').addEventListener('click', async () => {
  $('startBtn').disabled = true;
  $('startBtn').textContent = 'INITIALIZING...';

  try {
    await startCamera();

    createWorld();

    hp = 100;
    score = 0;
    wave = 1;
    ammo = 30;
    reserve = 120;
    medkits = 2;

    enemies = [];
    drops = [];
    particles = [];

    for (let i = 0; i < 5; i++) spawnEnemy();

    updateHUD();
    $('heal').innerHTML = '✚<small>MEDKIT 2</small>';

    running = true;
    $('start').style.display = 'none';

    clock.start();
    animate();

  } catch (err) {
    alert('Camera start failed: ' + err.message);
    $('startBtn').disabled = false;
    $('startBtn').textContent = 'TRY AGAIN';
  }
});

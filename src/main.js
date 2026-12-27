
import './style.css';
import * as THREE from 'three';

const app = document.querySelector('#app');

app.innerHTML = `
  <video id="camera" autoplay playsinline muted></video>
  <div id="game">
    <header>
      <div class="brand">AERONEX</div>
      <div id="gps">GPS: CONNECTING</div>
    </header>

    <section class="stats">
      <div>HP <b id="hp">100</b></div>
      <div>WAVE <b id="wave">01</b></div>
      <div>SCORE <b id="score">0000</b></div>
    </section>

    <div id="crosshair">+</div>
    <div id="notice">SCANNING SURROUNDINGS</div>

    <div id="weapon">
      <div class="weapon-name">ARC BLASTER</div>
      <div id="ammo">30 / 30</div>
    </div>

    <div class="controls">
      <button id="med" aria-label="Medkit">✚</button>
      <button id="reload" aria-label="Reload">↻</button>
      <button id="fire">FIRE</button>
      <button id="drop" aria-label="Supply drop">DROP</button>
    </div>
  </div>
`;

const video = document.querySelector('#camera');
const notice = document.querySelector('#notice');

let scene, camera, renderer, clock;
let enemies = [];
let effects = [];
let supply = null;
let hp = 100;
let score = 0;
let wave = 1;
let ammo = 30;
let firing = false;

const ui = {
  hp: document.querySelector('#hp'),
  wave: document.querySelector('#wave'),
  score: document.querySelector('#score'),
  ammo: document.querySelector('#ammo'),
  gps: document.querySelector('#gps')
};

function message(text) {
  notice.textContent = text;
}

async function startCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false
    });
    video.srcObject = stream;
  } catch (error) {
    message('CAMERA PERMISSION REQUIRED');
  }
}

async function startGPS() {
  if (!navigator.geolocation) {
    ui.gps.textContent = 'GPS UNAVAILABLE';
    return;
  }

  navigator.geolocation.watchPosition(
    position => {
      ui.gps.textContent =
        `GPS ${position.coords.latitude.toFixed(3)}, ${position.coords.longitude.toFixed(3)}`;
    },
    () => ui.gps.textContent = 'GPS PERMISSION REQUIRED',
    { enableHighAccuracy: true }
  );
}

function makeDrone() {
  const group = new THREE.Group();

  const metal = new THREE.MeshStandardMaterial({
    color: 0x273b50,
    metalness: 0.8,
    roughness: 0.25
  });

  const glow = new THREE.MeshStandardMaterial({
    color: 0xff3333,
    emissive: 0xaa0000
  });

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.22, 0.4),
    metal
  );
  group.add(body);

  const eye = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 16, 12),
    glow
  );
  eye.position.z = -0.23;
  group.add(eye);

  const rotors = [];

  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 0.42 : -0.42;
    const z = i < 2 ? 0.31 : -0.31;

    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.045, 0.045),
      metal
    );
    arm.position.set(x / 2, 0, z / 2);
    group.add(arm);

    const rotor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.035, 16),
      metal
    );
    rotor.position.set(x, 0.04, z);
    group.add(rotor);
    rotors.push(rotor);
  }

  group.userData.rotors = rotors;
  return group;
}

function spawnDrone() {
  const mesh = makeDrone();
  const angle = Math.random() * Math.PI * 2;
  const distance = 5 + Math.random() * 3;

  mesh.position.set(
    Math.sin(angle) * distance,
    Math.random() * 2 - 1,
    -distance
  );

  scene.add(mesh);

  enemies.push({
    mesh,
    health: 8 + wave * 2,
    phase: Math.random() * 10,
    speed: 0.3 + Math.random() * 0.3
  });
}

function spawnExplosion(position) {
  const group = new THREE.Group();

  for (let i = 0; i < 24; i++) {
    const particle = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 7, 7),
      new THREE.MeshBasicMaterial({
        color: i % 2 ? 0xff7722 : 0x35eaff
      })
    );

    particle.position.copy(position);
    particle.userData.velocity = new THREE.Vector3(
      Math.random() - 0.5,
      Math.random() - 0.5,
      Math.random() - 0.5
    ).multiplyScalar(2.5);

    group.add(particle);
  }

  scene.add(group);
  effects.push({ group, life: 1 });
}

function spawnDrop() {
  if (supply) return;

  const group = new THREE.Group();

  const crate = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.6, 0.7),
    new THREE.MeshStandardMaterial({
      color: 0xb78a32,
      metalness: 0.3
    })
  );
  group.add(crate);

  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(
      0.8, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2
    ),
    new THREE.MeshStandardMaterial({
      color: 0xe8e8e8,
      side: THREE.DoubleSide
    })
  );
  canopy.position.y = 1.4;
  group.add(canopy);

  group.position.set(0, 7, -5);
  scene.add(group);

  supply = group;
  message('SUPPLY DROP INCOMING');
}

function createWeapon() {
  const weapon = new THREE.Group();

  const material = new THREE.MeshStandardMaterial({
    color: 0x26394a,
    metalness: 0.8
  });

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.16, 0.65),
    material
  );
  weapon.add(body);

  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.06, 0.4, 12),
    new THREE.MeshStandardMaterial({
      color: 0x35eaff,
      emissive: 0x087f9f
    })
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.z = -0.45;
  weapon.add(barrel);

  const grip = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.24, 0.16),
    material
  );
  grip.position.set(0, -0.16, 0.1);
  weapon.add(grip);

  weapon.position.set(0.4, -0.35, -0.8);
  camera.add(weapon);
}

function updateAmmo() {
  ui.ammo.textContent = `${ammo} / 30`;
}

function fire() {
  if (ammo <= 0) {
    message('RECHARGE REQUIRED');
    return;
  }

  ammo--;
  updateAmmo();

  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

  let target = null;
  let closest = Infinity;

  for (const enemy of enemies) {
    const hits = raycaster.intersectObject(enemy.mesh, true);
    if (hits.length && hits[0].distance < closest) {
      closest = hits[0].distance;
      target = enemy;
    }
  }

  if (target) {
    target.health--;

    if (target.health <= 0) {
      spawnExplosion(target.mesh.position.clone());
      scene.remove(target.mesh);
      enemies = enemies.filter(item => item !== target);

      score += 100;
      ui.score.textContent = String(score).padStart(4, '0');

      if (enemies.length === 0) {
        wave++;
        ui.wave.textContent = String(wave).padStart(2, '0');

        for (let i = 0; i < 4 + wave; i++) {
          spawnDrone();
        }
      }
    }
  }

  firing = true;
  message('ENERGY BEAM FIRED');
  setTimeout(() => {
    firing = false;
    message('AERONEX AR COMBAT');
  }, 300);
}

function setup3D() {
  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(
    70,
    innerWidth / innerHeight,
    0.1,
    100
  );

  renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true
  });

  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.domElement.id = 'three-layer';

  document.querySelector('#game').appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x333344, 2));

  const light = new THREE.DirectionalLight(0xffffff, 2);
  light.position.set(2, 5, 4);
  scene.add(light);

  scene.add(camera);
  createWeapon();

  for (let i = 0; i < 5; i++) {
    spawnDrone();
  }

  clock = new THREE.Clock();
  animate();
}

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  for (const enemy of enemies) {
    const mesh = enemy.mesh;

    mesh.position.x +=
      Math.sin(elapsed + enemy.phase) * delta * enemy.speed;

    mesh.position.y =
      Math.sin(elapsed * 2 + enemy.phase) * 0.5;

    mesh.rotation.y += delta * 0.7;

    for (const rotor of mesh.userData.rotors) {
      rotor.rotation.y += delta * 18;
    }
  }

  if (supply) {
    supply.position.y = Math.max(
      0,
      supply.position.y - delta * 1.2
    );
    supply.rotation.y += delta * 0.3;
  }

  for (const effect of effects) {
    effect.life -= delta;

    for (const particle of effect.group.children) {
      particle.position.addScaledVector(
        particle.userData.velocity,
        delta
      );
    }

    if (effect.life <= 0) {
      scene.remove(effect.group);
    }
  }

  effects = effects.filter(effect => effect.life > 0);

  renderer.render(scene, camera);
}

document.querySelector('#fire').addEventListener('click', fire);

document.querySelector('#reload').addEventListener('click', () => {
  ammo = 30;
  updateAmmo();
  message('ENERGY RECHARGED');
});

document.querySelector('#med').addEventListener('click', () => {
  hp = 100;
  ui.hp.textContent = hp;
  message('HEALTH RESTORED');
});

document.querySelector('#drop').addEventListener('click', spawnDrop);

document.querySelector('#crosshair').addEventListener('click', () => {
  if (supply && supply.position.y <= 0.1) {
    scene.remove(supply);
    supply = null;
    score += 250;
    ui.score.textContent = String(score).padStart(4, '0');
    message('SUPPLY COLLECTED');
  }
});

addEventListener('resize', () => {
  if (!renderer) return;

  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

await startCamera();
await startGPS();
setup3D();

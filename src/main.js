
import * as THREE from 'three';
import './style.css';

const app = document.querySelector('#app');
app.innerHTML = `
  <video id="camera" autoplay playsinline muted></video>
  <canvas id="game"></canvas>

  <div id="top">
    <div class="brand">AERONEX <small>AR COMBAT</small></div>
    <div class="stats">
      <span>HP <b id="hp">100</b></span>
      <span>ELIMINATIONS <b id="score">0</b></span>
      <span>AMMO <b id="ammo">30</b></span>
    </div>
  </div>

  <div id="gps">LOCATION: WAITING...</div>
  <div id="message">AERONEX AR SYSTEM</div>
  <div id="crosshair"><i></i><b></b></div>

  <div id="bottom">
    <div id="status">CAMERA OFF</div>
    <div class="controls">
      <button id="reload">↻</button>
      <button id="fire">FIRE</button>
    </div>
  </div>

  <div id="start">
    <div class="logo">AERONEX</div>
    <p>REAL WORLD. VIRTUAL COMBAT.</p>
    <div class="intro">
      Camera aur location permission allow karo.<br>
      Virtual enemies camera view mein appear honge.
    </div>
    <button id="startBtn">START AR MISSION</button>
    <small>Virtual game only. Never aim at real people or animals.</small>
  </div>
`;

const video = document.querySelector('#camera');
const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');

const ui = {
  hp: document.querySelector('#hp'),
  score: document.querySelector('#score'),
  ammo: document.querySelector('#ammo'),
  gps: document.querySelector('#gps'),
  status: document.querySelector('#status'),
  message: document.querySelector('#message'),
  start: document.querySelector('#start')
};

let running = false;
let hp = 100;
let score = 0;
let ammo = 30;
let heading = 0;
let gps = null;
let enemies = [];
let shots = [];
let lastShot = 0;
let reloadTimer = null;

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function resize() {
  canvas.width = innerWidth * devicePixelRatio;
  canvas.height = innerHeight * devicePixelRatio;
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
}
addEventListener('resize', resize);
resize();

function bearing(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180;
  const y = Math.sin((lon2 - lon1) * r) *
    Math.cos(lat2 * r);
  const x = Math.cos(lat1 * r) * Math.sin(lat2 * r) -
    Math.sin(lat1 * r) * Math.cos(lat2 * r) *
    Math.cos((lon2 - lon1) * r);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

function distance(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r;
  const dLon = (lon2 - lon1) * r;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) *
    Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function spawnEnemy() {
  const angle = rand(0, 360);
  const radius = rand(15, 55);
  enemies.push({
    id: Math.random(),
    angle,
    radius,
    size: rand(0.8, 1.25),
    health: 2,
    phase: rand(0, 6),
    alive: true
  });
}

function fillEnemies() {
  while (enemies.filter(e => e.alive).length < 5) spawnEnemy();
}

function screenPosition(enemy) {
  const delta = ((enemy.angle - heading + 540) % 360) - 180;
  if (Math.abs(delta) > 48) return null;

  const x = innerWidth / 2 + (delta / 48) * innerWidth * 0.48;
  const scale = 1 - Math.min(enemy.radius, 60) / 85;
  const y = innerHeight * 0.48 + Math.sin(enemy.phase) * 22;
  const size = clamp(105 * scale * enemy.size, 38, 125);

  return { x, y, size, delta };
}

function drawEnemy(enemy, time) {
  const p = screenPosition(enemy);
  if (!p) return;

  const { x, y, size } = p;
  const pulse = 1 + Math.sin(time / 180 + enemy.phase) * 0.06;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);

  // Virtual enemy silhouette
  ctx.shadowColor = '#ff253e';
  ctx.shadowBlur = 22;

  ctx.fillStyle = '#191e2b';
  ctx.strokeStyle = '#ff344c';
  ctx.lineWidth = 3;

  ctx.beginPath();
  ctx.roundRect(-size * .25, -size * .32, size * .5, size * .64, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ff344c';
  ctx.fillRect(-size * .37, -size * .2, size * .12, size * .32);
  ctx.fillRect(size * .25, -size * .2, size * .12, size * .32);

  ctx.fillStyle = '#ff5667';
  ctx.fillRect(-size * .17, -size * .18, size * .34, size * .09);

  ctx.fillStyle = '#fff';
  ctx.fillRect(-size * .12, -size * .14, size * .07, size * .035);
  ctx.fillRect(size * .05, -size * .14, size * .07, size * .035);

  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ff354d';
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('HOSTILE', 0, -size * .43);

  ctx.fillStyle = '#343b4d';
  ctx.fillRect(-size * .25, size * .4, size * .5, 5);
  ctx.fillStyle = '#ff354d';
  ctx.fillRect(-size * .25, size * .4, size * .5 * (enemy.health / 2), 5);

  ctx.restore();
}

function drawShots(time) {
  shots = shots.filter(s => time - s.time < 250);
  for (const s of shots) {
    const alpha = 1 - (time - s.time) / 250;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#5af6ff';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#5af6ff';
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.moveTo(innerWidth / 2, innerHeight * .72);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

function render(time) {
  if (!running) return;

  ctx.clearRect(0, 0, innerWidth, innerHeight);

  fillEnemies();
  for (const enemy of enemies) {
    if (enemy.alive) drawEnemy(enemy, time);
  }
  drawShots(time);

  requestAnimationFrame(render);
}

function fire() {
  if (!running || Date.now() - lastShot < 180) return;
  lastShot = Date.now();

  if (ammo <= 0) {
    ui.message.textContent = 'RELOAD REQUIRED';
    return;
  }

  ammo--;
  ui.ammo.textContent = ammo;

  const x = innerWidth / 2;
  const y = innerHeight * .48;

  shots.push({ x, y, time: performance.now() });

  let hit = null;
  let best = Infinity;

  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    const p = screenPosition(enemy);
    if (!p) continue;

    const d = Math.hypot(p.x - x, p.y - y);
    if (d < p.size * .55 && d < best) {
      best = d;
      hit = enemy;
    }
  }

  if (hit) {
    hit.health--;
    if (hit.health <= 0) {
      hit.alive = false;
      score++;
      ui.score.textContent = score;
      ui.message.textContent = 'TARGET ELIMINATED';
      setTimeout(() => {
        if (running) ui.message.textContent = 'MISSION ACTIVE';
      }, 900);
      setTimeout(spawnEnemy, 1200);
    } else {
      ui.message.textContent = 'TARGET HIT';
    }
  }
}

function reload() {
  if (!running || ammo === 30) return;
  ui.message.textContent = 'RELOADING...';
  document.querySelector('#reload').disabled = true;

  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => {
    ammo = 30;
    ui.ammo.textContent = ammo;
    document.querySelector('#reload').disabled = false;
    ui.message.textContent = 'MISSION ACTIVE';
  }, 1300);
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera is not available in this app.');
  }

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

function startLocation() {
  if (!navigator.geolocation) {
    ui.gps.textContent = 'GPS NOT AVAILABLE';
    return;
  }

  navigator.geolocation.watchPosition(pos => {
    gps = {
      lat: pos.coords.latitude,
      lon: pos.coords.longitude
    };
    ui.gps.textContent =
      `GPS ACTIVE · ${gps.lat.toFixed(4)}, ${gps.lon.toFixed(4)}`;
  }, () => {
    ui.gps.textContent = 'LOCATION PERMISSION REQUIRED';
  }, {
    enableHighAccuracy: true,
    maximumAge: 2000,
    timeout: 15000
  });
}

function onOrientation(event) {
  if (typeof event.webkitCompassHeading === 'number') {
    heading = event.webkitCompassHeading;
  } else if (typeof event.alpha === 'number') {
    heading = (360 - event.alpha) % 360;
  }
}

async function enableSensors() {
  if (typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function') {
    const permission = await DeviceOrientationEvent.requestPermission();
    if (permission !== 'granted') {
      throw new Error('Compass permission was not granted.');
    }
  }
  addEventListener('deviceorientation', onOrientation, true);
}

document.querySelector('#startBtn').addEventListener('click', async () => {
  const btn = document.querySelector('#startBtn');
  btn.disabled = true;
  btn.textContent = 'STARTING...';

  try {
    await startCamera();
    await enableSensors();

    startLocation();
    running = true;
    hp = 100;
    score = 0;
    ammo = 30;
    enemies = [];
    fillEnemies();

    ui.hp.textContent = hp;
    ui.score.textContent = score;
    ui.ammo.textContent = ammo;
    ui.status.textContent = 'CAMERA ACTIVE';
    ui.message.textContent = 'MISSION ACTIVE';
    ui.start.style.display = 'none';

    requestAnimationFrame(render);
  } catch (error) {
    alert(error.message + '\n\nCheck camera, location and sensor permissions.');
    btn.disabled = false;
    btn.textContent = 'TRY AGAIN';
  }
});

document.querySelector('#fire').addEventListener('pointerdown', e => {
  e.preventDefault();
  fire();
});

document.querySelector('#reload').addEventListener('click', reload);

document.addEventListener('visibilitychange', () => {
  if (document.hidden && running) {
    running = false;
    ui.status.textContent = 'PAUSED';
    ui.message.textContent = 'RETURN TO GAME';
  }
});

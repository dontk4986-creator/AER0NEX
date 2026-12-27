import './style.css';

const app = document.querySelector('#app');

app.innerHTML = `
  <main id="game">
    <video id="camera" autoplay playsinline muted></video>

    <div id="hud">
      <header>
        <b>AERONEX</b>
        <span id="gps">GPS: CONNECTING</span>
      </header>

      <div id="stats">
        <span>HP 100</span>
        <span>WAVE 01</span>
        <span>SCORE 0000</span>
      </div>

      <div id="crosshair">+</div>

      <div id="enemy">HOSTILE DRONE DETECTED</div>

      <footer>
        <button id="med">✚</button>
        <button id="fire">FIRE</button>
        <button id="reload">↻</button>
      </footer>
    </div>
  </main>
`;

const video = document.querySelector('#camera');
const gps = document.querySelector('#gps');

async function startCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'environment' }
      },
      audio: false
    });

    video.srcObject = stream;
  } catch (error) {
    alert('Camera permission required');
  }
}

async function startGPS() {
  try {
    const position = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject);
    });

    gps.textContent =
      `GPS: ${position.coords.latitude.toFixed(4)}, ${position.coords.longitude.toFixed(4)}`;
  } catch {
    gps.textContent = 'GPS: UNAVAILABLE';
  }
}

document.querySelector('#fire').onclick = () => {
  document.querySelector('#enemy').textContent = 'ENERGY BEAM FIRED!';
};

document.querySelector('#med').onclick = () => {
  document.querySelector('#stats').firstElementChild.textContent = 'HP 100';
};

document.querySelector('#reload').onclick = () => {
  document.querySelector('#enemy').textContent = 'ENERGY CHARGED';
};

startCamera();
startGPS();

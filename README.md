# AERONEX
A 3D solo drone-survival arcade prototype built with Three.js, Vite and Capacitor.

## Run on a computer
1. Install Node.js 20 or newer.
2. Extract this folder.
3. Open a terminal in this folder and run `npm install`.
4. Run `npm run dev` and open the local URL shown in the terminal.

## Build Android
1. Install Node.js 20+, Android Studio and Android SDK.
2. Run `npm install`.
3. Run `npx cap add android` (only once).
4. Run `npm run android:sync`.
5. Run `npm run android:open`, then build a debug APK from Android Studio.

A GitHub Actions workflow is included to build a debug APK when pushed to the `main` branch or manually started from Actions. Upload the extracted project contents to the root of a new GitHub repository.

## Controls
- Drag on the game screen to steer.
- Tap PULSE to fire.
- Pause button opens the pause menu.

## Current scope
This is the first playable solo prototype. It includes a 3D arena, player craft, enemy drones, rotor animation, pulse projectiles, score, health, energy, waves and pause/restart flow. It is not yet a finished Play Store game. Camera AR, online multiplayer, account/room services, production audio, art polish, device testing and store compliance are future development stages.

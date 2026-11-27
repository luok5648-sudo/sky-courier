// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. A pseudo-3D chase view: sky, sun and clouds, a voxel-projected valley with a
// river and a runway, glowing target rings, a vector-drawn mail plane, and a lit
// instrument panel with altitude, speed and heading.
import { FIELD, FOCAL, FONT, LEGS, PALETTES, PLANE, VIEW_DIST } from './config.js';
import { hash2 } from './random.js';
import { project } from './terrain.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const COLS = 160;
const PANEL_TOP = 596;

function fmt(n, digits = 0) {
  return Number(n).toFixed(digits);
}

function pad3(n) {
  return String(Math.round(n)).padStart(3, '0');
}

function compassLetter(heading) {
  const h = ((heading % 360) + 360) % 360;
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return names[Math.round(h / 45) % 8];
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let stars = [];
  let clouds = [];

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function seedSky(seed) {
    stars = [];
    for (let i = 0; i < 110; i += 1) {
      stars.push({
        x: hash2(i, 11) * FIELD.width,
        y: hash2(i, 23) * 260,
        r: 0.6 + hash2(i, 37) * 1.4,
        tw: hash2(i, 41) * 6.28,
      });
    }
    clouds = [];
    for (let i = 0; i < 26; i += 1) {
      clouds.push({
        x: (hash2(i, 53) - 0.5) * 7000,
        y: 700 + hash2(i, 67) * 900,
        z: hash2(i, 71) * 14000,
        s: 120 + hash2(i, 83) * 260,
      });
    }
  }

  function drawSky(palette, leg, time, heading, bankRad) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.horizonY + 40);
    g.addColorStop(0, palette.skyTop);
    g.addColorStop(0.55, palette.skyMid);
    g.addColorStop(1, palette.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.horizonY + 40);
    if (leg.sky === 'night') {
      for (const s of stars) {
        const a = 0.35 + 0.6 * Math.abs(Math.sin(time * 0.7 + s.tw));
        ctx.globalAlpha = a;
        ctx.fillStyle = '#dfe8ff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, 6.29);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // Sun or moon, low on the horizon at dusk, high by day.
    const sunX = leg.sky === 'dusk' ? 640 - heading * 4 : 990;
    const sunY = leg.sky === 'dusk' ? FIELD.horizonY - 46 : 118;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
    glow.addColorStop(0, palette.sunGlow);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 150, sunY - 150, 300, 300);
    ctx.fillStyle = palette.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, leg.sky === 'night' ? 26 : 34, 0, 6.29);
    ctx.fill();
    if (leg.sky === 'night') {
      ctx.fillStyle = palette.skyTop;
      ctx.beginPath();
      ctx.arc(sunX - 12, sunY - 8, 22, 0, 6.29);
      ctx.fill();
    }
    void bankRad;
  }

  function drawRidges(palette, leg, heading) {
    // Two far ridge silhouettes, sliding with heading for parallax.
    for (let layer = 0; layer < 2; layer += 1) {
      const base = FIELD.horizonY - 26 - layer * 34;
      const amp = 34 + layer * 26;
      const shift = heading * (2.2 + layer * 2.4);
      ctx.fillStyle = layer === 0 ? palette.far : palette.mid;
      ctx.beginPath();
      ctx.moveTo(0, FIELD.horizonY + 2);
      for (let x = 0; x <= FIELD.width; x += 32) {
        const wx = x + shift + layer * 900;
        const y = base - Math.abs(Math.sin(wx * 0.004 + layer * 2.1)) * amp - Math.sin(wx * 0.011 + layer) * 12;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(FIELD.width, FIELD.horizonY + 2);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawClouds(palette, cam, legLength, time) {
    for (const c of clouds) {
      let dz = (c.z - cam.z) % (legLength + 3000);
      if (dz < 0) dz += legLength + 3000;
      if (dz < 200 || dz > VIEW_DIST + 1500) continue;
      const p = project(c.x + time * 6, c.y, cam.z + dz, cam, FOCAL, FIELD.horizonY);
      if (!p || p.x < -260 || p.x > FIELD.width + 260 || p.y < -80 || p.y > FIELD.horizonY) continue;
      const w = c.s * p.scale * 0.9;
      ctx.fillStyle = palette.cloud;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, w, w * 0.32, 0, 0, 6.29);
      ctx.ellipse(p.x - w * 0.55, p.y + w * 0.08, w * 0.6, w * 0.24, 0, 0, 6.29);
      ctx.ellipse(p.x + w * 0.55, p.y + w * 0.06, w * 0.62, w * 0.26, 0, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = palette.cloudShade;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + w * 0.14, w * 0.9, w * 0.16, 0, 0, 6.29);
      ctx.fill();
    }
  }

  function drawTerrain(palette, terrain, cam, horizonY) {
    const colW = FIELD.width / COLS;
    const zSteps = [];
    for (let i = 0; i < 120; i += 1) {
      const z = VIEW_DIST * Math.pow(0.94, i);
      if (z < 55) break;
      zSteps.push(z);
    }
    for (let col = 0; col < COLS; col += 1) {
      const sx = col * colW + colW / 2;
      let maxY = horizonY;
      for (const z of zSteps) {
        const wx = cam.x + ((sx - 640) * z) / FOCAL;
        const wz = cam.z + z;
        const h = terrain.heightAt(wx, wz);
        const sy = horizonY - ((h - cam.y) * FOCAL) / z;
        if (sy > maxY) {
          ctx.fillStyle = terrain.colorAt(wx, wz, h, palette);
          ctx.fillRect(col * colW, maxY, colW + 0.6, sy - maxY + 0.6);
          maxY = sy;
        }
      }
      if (maxY < PANEL_TOP) {
        // Fill any unpainted gap down to the panel with the nearest ground colour.
        ctx.fillStyle = palette.grass[0];
        ctx.fillRect(col * colW, maxY, colW + 0.6, PANEL_TOP - maxY);
      }
    }
  }

  function drawTrees(palette, terrain, cam, horizonY) {
    for (let z = 320; z < 4200; z += 170) {
      for (let k = 0; k < 2; k += 1) {
        const tx = (hash2(Math.floor(z / 170), k * 31 + 7) - 0.5) * 2800;
        const tree = terrain.treeAt(tx, cam.z + z);
        if (!tree) continue;
        const gy = terrain.heightAt(tree.x, tree.z);
        const p = project(tree.x, gy, tree.z, cam, FOCAL, horizonY);
        if (!p || p.x < -20 || p.x > FIELD.width + 20 || p.y > PANEL_TOP) continue;
        const s = tree.size * p.scale * 0.9;
        if (s < 2 || s > 130) continue;
        ctx.fillStyle = palette.forest;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - s);
        ctx.lineTo(p.x - s * 0.55, p.y);
        ctx.lineTo(p.x + s * 0.55, p.y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(p.x - 1, p.y - s * 0.25, 2, s * 0.25);
      }
    }
  }

  function drawRings(palette, state) {
    const cam = { x: state.x, y: state.alt + 16, z: state.z - 30 };
    const horizonY = FIELD.horizonY + state.pitch * 5;
    const rings = [...state.rings].sort((a, b) => b.z - a.z);
    for (const ring of rings) {
      const dz = ring.z - cam.z;
      if (dz < 40 || dz > VIEW_DIST) continue;
      const p = project(ring.x, ring.y, ring.z, cam, FOCAL, horizonY);
      if (!p) continue;
      const r = (PLANE.ringRadius * FOCAL) / dz;
      if (r < 2.5) continue;
      const alpha = Math.max(0.25, Math.min(1, 2400 / dz));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = ring.passed ? '#7dffb0' : palette.ring;
      ctx.lineWidth = Math.max(2, r * 0.22);
      ctx.shadowColor = ring.passed ? 'rgba(125,255,176,0.8)' : palette.ringGlow;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.94, 0, 0, 6.29);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(1, r * 0.05);
      ctx.setLineDash([r * 0.28, r * 0.22]);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 0.82, r * 0.77, 0, 0, 6.29);
      ctx.stroke();
      ctx.restore();
    }
    // Arrow to the next ring when it is off to one side.
    const next = state.rings.find((r) => !r.passed && !r.missed && r.z > state.z);
    if (next && state.phase === 'fly') {
      const dx = next.x - state.x;
      if (Math.abs(dx) > 320) {
        const dir = dx > 0 ? 1 : -1;
        const ax = dir > 0 ? FIELD.width - 70 : 70;
        ctx.fillStyle = palette.ring;
        ctx.beginPath();
        ctx.moveTo(ax + dir * 18, 330);
        ctx.lineTo(ax - dir * 12, 312);
        ctx.lineTo(ax - dir * 12, 348);
        ctx.closePath();
        ctx.fill();
        ctx.font = `600 15px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(Math.abs(dx))} ft`, ax, 378);
      }
    }
  }

  function drawPlane(state, time) {
    const px = 640;
    const py = 498 + Math.sin(time * 2.1) * 2 - state.pitch * 0.9;
    const bankRad = (state.bank * Math.PI) / 180;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(bankRad * 0.85);
    const wobble = state.phase === 'fly' ? Math.sin(time * 9) * 0.6 : 0;
    ctx.translate(wobble, 0);
    // Soft shadow on the ground far below is drawn by the caller; here the plane itself.
    // Wings.
    ctx.fillStyle = '#dfe6ee';
    ctx.beginPath();
    ctx.moveTo(-118, 6);
    ctx.lineTo(-96, -8);
    ctx.lineTo(96, -8);
    ctx.lineTo(118, 6);
    ctx.lineTo(96, 12);
    ctx.lineTo(-96, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b7c2cf';
    ctx.fillRect(-118, 4, 236, 3);
    // Fuselage, seen from behind and slightly above.
    const body = ctx.createLinearGradient(-26, 0, 26, 0);
    body.addColorStop(0, '#e2574c');
    body.addColorStop(0.5, '#f0765e');
    body.addColorStop(1, '#c74338');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-24, -34);
    ctx.lineTo(24, -34);
    ctx.lineTo(30, 26);
    ctx.lineTo(16, 44);
    ctx.lineTo(-16, 44);
    ctx.lineTo(-30, 26);
    ctx.closePath();
    ctx.fill();
    // Tail fin with the courier mark.
    ctx.fillStyle = '#e2574c';
    ctx.beginPath();
    ctx.moveTo(-8, -34);
    ctx.lineTo(0, -78);
    ctx.lineTo(12, -34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.save();
    ctx.translate(2, -46);
    ctx.rotate(0);
    ctx.fillText('7', 0, 0);
    ctx.restore();
    // Horizontal stabiliser.
    ctx.fillStyle = '#dfe6ee';
    ctx.beginPath();
    ctx.moveTo(-52, -18);
    ctx.lineTo(52, -18);
    ctx.lineTo(40, -8);
    ctx.lineTo(-40, -8);
    ctx.closePath();
    ctx.fill();
    // Tail cone and nav lights.
    ctx.fillStyle = '#8c1f16';
    ctx.beginPath();
    ctx.ellipse(0, 44, 14, 6, 0, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#ff5d5d';
    ctx.beginPath();
    ctx.arc(-118, 4, 4, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#7dffb0';
    ctx.beginPath();
    ctx.arc(118, 4, 4, 0, 6.29);
    ctx.fill();
    // Windshield glint.
    ctx.fillStyle = 'rgba(190,225,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(0, -26, 15, 7, 0, 0, 6.29);
    ctx.fill();
    ctx.restore();
  }

  function drawShadow(state, terrain) {
    if (state.phase !== 'fly' && state.phase !== 'takeoff') return;
    const ground = terrain.heightAt(state.x, state.z + 20);
    const agl = state.alt - ground;
    if (agl <= 0 || agl > 700) return;
    const cam = { x: state.x, y: state.alt + 16, z: state.z - 30 };
    const p = project(state.x, ground + 2, state.z + 20, cam, FOCAL, FIELD.horizonY + state.pitch * 5);
    if (!p) return;
    const r = Math.max(6, 2600 / Math.max(60, agl));
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0.08, 0.4 * (1 - agl / 700))})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.28, 0, 0, 6.29);
    ctx.fill();
  }

  function gauge(x, y, r, label, valueText, palette, accent) {
    ctx.fillStyle = palette.panel;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.29);
    ctx.fill();
    ctx.strokeStyle = palette.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(valueText, x, y + 5);
    ctx.fillStyle = palette.muted;
    ctx.font = `600 10px ${FONT}`;
    ctx.fillText(label, x, y + r - 7);
  }

  function drawInstruments(state, palette, time) {
    ctx.fillStyle = palette.panel;
    ctx.fillRect(0, PANEL_TOP, FIELD.width, FIELD.height - PANEL_TOP);
    ctx.fillStyle = palette.panelEdge;
    ctx.fillRect(0, PANEL_TOP, FIELD.width, 2);
    // Artificial horizon.
    const hx = 96;
    const hy = PANEL_TOP + 62;
    const hr = 50;
    ctx.save();
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, 6.29);
    ctx.clip();
    ctx.translate(hx, hy);
    ctx.rotate((-state.bank * Math.PI) / 180);
    ctx.translate(0, state.pitch * 1.6);
    ctx.fillStyle = '#3f7fd0';
    ctx.fillRect(-hr - 4, -hr - 4, hr * 2 + 8, hr + 4);
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(-hr - 4, 0, hr * 2 + 8, hr + 4);
    ctx.fillStyle = '#fff';
    ctx.fillRect(-hr - 4, -1, hr * 2 + 8, 2);
    ctx.restore();
    ctx.strokeStyle = palette.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, 6.29);
    ctx.stroke();
    ctx.strokeStyle = palette.amber;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx - 26, hy);
    ctx.lineTo(hx - 8, hy);
    ctx.moveTo(hx + 8, hy);
    ctx.lineTo(hx + 26, hy);
    ctx.stroke();
    ctx.fillStyle = palette.muted;
    ctx.font = `600 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('ATTITUDE', hx, hy + hr + 10);
    // Altimeter and airspeed dials.
    gauge(212, hy, 40, 'ALT · FT', fmt(state.alt - state.terrain.runwayElev, 0), palette, palette.lit);
    gauge(1068, hy, 40, 'AIRSPEED · KT', fmt(state.speed, 0), palette, palette.lit);
    // Heading tape.
    const tx = 640;
    const ty = PANEL_TOP + 26;
    ctx.fillStyle = '#0c0f14';
    ctx.fillRect(tx - 250, ty - 16, 500, 32);
    ctx.strokeStyle = palette.panelEdge;
    ctx.strokeRect(tx - 250, ty - 16, 500, 32);
    ctx.save();
    ctx.beginPath();
    ctx.rect(tx - 250, ty - 16, 500, 32);
    ctx.clip();
    for (let d = -180; d <= 180; d += 15) {
      let h = Math.round((state.heading + d) / 15) * 15;
      const off = (h - state.heading) * 3.2;
      const x = tx + off;
      if (x < tx - 250 || x > tx + 250) continue;
      const hdg = ((h % 360) + 360) % 360;
      ctx.strokeStyle = palette.muted;
      ctx.beginPath();
      ctx.moveTo(x, ty - 12);
      ctx.lineTo(x, ty + 12);
      ctx.stroke();
      ctx.fillStyle = palette.text;
      ctx.font = `600 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(hdg % 90 === 0 ? compassLetter(hdg) : pad3(hdg), x, ty + 26);
    }
    ctx.restore();
    ctx.fillStyle = palette.amber;
    ctx.beginPath();
    ctx.moveTo(tx, ty - 16);
    ctx.lineTo(tx - 7, ty - 26);
    ctx.lineTo(tx + 7, ty - 26);
    ctx.closePath();
    ctx.fill();
    // Digital readouts under the tape.
    ctx.fillStyle = palette.lit;
    ctx.font = `700 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(
      `ALT ${fmt(state.alt - state.terrain.runwayElev, 0)} FT   SPD ${fmt(state.speed, 0)} KT   HDG ${pad3(state.heading)}° ${compassLetter(state.heading)}`,
      tx,
      ty + 52,
    );
    // Fuel bar.
    const fx = 1150;
    const fy = PANEL_TOP + 16;
    ctx.fillStyle = '#0c0f14';
    ctx.fillRect(fx, fy, 18, 84);
    const fuelH = 84 * (state.fuel / 100);
    ctx.fillStyle = state.fuel < 20 ? palette.red : state.fuel < 45 ? palette.amber : palette.lit;
    ctx.fillRect(fx, fy + 84 - fuelH, 18, fuelH);
    ctx.strokeStyle = palette.panelEdge;
    ctx.strokeRect(fx, fy, 18, 84);
    ctx.fillStyle = palette.muted;
    ctx.font = `600 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('FUEL', fx + 9, fy + 98);
    ctx.fillStyle = state.fuel < 20 && Math.floor(time * 4) % 2 === 0 ? palette.red : palette.text;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText(fmt(state.fuel, 0), fx + 9, fy - 2 + 0);
    // Throttle lever.
    const lx = 1225;
    ctx.fillStyle = '#0c0f14';
    ctx.fillRect(lx - 9, fy, 18, 84);
    ctx.fillStyle = palette.amber;
    ctx.fillRect(lx - 9, fy + 84 - 84 * state.throttle, 18, 6);
    ctx.fillStyle = palette.muted;
    ctx.font = `600 10px ${FONT}`;
    ctx.fillText('THR', lx, fy + 98);
    // Warning lights.
    const stall = state.speed < 52 && state.phase === 'fly';
    ctx.fillStyle = stall && Math.floor(time * 4) % 2 === 0 ? palette.red : '#3a1518';
    ctx.beginPath();
    ctx.arc(320, PANEL_TOP + 30, 9, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = palette.muted;
    ctx.font = `600 10px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('STALL', 336, PANEL_TOP + 34);
    ctx.fillStyle = state.fuel < 20 ? palette.amber : '#3a2c14';
    ctx.beginPath();
    ctx.arc(320, PANEL_TOP + 58, 9, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = palette.muted;
    ctx.fillText('LOW FUEL', 336, PANEL_TOP + 62);
    // VSI readout.
    ctx.fillStyle = palette.text;
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`V/S ${state.phase === 'fly' ? fmt(Math.sin((state.pitch * Math.PI) / 180) * state.speed * 101, 0) : '0'} FPM`, 320, PANEL_TOP + 96);
  }

  function drawHud(state, palette) {
    ctx.fillStyle = 'rgba(10, 14, 20, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, 52);
    ctx.fillStyle = palette.text;
    ctx.font = `700 19px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`SCORE ${state.score}`, 18, 22);
    ctx.fillStyle = palette.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(`BEST ${state.best}`, 18, 44);
    const leg = LEGS[state.leg];
    ctx.fillStyle = palette.text;
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(leg.name, 640, 22);
    ctx.fillStyle = palette.amber;
    ctx.font = `600 14px ${FONT}`;
    const dist = Math.max(0, Math.round(leg.length - state.z));
    ctx.fillText(`RINGS ${state.ringsPassed}/${leg.rings}   ·   RUNWAY ${dist} FT   ·   ${fmt(state.legTime, 0)}s`, 640, 44);
    ctx.fillStyle = palette.text;
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`LIVES ${'✈'.repeat(state.lives)}`, FIELD.width - 18, 24);
    if (state.message && state.messageTimer > 0) {
      ctx.fillStyle = 'rgba(10, 14, 20, 0.65)';
      const w = ctx.measureText(state.message).width + 36;
      ctx.fillRect(640 - w / 2, 66, w, 34);
      ctx.fillStyle = palette.lit;
      ctx.font = `700 17px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(state.message, 640, 89);
    }
  }

  function panel(lines, title, top = 150) {
    const width = 640;
    const height = 96 + lines.length * 34;
    const x = (FIELD.width - width) / 2;
    ctx.fillStyle = 'rgba(10, 14, 20, 0.82)';
    ctx.fillRect(x, top, width, height);
    ctx.strokeStyle = '#2c3442';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, top, width, height);
    ctx.fillStyle = '#eef1f5';
    ctx.font = `800 40px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, 640, top + 62);
    ctx.font = `400 17px ${FONT}`;
    lines.forEach((line, i) => {
      ctx.fillStyle = i === 0 && line.startsWith('!') ? '#ffb347' : '#cfd6df';
      ctx.fillText(line.replace(/^!/, ''), 640, top + 108 + i * 34);
    });
    return { x, top, width, height };
  }

  function drawTitle(state, palette) {
    ctx.fillStyle = 'rgba(6, 10, 18, 0.42)';
    ctx.fillRect(0, 0, FIELD.width, PANEL_TOP);
    ctx.fillStyle = '#fff';
    ctx.font = `800 74px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillText('SKY COURIER', 640, 168);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffd76a';
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText('A bush-pilot mail run in three legs', 640, 206);
    const box = panel(
      [
        'Fly the rings, mind your fuel, land on the runway.',
        '↑ / W pitch up · ↓ / S pitch down · ← → / A D bank and turn',
        'SHIFT throttle up · CTRL throttle down · mouse: hold and steer · wheel: throttle',
        'P pause · M mute · ENTER to fly',
        state.best > 0 ? `Best score: ${state.best}` : 'First flight — the valley is waiting.',
      ],
      '',
      236,
    );
    void box;
    ctx.fillStyle = '#7dffb0';
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText('— PRESS ENTER OR CLICK TO FLY —', 640, 560);
  }

  function drawOverlay(state, palette) {
    if (state.phase === 'title') {
      drawTitle(state, palette);
      return;
    }
    if (state.phase === 'paused') {
      panel(['The plane is holding steady.', 'Press P or ENTER to keep flying.'], 'PAUSED');
      return;
    }
    if (state.phase === 'crashed') {
      panel(
        [`!${state.crashCause}`, `Planes left: ${state.lives}`, state.lives > 0 ? 'Press ENTER to try this leg again.' : 'Press ENTER for the final tally.'],
        'CRASHED',
      );
      return;
    }
    if (state.phase === 'legdone') {
      const leg = LEGS[state.leg];
      panel(
        [state.message, `Score so far: ${state.score}`, state.leg < LEGS.length - 1 ? 'Press ENTER for the next leg.' : 'Press ENTER — the mail is delivered.'],
        `${leg.name.split('·')[0].trim()} COMPLETE`,
      );
      return;
    }
    if (state.phase === 'over') {
      panel([`Final score: ${state.score}`, state.best > 0 ? `Best: ${state.best}` : '', 'Press ENTER to fly again.'], 'OUT OF PLANES');
      return;
    }
    if (state.phase === 'win') {
      panel(
        ['All three legs flown, every parcel delivered.', `Final score: ${state.score}`, state.best > 0 ? `Best: ${state.best}` : '', 'Press ENTER to fly again.'],
        'MAIL DELIVERED!',
      );
    }
  }

  function draw(state, time) {
    const leg = LEGS[state.leg];
    const palette = PALETTES[leg.sky];
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const horizonY = FIELD.horizonY + state.pitch * 5;
    const bankRad = (state.bank * Math.PI) / 180;
    // World (sky, terrain, rings, plane) rolls gently with the bank.
    ctx.save();
    ctx.translate(640, 360);
    ctx.rotate(-bankRad * 0.22);
    ctx.translate(-640, -360);
    drawSky(palette, leg, time, state.heading, bankRad);
    drawRidges(palette, leg, state.heading);
    const cam = { x: state.x, y: state.alt + 16, z: state.z - 30 };
    drawClouds(palette, cam, leg.length, time);
    drawTerrain(palette, state.terrain, cam, horizonY);
    drawTrees(palette, state.terrain, cam, horizonY);
    drawRings(palette, state);
    drawShadow(state, state.terrain);
    ctx.restore();
    drawPlane(state, time);
    drawHud(state, palette);
    drawInstruments(state, palette, time);
    drawOverlay(state, palette);
  }

  return { resize, draw, seedSky };
}

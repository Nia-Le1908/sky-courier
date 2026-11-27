// Sky Courier — everything the eye sees: a dawn sky, a pseudo-3D valley drawn
// as ground bands from far to near, billboard trees and houses, glowing rings,
// a runway at the end of the course, the mail plane, and lit instruments.
// The camera sits behind the plane and looks along its heading.
import { CONFIG, COLOURS } from './config.js';
import { trackCentre } from './terrain.js';
import { groundColour } from './terrain.js';
import { PHASE } from './flight.js';

const TAU = Math.PI * 2;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 0;
  let H = 0;

  function resize() {
    W = canvas.clientWidth || 1280;
    H = canvas.clientHeight || 800;
    canvas.width = W;
    canvas.height = H;
  }
  resize();

  // ---- projection -------------------------------------------------------
  // Camera state, refreshed each frame from the plane.
  const cam = { x: 0, y: 0, z: 0, heading: 0, pitch: 0 };
  function focalPx() {
    return H * CONFIG.FOCAL;
  }
  function project(x, y, z) {
    const dx = x - cam.x;
    const dy = y - cam.y;
    const dz = z - cam.z;
    const sinH = Math.sin(cam.heading);
    const cosH = Math.cos(cam.heading);
    const cz0 = dx * sinH + dz * cosH;
    const cx = dx * cosH - dz * sinH;
    const cy = dy;
    const cp = cam.pitch;
    const cosP = Math.cos(cp);
    const sinP = Math.sin(cp);
    const cy2 = cy * cosP - cz0 * sinP;
    const cz = cy * sinP + cz0 * cosP;
    if (cz < 1) return null;
    const s = focalPx() / cz;
    return { x: W / 2 + cx * s, y: H / 2 - cy2 * s, s, depth: cz };
  }

  // ---- sky --------------------------------------------------------------
  const clouds = [];
  {
    let seed = 1234567;
    const next = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 14; i += 1) {
      clouds.push({ x: (next() - 0.5) * 2400, y: 210 + next() * 110, z: next() * 6000, r: 40 + next() * 70 });
    }
  }

  function drawSky(time) {
    const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
    grad.addColorStop(0, COLOURS.skyTop);
    grad.addColorStop(0.55, COLOURS.skyMid);
    grad.addColorStop(1, COLOURS.skyHorizon);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H * 0.62 + 2);
    ctx.fillStyle = COLOURS.skyHorizon;
    ctx.fillRect(0, H * 0.62, W, H * 0.38);
    // Sun, top right.
    const sunX = W * 0.82;
    const sunY = H * 0.13;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 90);
    glow.addColorStop(0, 'rgba(255, 243, 196, 0.95)');
    glow.addColorStop(0.35, 'rgba(255, 233, 180, 0.55)');
    glow.addColorStop(1, 'rgba(255, 233, 180, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 90, sunY - 90, 180, 180);
    ctx.fillStyle = COLOURS.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 26, 0, TAU);
    ctx.fill();
    // Far ridges: two layered silhouettes, parallaxed by heading.
    const horizonY = H / 2 + focalPx() * Math.sin(cam.pitch);
    drawRidge(horizonY + 6, 34, COLOURS.ridgeFar, -cam.heading * 320 + time * 0);
    drawRidge(horizonY + 26, 26, COLOURS.ridgeNear, -cam.heading * 640);
    // Clouds as projected billboards.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (const cloud of clouds) {
      const p = project(cloud.x, cloud.y, cloud.z);
      if (!p || p.x < -200 || p.x > W + 200) continue;
      const r = cloud.r * p.s;
      if (r < 2 || r > 260) continue;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.38, 0, 0, TAU);
      ctx.fill();
    }
  }

  function drawRidge(baseY, amp, colour, offset) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = -40; x <= W + 40; x += 40) {
      const y =
        baseY -
        (Math.sin((x + offset) * 0.004) * 0.6 + Math.sin((x + offset) * 0.011 + 2) * 0.4) * amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W + 40, H);
    ctx.closePath();
    ctx.fill();
  }

  // ---- terrain ----------------------------------------------------------
  function drawTerrain(terrain) {
    const seg = CONFIG.SEGMENT_LENGTH;
    const camSeg = Math.floor(cam.z / seg);
    const half = CONFIG.GROUND_HALF_WIDTH;
    const cols = [
      [-half, -140],
      [-140, 140],
      [140, half],
    ];
    for (let i = CONFIG.DRAW_SEGMENTS - 1; i >= 0; i -= 1) {
      const zFar = (camSeg + i + 1) * seg;
      const zNear = zFar - seg;
      if (zNear < cam.z + 2) continue;
      const segIndex = camSeg + i;
      const centreFar = trackCentre(zFar);
      const centreNear = trackCentre(zNear);
      for (const [a, b] of cols) {
        // Sample the kind at this column's middle.
        const midX = centreNear + (a + b) / 2;
        const k = terrain.groundKind(midX, zNear);
        const p1 = project(centreNear + a, terrain.groundHeight(centreNear + a, zNear), zNear);
        const p2 = project(centreNear + b, terrain.groundHeight(centreNear + b, zNear), zNear);
        const p3 = project(centreFar + b, terrain.groundHeight(centreFar + b, zFar), zFar);
        const p4 = project(centreFar + a, terrain.groundHeight(centreFar + a, zFar), zFar);
        if (!p1 || !p2 || !p3 || !p4) continue;
        ctx.fillStyle = groundColour(k, segIndex + (a < 0 ? 0 : 1));
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.lineTo(p4.x, p4.y);
        ctx.closePath();
        ctx.fill();
      }
      // Runway strip, drawn over the ground in the runway zone.
      if (zNear >= CONFIG.RUNWAY_START - seg && zNear < CONFIG.COURSE_LENGTH) {
        const rw = CONFIG.RUNWAY_WIDTH / 2;
        const cN = trackCentre(zNear);
        const cF = trackCentre(zFar);
        const q1 = project(cN - rw, terrain.groundHeight(cN - rw, zNear) + 0.4, zNear);
        const q2 = project(cN + rw, terrain.groundHeight(cN + rw, zNear) + 0.4, zNear);
        const q3 = project(cF + rw, terrain.groundHeight(cF + rw, zFar) + 0.4, zFar);
        const q4 = project(cF - rw, terrain.groundHeight(cF - rw, zFar) + 0.4, zFar);
        if (q1 && q2 && q3 && q4) {
          ctx.fillStyle = COLOURS.tarmac;
          ctx.beginPath();
          ctx.moveTo(q1.x, q1.y);
          ctx.lineTo(q2.x, q2.y);
          ctx.lineTo(q3.x, q3.y);
          ctx.lineTo(q4.x, q4.y);
          ctx.closePath();
          ctx.fill();
          // Centre dashes: one per segment, alternating.
          if (segIndex % 2 === 0) {
            const d = 1.6;
            const m1 = project(cN - d, terrain.groundHeight(cN, zNear) + 0.7, zNear);
            const m2 = project(cN + d, terrain.groundHeight(cN, zNear) + 0.7, zNear);
            const m3 = project(cF + d, terrain.groundHeight(cF, zFar) + 0.7, zFar);
            const m4 = project(cF - d, terrain.groundHeight(cF, zFar) + 0.7, zFar);
            if (m1 && m2 && m3 && m4) {
              ctx.fillStyle = COLOURS.tarmacLine;
              ctx.beginPath();
              ctx.moveTo(m1.x, m1.y);
              ctx.lineTo(m2.x, m2.y);
              ctx.lineTo(m3.x, m3.y);
              ctx.lineTo(m4.x, m4.y);
              ctx.closePath();
              ctx.fill();
            }
          }
          // Edge lines.
          ctx.strokeStyle = COLOURS.tarmacLine;
          ctx.lineWidth = Math.max(1, q1.s * 0.6);
          ctx.beginPath();
          ctx.moveTo(q1.x, q1.y);
          ctx.lineTo(q4.x, q4.y);
          ctx.moveTo(q2.x, q2.y);
          ctx.lineTo(q3.x, q3.y);
          ctx.stroke();
        }
      }
      // Sprites in this segment, far to near is already the loop order.
      drawSpritesInSegment(terrain, zNear, zFar);
      drawRingsInSegment(terrain, zNear, zFar);
    }
  }

  function drawSpritesInSegment(terrain, zNear, zFar) {
    for (const tree of terrain.trees) {
      if (tree.z < zNear || tree.z >= zFar) continue;
      const y = terrain.groundHeight(tree.x, tree.z);
      const p = project(tree.x, y, tree.z);
      if (!p) continue;
      const h = 16 * tree.size * p.s;
      const w = h * 0.62;
      if (h < 1.5 || p.x < -w || p.x > W + w) continue;
      const shade = tree.hue > 0.5 ? '#3f7d33' : '#4c8f3a';
      ctx.fillStyle = '#5a4632';
      ctx.fillRect(p.x - w * 0.06, p.y - h * 0.22, w * 0.12, h * 0.22);
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - h);
      ctx.lineTo(p.x - w / 2, p.y - h * 0.18);
      ctx.lineTo(p.x + w / 2, p.y - h * 0.18);
      ctx.closePath();
      ctx.fill();
    }
    for (const house of terrain.houses) {
      if (house.z < zNear || house.z >= zFar) continue;
      const y = terrain.groundHeight(house.x, house.z);
      const p = project(house.x, y, house.z);
      if (!p) continue;
      const w = house.w * p.s;
      const h = house.h * p.s;
      if (h < 1.5 || p.x < -w || p.x > W + w) continue;
      const wall = house.hue > 0.66 ? '#e8d9b0' : house.hue > 0.33 ? '#d9b48f' : '#c9c2b4';
      ctx.fillStyle = wall;
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = house.hue > 0.5 ? '#a33d2a' : '#7a5a3a';
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2 - w * 0.08, p.y - h);
      ctx.lineTo(p.x, p.y - h * 1.55);
      ctx.lineTo(p.x + w / 2 + w * 0.08, p.y - h);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawRingsInSegment(terrain, zNear, zFar) {
    for (const ring of terrain.rings) {
      if (ring.z < zNear || ring.z >= zFar) continue;
      const p = project(ring.x, ring.y, ring.z);
      if (!p) continue;
      const rx = ring.radius * p.s;
      const ry = rx * 0.94;
      if (rx < 1 || p.x < -rx * 2 || p.x > W + rx * 2) continue;
      const colour = ring.passed
        ? COLOURS.ringDone
        : ring.index === terrain.rings.findIndex((r) => !r.passed && !r.missed)
          ? COLOURS.ringNext
          : COLOURS.ringLater;
      ctx.save();
      ctx.strokeStyle = colour;
      ctx.shadowColor = colour;
      ctx.shadowBlur = Math.max(4, rx * 0.25);
      ctx.lineWidth = Math.max(2, rx * 0.1);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx, ry, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
      // Number above the ring.
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.max(12, rx * 0.5)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(ring.index + 1), p.x, p.y - ry - Math.max(10, rx * 0.35));
    }
  }

  // ---- the plane --------------------------------------------------------
  function drawPlane(flight, time) {
    const px = W / 2;
    const py = H * 0.6;
    const scale = Math.min(W, H) / 800;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(flight.roll * 0.85);
    ctx.scale(scale, scale);
    // Shadow under the plane on the ground far below is skipped: the chase view
    // reads better with the aircraft crisp against the sky and fields.
    // Tail fin.
    ctx.fillStyle = COLOURS.planeRed;
    ctx.beginPath();
    ctx.moveTo(-34, -4);
    ctx.lineTo(-52, -20);
    ctx.lineTo(-44, -2);
    ctx.closePath();
    ctx.fill();
    // Far wing.
    ctx.fillStyle = '#d8c39a';
    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.lineTo(-58, -26);
    ctx.lineTo(-52, -12);
    ctx.lineTo(-2, 2);
    ctx.closePath();
    ctx.fill();
    // Fuselage.
    ctx.fillStyle = COLOURS.planeCream;
    ctx.beginPath();
    ctx.ellipse(0, 0, 46, 13, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = COLOURS.planeRed;
    ctx.fillRect(-40, -3, 74, 5);
    // Cockpit.
    ctx.fillStyle = '#9fc7e8';
    ctx.beginPath();
    ctx.ellipse(14, -8, 12, 7, -0.25, 0, TAU);
    ctx.fill();
    // Near wing.
    ctx.fillStyle = COLOURS.planeCream;
    ctx.beginPath();
    ctx.moveTo(2, 4);
    ctx.lineTo(58, 30);
    ctx.lineTo(50, 38);
    ctx.lineTo(-4, 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = COLOURS.planeRed;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, 8);
    ctx.lineTo(50, 30);
    ctx.stroke();
    // Propeller, spinning with speed.
    const spin = time * (4 + flight.speed * 0.35);
    ctx.save();
    ctx.translate(48, 0);
    ctx.rotate(spin);
    ctx.fillStyle = 'rgba(60, 60, 60, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 3, 20, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 3, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = COLOURS.planeDark;
    ctx.beginPath();
    ctx.arc(48, 0, 4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // ---- HUD --------------------------------------------------------------
  function panel(x, y, w, h) {
    ctx.fillStyle = COLOURS.hudPanel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
  }

  function text(str, x, y, size, colour, align = 'left', weight = 600) {
    ctx.fillStyle = colour || COLOURS.hudText;
    ctx.font = `${weight} ${size}px system-ui, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function formatTime(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function drawCompass(heading) {
    const cx = W / 2;
    const cy = 30;
    const half = 170;
    panel(cx - half - 14, cy - 18, half * 2 + 28, 36);
    const deg = ((heading * 180) / Math.PI % 360 + 360) % 360;
    const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - half, cy - 18, half * 2, 36);
    ctx.clip();
    for (let d = -180; d <= 180; d += 15) {
      const rel = ((d - deg + 540) % 360) - 180;
      const x = cx + (rel / 90) * half;
      if (x < cx - half - 10 || x > cx + half + 10) continue;
      const major = d % 45 === 0;
      ctx.strokeStyle = 'rgba(244, 248, 251, 0.8)';
      ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, cy + (major ? 2 : 8));
      ctx.lineTo(x, cy + 14);
      ctx.stroke();
      if (major) {
        const label = names[Math.round((((d % 360) + 360) % 360) / 45) % 8];
        text(label, x, cy - 7, 12, COLOURS.hudText, 'center');
      }
    }
    ctx.restore();
    // Heading readout on its own chip, so it never collides with a tick label.
    ctx.fillStyle = COLOURS.hudPanel;
    ctx.beginPath();
    ctx.roundRect(cx - 30, cy - 9, 60, 18, 8);
    ctx.fill();
    ctx.fillStyle = COLOURS.hudAmber;
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 18);
    ctx.lineTo(cx + 6, cy - 18);
    ctx.lineTo(cx, cy - 8);
    ctx.closePath();
    ctx.fill();
    text(`${String(Math.round(deg)).padStart(3, '0')}°`, cx, cy + 1, 13, COLOURS.hudAmber, 'center', 700);
  }

  function drawDial(x, y, r, value, max, label, unit) {
    panel(x - r - 12, y - r - 22, r * 2 + 24, r * 2 + 40);
    ctx.fillStyle = '#101c26';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 248, 251, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let i = 0; i <= 10; i += 1) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      const major = i % 5 === 0;
      ctx.strokeStyle = 'rgba(244, 248, 251, 0.7)';
      ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r - (major ? 10 : 6)), y + Math.sin(a) * (r - (major ? 10 : 6)));
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.stroke();
    }
    const frac = Math.max(0, Math.min(1, value / max));
    const a = Math.PI * 0.75 + frac * Math.PI * 1.5;
    ctx.strokeStyle = COLOURS.hudAmber;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * (r - 8), y + Math.sin(a) * (r - 8));
    ctx.stroke();
    ctx.fillStyle = COLOURS.hudText;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, TAU);
    ctx.fill();
    text(label, x, y + r + 12, 11, COLOURS.hudText, 'center');
    text(`${Math.round(value)} ${unit}`, x, y - r - 10, 13, COLOURS.hudText, 'center', 700);
  }

  function drawArtificialHorizon(x, y, r, roll, pitch) {
    panel(x - r - 12, y - r - 22, r * 2 + 24, r * 2 + 40);
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(-roll);
    ctx.translate(0, pitch * r * 1.4);
    ctx.fillStyle = '#7fb2e8';
    ctx.fillRect(-r - 2, -r * 2 - 2, (r + 2) * 2, r * 2 + 2);
    ctx.fillStyle = '#8a6b48';
    ctx.fillRect(-r - 2, 0, (r + 2) * 2, r * 2 + 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-r - 2, -1.5, (r + 2) * 2, 3);
    ctx.restore();
    ctx.strokeStyle = 'rgba(244, 248, 251, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
    // Fixed aircraft symbol.
    ctx.strokeStyle = COLOURS.hudAmber;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 16, y);
    ctx.lineTo(x + 16, y);
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 8);
    ctx.stroke();
    text('ATT', x, y + r + 12, 11, COLOURS.hudText, 'center');
  }

  function drawHud(flight, time) {
    const f = flight.state;
    drawCompass(f.heading);
    // Top-left: score, rings, time, lives.
    panel(14, 14, 218, 96);
    text(`SCORE  ${f.score}`, 28, 34, 16, COLOURS.hudText, 'left', 700);
    text(`RINGS  ${f.ringsHit}/${CONFIG.RING_COUNT}`, 28, 58, 14, f.nextRing < CONFIG.RING_COUNT ? COLOURS.ringNext : COLOURS.ringDone);
    text(`TIME  ${formatTime(f.timeLeft)}`, 28, 80, 14, f.timeLeft < 30 ? COLOURS.hudRed : COLOURS.hudText);
    for (let i = 0; i < CONFIG.LIVES; i += 1) {
      ctx.fillStyle = i < f.lives ? COLOURS.hudAmber : 'rgba(244,248,251,0.25)';
      ctx.beginPath();
      ctx.moveTo(196 + i * 18, 96);
      ctx.lineTo(204 + i * 18, 86);
      ctx.lineTo(212 + i * 18, 96);
      ctx.closePath();
      ctx.fill();
    }
    // Throttle bar, left edge.
    panel(14, H - 170, 34, 156);
    const th = f.throttle;
    ctx.fillStyle = '#1d303e';
    ctx.fillRect(22, H - 150, 18, 116);
    ctx.fillStyle = th > 0.85 ? COLOURS.hudRed : COLOURS.hudAmber;
    ctx.fillRect(22, H - 150 + (1 - th) * 116, 18, th * 116);
    text('THR', 31, H - 162, 10, COLOURS.hudText, 'center');
    text(`${Math.round(th * 100)}%`, 31, H - 6, 11, COLOURS.hudText, 'center', 700);
    // Fuel bar, bottom centre.
    const fuelW = 220;
    panel(W / 2 - fuelW / 2 - 12, H - 34, fuelW + 24, 22);
    ctx.fillStyle = '#1d303e';
    ctx.fillRect(W / 2 - fuelW / 2, H - 27, fuelW, 8);
    ctx.fillStyle = f.fuel < 25 ? COLOURS.hudRed : '#7be382';
    ctx.fillRect(W / 2 - fuelW / 2, H - 27, fuelW * (f.fuel / CONFIG.FUEL_MAX), 8);
    text('FUEL', W / 2 - fuelW / 2 - 34, H - 22, 11, COLOURS.hudText, 'right');
    // Instruments, bottom corners.
    drawArtificialHorizon(96, H - 96, 46, f.roll, f.pitch);
    drawDial(W - 168, H - 96, 44, f.speed, CONFIG.MAX_SPEED, 'SPEED', 'm/s');
    drawDial(W - 62, H - 96, 44, f.y - 0, 300, 'ALT', 'm');
    // Centre message.
    if (f.message && time < f.messageUntil) {
      text(f.message, W / 2, 84, 22, COLOURS.hudAmber, 'center', 700);
    }
    // Terrain warning.
    const ground = flight.groundNow;
    if (ground !== undefined && f.y - ground < 16 && f.phase === PHASE.FLYING) {
      const blink = Math.floor(time * 4) % 2 === 0;
      if (blink) text('PULL UP', W / 2, H * 0.32, 30, COLOURS.hudRed, 'center', 800);
    }
    // Next-ring edge arrow when the ring is off screen.
    const ring = flight.nextRingObject;
    if (ring && f.phase === PHASE.FLYING) {
      const p = flight.projectRing ? flight.projectRing(ring) : null;
      if (p && (p.x < 40 || p.x > W - 40 || p.y < 60 || p.y > H - 120)) {
        const ax = Math.max(60, Math.min(W - 60, p.x));
        const ay = Math.max(90, Math.min(H - 140, p.y));
        ctx.fillStyle = COLOURS.ringNext;
        ctx.beginPath();
        ctx.arc(ax, ay, 18, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#20242a';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`R${ring.index + 1}`, ax, ay + 1);
      }
    }
  }

  // ---- screens ----------------------------------------------------------
  function overlay(alpha) {
    ctx.fillStyle = `rgba(6, 16, 26, ${alpha})`;
    ctx.fillRect(0, 0, W, H);
  }

  function drawTitle(flight, best) {
    overlay(0.42);
    text('SKY COURIER', W / 2, H * 0.2, 64, '#ffffff', 'center', 800);
    text('A dawn mail run over the valley — fly the rings, land on the strip', W / 2, H * 0.2 + 52, 18, '#ffe9c4', 'center');
    const boxW = 520;
    const boxH = 218;
    const bx = W / 2 - boxW / 2;
    const by = H * 0.34;
    panel(bx, by, boxW, boxH);
    text('HOW TO FLY', W / 2, by + 26, 15, COLOURS.hudAmber, 'center', 700);
    const rows = [
      ['↑ / W  ·  ↓ / S', 'Climb / descend'],
      ['← / A  ·  → / D', 'Bank left / right to turn'],
      ['SHIFT / CTRL', 'Throttle up / down'],
      ['P', 'Pause      ·      M  Mute      ·      R  Restart'],
    ];
    rows.forEach((row, i) => {
      text(row[0], bx + 28, by + 62 + i * 36, 15, COLOURS.hudText, 'left', 700);
      text(row[1], bx + 250, by + 62 + i * 36, 15, '#c8d6df', 'left');
    });
    text(`${CONFIG.RING_COUNT} rings  •  1 runway  •  ${formatTime(CONFIG.TIME_LIMIT)} on the clock  •  ${CONFIG.LIVES} lives`, W / 2, by + boxH + 34, 15, COLOURS.hudText, 'center');
    const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 280);
    ctx.globalAlpha = pulse;
    text('CLICK OR PRESS ENTER TO FLY', W / 2, by + boxH + 78, 20, COLOURS.hudAmber, 'center', 800);
    ctx.globalAlpha = 1;
    if (best > 0) text(`Best score: ${best}`, W / 2, by + boxH + 112, 14, '#c8d6df', 'center');
  }

  function drawPaused() {
    overlay(0.55);
    text('PAUSED', W / 2, H * 0.4, 48, '#ffffff', 'center', 800);
    text('P to resume  ·  R to restart from the beginning', W / 2, H * 0.4 + 52, 17, '#c8d6df', 'center');
  }

  function drawCrashed(flight) {
    overlay(0.45);
    const reason = flight.state.crashReason === 'runway' ? 'Hard landing on the strip' : 'Into the hillside';
    text('CRASHED', W / 2, H * 0.38, 52, COLOURS.hudRed, 'center', 800);
    text(reason, W / 2, H * 0.38 + 50, 18, '#ffffff', 'center');
    text(flight.state.lives > 0 ? `Lives left: ${flight.state.lives} — getting back in the air…` : '', W / 2, H * 0.38 + 86, 16, COLOURS.hudAmber, 'center');
  }

  function drawLanded(flight) {
    overlay(0.5);
    const s = flight.state.landedStats;
    text('DELIVERED!', W / 2, H * 0.26, 54, COLOURS.ringDone, 'center', 800);
    text('The mail is on the strip. Nice flying.', W / 2, H * 0.26 + 48, 17, '#ffffff', 'center');
    if (s) {
      const boxW = 420;
      const bx = W / 2 - boxW / 2;
      const by = H * 0.38;
      panel(bx, by, boxW, 190);
      const rows = [
        [`Rings flown  ${s.rings}/${s.ringsTotal}`, `+${s.rings * CONFIG.RING_POINTS}`],
        [`Landing`, `+${CONFIG.LANDING_POINTS}`],
        [`Time bonus  (${s.timeLeft}s left)`, `+${s.timeBonus}`],
        [`Smooth touchdown`, s.smooth > 0 ? `+${s.smooth}` : '—'],
      ];
      rows.forEach((row, i) => {
        text(row[0], bx + 24, by + 30 + i * 34, 15, COLOURS.hudText, 'left');
        text(row[1], bx + boxW - 24, by + 30 + i * 34, 15, COLOURS.hudAmber, 'right', 700);
      });
      text(`TOTAL  ${s.score}`, W / 2, by + 168, 20, '#ffffff', 'center', 800);
    }
    text('R to fly again  ·  ENTER for a new run', W / 2, H * 0.38 + 226, 16, '#c8d6df', 'center');
  }

  function drawOver(flight, best) {
    overlay(0.55);
    const reason =
      flight.state.overReason === 'time'
        ? 'Out of time — the post office closes at dusk'
        : flight.state.overReason === 'overshoot'
          ? 'You flew past the runway'
          : flight.state.overReason === 'missed'
            ? 'Too many rings missed'
            : 'Out of lives';
    text('RUN OVER', W / 2, H * 0.36, 52, COLOURS.hudRed, 'center', 800);
    text(reason, W / 2, H * 0.36 + 50, 18, '#ffffff', 'center');
    text(`Score: ${flight.state.score}   •   Rings: ${flight.state.ringsHit}/${CONFIG.RING_COUNT}`, W / 2, H * 0.36 + 92, 17, COLOURS.hudAmber, 'center', 700);
    if (best > 0) text(`Best: ${best}`, W / 2, H * 0.36 + 124, 15, '#c8d6df', 'center');
    text('R or ENTER to fly again', W / 2, H * 0.36 + 164, 16, '#ffffff', 'center');
  }

  // ---- main draw --------------------------------------------------------
  function draw(view) {
    const { terrain, flight, screen, time, best } = view;
    const f = flight.state;
    // Camera follows the plane.
    cam.heading = f.heading;
    cam.pitch = f.pitch * 0.5 - 0.05;
    cam.x = f.x - Math.sin(f.heading) * CONFIG.CAMERA_BACK;
    cam.z = f.z - Math.cos(f.heading) * CONFIG.CAMERA_BACK;
    cam.y = f.y + CONFIG.CAMERA_UP;
    flight.groundNow = terrain.groundHeight(f.x, f.z);
    flight.nextRingObject = f.nextRing < terrain.rings.length ? terrain.rings[f.nextRing] : null;
    flight.projectRing = (ring) => project(ring.x, ring.y, ring.z);

    drawSky(time);
    drawTerrain(terrain);
    drawPlane(f, time);
    if (screen !== PHASE.TITLE) drawHud(flight, time);
    if (screen === PHASE.TITLE) drawTitle(flight, best);
    else if (screen === PHASE.PAUSED) drawPaused();
    else if (screen === PHASE.CRASHED) drawCrashed(flight);
    else if (screen === PHASE.LANDED) drawLanded(flight);
    else if (screen === PHASE.OVER) drawOver(flight, best);
  }

  return { draw, resize };
}

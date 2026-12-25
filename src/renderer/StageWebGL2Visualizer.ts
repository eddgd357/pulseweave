import type { StageVisualTheme } from '@/core/types';

const SHADER_HEADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

const VERTEX_SHADER_SOURCE = `${SHADER_HEADER}
out vec2 vUv;

void main() {
  // Fullscreen triangle using gl_VertexID (no vertex buffer needed).
  vec2 pos = vec2(
    (gl_VertexID == 1) ? 3.0 : -1.0,
    (gl_VertexID == 2) ? 3.0 : -1.0
  );
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

const CYBER_GRID_FRAGMENT = `${SHADER_HEADER}
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;
uniform float uFlow;
uniform float uBass;
uniform float uMid;
uniform float uTreble;
uniform float uLevel;

float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise1D(float x) {
  float i = floor(x);
  float f = fract(x);
  float u = f * f * (3.0 - 2.0 * f);
  return mix(hash11(i), hash11(i + 1.0), u);
}

float mountainHeight(float x) {
  float ridge = 0.0;
  ridge += noise1D(x * 1.35 + 1.7) * 0.52;
  ridge += noise1D(x * 3.10 + 4.3) * 0.28;
  ridge += noise1D(x * 6.80 + 9.1) * 0.14;
  ridge += noise1D(x * 14.2 + 2.4) * 0.06;
  // Carve a canyon valley in the center so the sun dominates the horizon.
  float valley = smoothstep(0.14, 0.72, abs(x));
  return ridge * (0.04 + 0.24 * valley);
}

vec3 acesToneMap(vec3 col) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((col * (a * col + b)) / (col * (c * col + d) + e), 0.0, 1.0);
}

void main() {
  vec2 res = max(uResolution, vec2(1.0));
  vec2 uv = (gl_FragCoord.xy - 0.5 * res) / res.y;
  float aspect = res.x / res.y;

  // Subtle audio-reactive camera roll and horizon sway.
  float roll = sin(uTime * 0.42) * 0.018 + (uMid - 0.3) * 0.014 * sin(uTime * 1.1);
  float cr = cos(roll);
  float sr = sin(roll);
  vec2 p = mat2(cr, -sr, sr, cr) * uv;

  float horizonY = -0.055 + sin(uTime * 0.35) * 0.008;
  vec2 sunCenter = vec2(0.0, horizonY + 0.235);
  float sunRadius = 0.215 + uBass * 0.038 + uLevel * 0.016;

  // Deep cyber-twilight sky gradient.
  float skyT = clamp((p.y - horizonY) / 0.65, 0.0, 1.0);
  vec3 skyZenith = vec3(0.020, 0.018, 0.065);
  vec3 skyMid = vec3(0.085, 0.035, 0.195);
  vec3 skyHorizon = vec3(0.420, 0.085, 0.340) + vec3(0.12, 0.04, 0.14) * uBass;
  vec3 col = mix(skyHorizon, skyMid, smoothstep(0.0, 0.42, skyT));
  col = mix(col, skyZenith, smoothstep(0.32, 1.0, skyT));

  // Distant starfield in upper sky.
  if (p.y > horizonY) {
    vec2 starCell = floor(p * 62.0);
    vec2 starLocal = fract(p * 62.0) - 0.5;
    float rnd = hash21(starCell);
    if (rnd > 0.945) {
      float twinkle = 0.55 + 0.45 * sin(uTime * (2.5 + rnd * 6.0) + rnd * 40.0);
      float starDist = length(starLocal);
      float star = smoothstep(0.16, 0.01, starDist) * twinkle * smoothstep(0.05, 0.42, skyT);
      vec3 starCol = mix(vec3(0.55, 0.85, 1.0), vec3(1.0, 0.72, 0.95), fract(rnd * 17.3));
      col += starCol * star * (0.9 + uTreble * 0.75);
    }

    // Sweeping concert laser beams fanning upward from the horizon.
    for (int b = 0; b < 4; b++) {
      float bf = float(b);
      float anchorX = (bf - 1.5) * 0.48;
      float sweep = sin(uTime * (0.55 + bf * 0.17) + bf * 2.1) * 0.42;
      vec2 beamOrigin = vec2(anchorX, horizonY - 0.02);
      vec2 rel = p - beamOrigin;
      vec2 dir = normalize(vec2(sweep, 1.0));
      float along = dot(rel, dir);
      if (along > 0.0) {
        float perp = abs(rel.x * dir.y - rel.y * dir.x);
        float spread = 0.004 + along * 0.038;
        float ratio = perp / spread;
        float beam = exp(-(ratio * ratio)) * exp(-along * 1.45);
        vec3 beamCol = (mod(bf, 2.0) < 0.5)
          ? vec3(0.12, 0.85, 1.0)
          : vec3(0.82, 0.25, 1.0);
        col += beamCol * beam * (0.14 + uTreble * 0.28 + uMid * 0.14);
      }
    }
  }

  // Pulsing synthwave sun orb and atmospheric corona.
  vec2 sunRel = p - sunCenter;
  float sunDist = length(sunRel);
  float sunHalo = exp(-sunDist * (3.1 - uBass * 0.55)) * (0.52 + uLevel * 0.45);
  col += vec3(0.95, 0.22, 0.55) * sunHalo * 0.72;
  col += vec3(1.0, 0.62, 0.22) * exp(-sunDist * 7.2) * (0.45 + uBass * 0.55);

  if (p.y > horizonY) {
    float discMask = smoothstep(sunRadius + 0.004, sunRadius - 0.004, sunDist);
    if (discMask > 0.001) {
      float sunV = clamp((sunRel.y + sunRadius) / (2.0 * sunRadius), 0.0, 1.0);
      vec3 sunGrad = mix(vec3(1.0, 0.12, 0.52), vec3(1.0, 0.46, 0.16), smoothstep(0.05, 0.55, sunV));
      sunGrad = mix(sunGrad, vec3(1.0, 0.94, 0.52), smoothstep(0.50, 0.96, sunV));

      // Classic horizontal synthwave scanline bands across lower sun hemisphere.
      float stripePhase = fract((sunV - uTime * 0.045) * 11.0);
      float cutWidth = mix(0.46, 0.0, smoothstep(0.06, 0.58, sunV));
      float scanCut = smoothstep(cutWidth - 0.04, cutWidth + 0.04, stripePhase);
      float sunShape = discMask * mix(1.0, scanCut, smoothstep(0.60, 0.44, sunV));

      // Crisp energized rim flare.
      float rim = smoothstep(sunRadius - 0.025, sunRadius, sunDist) * discMask;
      col = mix(col, sunGrad * (1.15 + uBass * 0.35) + vec3(1.0, 0.85, 0.6) * rim * 0.45, sunShape);
    }

    // Layered horizon mountain ridges with neon cyan/magenta rim lighting.
    float mFar = mountainHeight(p.x * 1.45 + 0.3) * 0.82;
    float mNear = mountainHeight(p.x * 1.95 - 0.45) * 1.05;
    float yAboveH = p.y - horizonY;

    if (yAboveH < mFar) {
      float edgeFar = exp(-max(0.0, mFar - yAboveH) * 85.0);
      vec3 farFill = vec3(0.045, 0.025, 0.11);
      col = farFill + vec3(0.68, 0.20, 0.92) * edgeFar * (0.65 + uMid * 0.55);
    }
    if (yAboveH < mNear) {
      float edgeNear = exp(-max(0.0, mNear - yAboveH) * 115.0);
      vec3 nearFill = vec3(0.022, 0.020, 0.062);
      col = nearFill + vec3(0.18, 0.88, 1.0) * edgeNear * (0.75 + uTreble * 0.65);
    }
  }

  // Precompute perspective floor grid derivatives outside branch for clean quad gradients.
  float camHeight = 1.42 + uBass * 0.12;
  float pyFloor = max(0.0022, horizonY - p.y);
  float worldZ = camHeight / pyFloor;
  float worldX = p.x * worldZ * 1.15;
  vec2 gridCoord = vec2(worldX * 0.62, worldZ * 0.62 + uFlow * 2.25);
  vec2 gridDeriv = max(fwidth(gridCoord), vec2(0.0015));

  // True 3D perspective neon synthwave grid floor.
  if (p.y <= horizonY) {
    // Reflective obsidian floor base with shimmering sun reflection column.
    vec3 floorBase = vec3(0.018, 0.015, 0.046);
    float reflectWave = sin(worldZ * 2.2 - uFlow * 4.0) * 0.045;
    float sunRefl = exp(-abs(p.x + reflectWave * (0.3 + uBass * 0.4)) * (7.5 + pyFloor * 10.0));
    floorBase += vec3(0.95, 0.24, 0.54) * sunRefl * (0.38 + uLevel * 0.42) * exp(-pyFloor * 2.1);

    // Analytic anti-aliased perspective grid lines.
    vec2 gridDist = abs(fract(gridCoord - 0.5) - 0.5) / gridDeriv;
    float lineX = 1.0 - min(gridDist.x, 1.0);
    float lineZ = 1.0 - min(gridDist.y, 1.0);

    // Soft bloom halo around grid lines.
    vec2 glowCell = abs(fract(gridCoord - 0.5) - 0.5);
    float glowX = exp(-glowCell.x * 16.0);
    float glowZ = exp(-glowCell.y * 16.0);

    // Traveling bass energy wave pulsing along the horizon grid.
    float wavePulse = clamp(0.5 + 0.5 * sin(worldZ * 0.55 - uTime * 5.2), 0.0, 1.0);
    float wavePulse2 = wavePulse * wavePulse;
    float energyWave = (wavePulse2 * wavePulse2) * (0.35 + uBass * 1.15);

    // Distance fade to eliminate aliasing at the far horizon.
    float distFade = exp(-worldZ * 0.036) * smoothstep(0.002, 0.025, pyFloor);

    vec3 cyanLine = vec3(0.14, 0.88, 1.0);
    vec3 magentaLine = vec3(0.95, 0.22, 0.82);
    float highwayCenter = exp(-abs(worldX) * 0.24);

    vec3 gridCol = vec3(0.0);
    gridCol += mix(cyanLine, vec3(0.55, 0.95, 1.0), highwayCenter) * (lineX * 1.15 + glowX * 0.34);
    gridCol += mix(magentaLine, vec3(1.0, 0.55, 0.85), energyWave) * (lineZ * 1.1 + glowZ * 0.32);
    gridCol *= (0.75 + uLevel * 0.65 + energyWave * 0.55) * distFade;

    col = floorBase + gridCol;

    // Bright horizon mist blend line.
    float mist = exp(-pyFloor * 24.0);
    col = mix(col, vec3(0.68, 0.20, 0.58) * (0.95 + uBass * 0.45), mist * 0.78);
  }

  // Floating 3D projected glowing spectrum monolith bars flanking left & right in a stadium corridor.
  vec3 monolithGlow = vec3(0.0);
  const int PAIRS = 8;
  for (int i = 0; i < PAIRS; i++) {
    float fi = float(i);
    float tDepth = fi / float(PAIRS - 1);
    // Perspective depth placement from foreground to horizon.
    float zPos = mix(2.35, 11.5, tDepth);
    float invZ = 1.0 / zPos;

    // Synthetic frequency band per monolith driven by bass / mid / treble + traveling wave.
    float bandBass = exp(-tDepth * 3.0) * uBass;
    float midDelta = (tDepth - 0.45) * 3.2;
    float trebDelta = (tDepth - 0.88) * 3.0;
    float bandMid = exp(-(midDelta * midDelta)) * uMid;
    float bandTreb = exp(-(trebDelta * trebDelta)) * uTreble;
    float idleWave = 0.22 + 0.14 * sin(uTime * 2.6 - fi * 0.75) + 0.08 * cos(uTime * 1.5 + fi * 1.1);
    float energy = clamp(idleWave * 0.55 + (bandBass + bandMid + bandTreb) * 1.15 + uLevel * 0.28, 0.12, 1.25);

    float barW = 0.085 * invZ * (1.0 + 0.15 * aspect);
    float barH = (0.34 + energy * 0.88) * invZ;
    float baseFloorY = horizonY - (1.42 / (zPos * 1.08));
    float hoverOffset = (0.14 + 0.04 * sin(uTime * 2.2 + fi * 0.9)) * invZ;
    float barBottom = baseFloorY + hoverOffset;
    float barTop = barBottom + barH;
    float screenXMag = (1.58 + tDepth * 0.55) * invZ * min(aspect, 1.85);

    for (int side = 0; side < 2; side++) {
      float sgn = (side == 0) ? -1.0 : 1.0;
      float bx = sgn * screenXMag;

      // Monolith body signed box distance in screen space.
      vec2 boxCenter = vec2(bx, 0.5 * (barBottom + barTop));
      vec2 halfExt = vec2(barW, 0.5 * barH);
      vec2 q = abs(p - boxCenter) - halfExt;
      float dBox = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);

      float vFrac = clamp((p.y - barBottom) / max(0.0001, barH), 0.0, 1.0);
      vec3 lowCol = vec3(0.10, 0.86, 1.0);
      vec3 midCol = vec3(0.64, 0.36, 1.0);
      vec3 topCol = vec3(1.0, 0.26, 0.68);
      vec3 barCol = mix(lowCol, midCol, smoothstep(0.0, 0.55, vFrac));
      barCol = mix(barCol, topCol, smoothstep(0.50, 1.0, vFrac));

      // Segmented LED crystalline cells inside each monolith.
      float segMask = 0.72 + 0.28 * smoothstep(0.15, 0.32, fract(vFrac * 9.0));
      float coreFill = smoothstep(0.0025, -0.001, dBox);
      float edgeGlow = exp(-max(dBox, 0.0) * (75.0 + zPos * 8.0));
      float depthAtten = mix(1.0, 0.42, tDepth);

      // Highlight top cap of each active monolith bar.
      float capBoost = smoothstep(0.86, 1.0, vFrac) * 0.75;
      monolithGlow += barCol * (coreFill * (1.15 * segMask + capBoost) + edgeGlow * (0.48 + uLevel * 0.35)) * depthAtten;

      // Wet floor reflection beneath each monolith.
      if (p.y < baseFloorY) {
        float reflDy = baseFloorY - p.y;
        float reflX = abs(p.x - bx);
        float refl = exp(-reflX / max(0.004, barW * 1.55)) * exp(-reflDy / max(0.015, barH * 0.65));
        monolithGlow += barCol * refl * 0.26 * depthAtten;
      }
    }
  }

  col += monolithGlow;

  // Razor-thin neon horizon laser line.
  float hGlow = exp(-abs(p.y - horizonY) * 140.0);
  col += mix(vec3(0.25, 0.92, 1.0), vec3(1.0, 0.35, 0.85), 0.5 + 0.5 * sin(p.x * 2.5 - uTime)) * hGlow * (0.75 + uBass * 0.65);

  // Subtle concert CRT scanlines & edge vignette.
  float scan = 0.965 + 0.035 * sin(gl_FragCoord.y * 1.8);
  col *= scan;
  float vig = 1.0 - dot(uv * vec2(0.55, 0.78), uv * vec2(0.55, 0.78));
  col *= clamp(vig, 0.25, 1.0);

  col = acesToneMap(col);
  col = pow(max(col, vec3(0.0)), vec3(0.95));
  fragColor = vec4(col, 1.0);
}
`;

const AURORA_TUNNEL_FRAGMENT = `${SHADER_HEADER}
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;
uniform float uFlow;
uniform float uBass;
uniform float uMid;
uniform float uTreble;
uniform float uLevel;

vec2 tunnelPath(float z) {
  return vec2(
    sin(z * 0.135) * 1.55 + cos(z * 0.068) * 0.65,
    cos(z * 0.115) * 1.05 + sin(z * 0.055) * 0.45
  );
}

float hexDist(vec2 p) {
  vec2 q = abs(p);
  return max(q.x * 0.8660254 + q.y * 0.5, q.y);
}

mat2 rot2D(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

vec3 auroraPalette(float t) {
  vec3 a = vec3(0.32, 0.52, 0.68);
  vec3 b = vec3(0.34, 0.42, 0.36);
  vec3 c = vec3(1.0, 1.0, 1.0);
  vec3 d = vec3(0.05, 0.32, 0.62);
  return clamp(a + b * cos(6.28318 * (c * t + d)), 0.0, 1.0);
}

vec3 acesToneMap(vec3 col) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((col * (a * col + b)) / (col * (c * col + d) + e), 0.0, 1.0);
}

float mapTunnel(vec3 p) {
  vec2 rel = p.xy - tunnelPath(p.z);
  // Subtle helical twist along tunnel depth.
  rel = rot2D(p.z * 0.065 + sin(uTime * 0.4) * 0.18) * rel;
  float h = hexDist(rel);
  float bassPulse = sin(p.z * 0.75 - uTime * 4.5) * (0.06 + uBass * 0.17);
  float radius = 2.15 + bassPulse;
  return radius - h;
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.004, -0.004);
  return normalize(
    e.xyy * mapTunnel(p + e.xyy) +
    e.yyx * mapTunnel(p + e.yyx) +
    e.yxy * mapTunnel(p + e.yxy) +
    e.xxx * mapTunnel(p + e.xxx)
  );
}

void main() {
  vec2 res = max(uResolution, vec2(1.0));
  vec2 uv = (gl_FragCoord.xy - 0.5 * res) / res.y;

  // Camera flying forward through the infinite curving hexagonal tunnel.
  float camZ = uFlow * 5.2;
  vec3 ro = vec3(tunnelPath(camZ), camZ);
  vec3 lookAt = vec3(tunnelPath(camZ + 3.4), camZ + 3.4);

  vec3 forward = normalize(lookAt - ro);
  vec3 worldUp = vec3(0.0, 1.0, 0.0);
  vec3 right = normalize(cross(worldUp, forward));
  vec3 up = cross(forward, right);

  // Hypnotic roll + bass FOV warp kick.
  float roll = sin(uTime * 0.36) * 0.34 + uMid * 0.16 * sin(uTime * 0.9);
  vec2 ruv = rot2D(roll) * uv;
  float focal = 1.12 - uBass * 0.17;
  vec3 rd = normalize(forward * focal + right * ruv.x + up * ruv.y);

  float t = 0.05;
  bool hit = false;
  vec3 auroraAccum = vec3(0.0);
  vec3 warpParticles = vec3(0.0);

  // Raymarch the tunnel while integrating volumetric aurora ribbons inside the bore.
  for (int i = 0; i < 56; i++) {
    vec3 pos = ro + rd * t;
    float d = mapTunnel(pos);

    vec2 rel = pos.xy - tunnelPath(pos.z);
    float r = length(rel);
    float ang = atan(rel.y, rel.x);

    // Three helical shimmering aurora curtains dancing along the tunnel interior.
    float wave1 = sin(ang * 3.0 + pos.z * 0.32 - uTime * 1.9);
    float wave2 = cos(ang * 2.0 - pos.z * 0.24 + uTime * 1.4);
    float ribbonRadius = 1.28 + 0.32 * wave1 + 0.18 * wave2;
    float ribbonDist = abs(r - ribbonRadius);
    float curtain = exp(-ribbonDist * 6.5) * (0.48 + 0.52 * sin(ang * 5.0 - pos.z * 0.45 + uTime * 2.6));

    vec3 aCol = auroraPalette(pos.z * 0.032 + ang * 0.16 - uTime * 0.14);
    // Emphasize emerald-cyan-violet aurora brilliance.
    aCol = mix(aCol, vec3(0.08, 0.96, 0.72), 0.35 * (0.5 + 0.5 * wave1));
    aCol = mix(aCol, vec3(0.68, 0.28, 1.0), 0.30 * (0.5 + 0.5 * wave2));

    float depthFade = exp(-t * 0.055);
    auroraAccum += aCol * curtain * depthFade * (0.045 + uMid * 0.055 + uTreble * 0.045);

    // High-speed starlight energy streaks rushing along the tunnel bore.
    float streakPhase = sin(ang * 12.0 + floor(pos.z * 0.5) * 1.7);
    float streakRing = exp(-abs(r - 0.72 - 0.22 * streakPhase) * 18.0);
    float streakBase = clamp(0.5 + 0.5 * sin(pos.z * 2.4 - uTime * 11.0 + ang * 3.0), 0.0, 1.0);
    float streak2 = streakBase * streakBase;
    float streak4 = streak2 * streak2;
    float streakZ = streak4 * streak4;
    warpParticles += vec3(0.55, 0.95, 1.0) * streakRing * streakZ * depthFade * (0.04 + uTreble * 0.09);

    if (d < 0.008) {
      hit = true;
      break;
    }
    t += clamp(d * 0.78, 0.08, 0.75);
    if (t > 44.0) {
      break;
    }
  }

  vec3 col = vec3(0.015, 0.025, 0.055);

  if (hit) {
    vec3 hitPos = ro + rd * t;
    vec3 n = calcNormal(hitPos);
    vec2 rel = hitPos.xy - tunnelPath(hitPos.z);
    vec2 twisted = rot2D(hitPos.z * 0.065 + sin(uTime * 0.4) * 0.18) * rel;
    float ang = atan(twisted.y, twisted.x);

    // Hexagonal neon structural ribs spaced along Z.
    float zPeriod = 2.1;
    float zMod = abs(fract(hitPos.z / zPeriod + 0.5) - 0.5) * zPeriod;
    float ribMask = exp(-zMod * 12.5);

    // 6 glowing corner vertex rails where hexagonal faces meet.
    float sector = abs(fract((ang / 6.2831853) * 6.0 + 0.5) - 0.5);
    float cornerRail = exp(-sector * 22.0);

    // Etched futuristic metallic paneling.
    float panelLines = exp(-abs(fract(hitPos.z * 1.9) - 0.5) * 28.0) * 0.35;
    float fresnel = pow(clamp(1.0 - max(dot(n, -rd), 0.0), 0.0, 1.0), 2.6);

    // Bass pulse wave racing ahead down the tunnel rings.
    float kickBase = clamp(0.5 + 0.5 * sin(hitPos.z * 0.65 - uTime * 6.5), 0.0, 1.0);
    float kick2 = kickBase * kickBase;
    float kickWave = kick2 * kick2;
    vec3 ribColor = mix(vec3(0.06, 0.96, 0.78), vec3(0.76, 0.25, 1.0), 0.5 + 0.5 * sin(hitPos.z * 0.18 - uTime * 0.8));
    vec3 railColor = mix(vec3(0.22, 0.84, 1.0), vec3(1.0, 0.28, 0.76), 0.5 + 0.5 * cos(hitPos.z * 0.22 + uTime));

    vec3 wallBase = vec3(0.022, 0.036, 0.072) + fresnel * vec3(0.08, 0.28, 0.42);
    vec3 wallEmit = ribColor * ribMask * (1.15 + uBass * 1.45 + kickWave * (0.55 + uBass * 0.95));
    wallEmit += railColor * cornerRail * (0.92 + uMid * 0.95);
    wallEmit += vec3(0.16, 0.75, 0.95) * panelLines * (0.4 + uTreble * 0.6);

    float fog = exp(-t * 0.062);
    vec3 farFogCol = mix(vec3(0.04, 0.24, 0.34), vec3(0.28, 0.08, 0.44), 0.5 + 0.5 * sin(uTime * 0.5));
    col = mix(farFogCol, wallBase + wallEmit, fog);
  }

  // Radiant vanishing-point portal bloom aligned with the curving tunnel bore.
  vec3 portalDir = normalize(vec3(tunnelPath(camZ + 14.0), camZ + 14.0) - ro);
  float portalAlign = clamp(dot(rd, portalDir), 0.0, 1.0);
  float portalGlow = pow(portalAlign, max(4.0, 14.0 - uBass * 4.5));
  vec3 portalCol = mix(vec3(0.12, 0.96, 0.82), vec3(0.86, 0.28, 1.0), 0.5 + 0.5 * sin(uTime * 0.7));
  col += portalCol * portalGlow * (0.85 + uLevel * 0.85);

  // Add volumetric aurora curtains and warp streaks.
  col += auroraAccum * (1.05 + uLevel * 0.55);
  col += warpParticles;

  float vig = 1.0 - dot(uv * vec2(0.52, 0.72), uv * vec2(0.52, 0.72));
  col *= clamp(vig, 0.22, 1.0);

  col = acesToneMap(col);
  col = pow(max(col, vec3(0.0)), vec3(0.95));
  fragColor = vec4(col, 1.0);
}
`;

const PRISM_PULSE_FRAGMENT = `${SHADER_HEADER}
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;
uniform float uFlow;
uniform float uBass;
uniform float uMid;
uniform float uTreble;
uniform float uLevel;

mat2 rot2D(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

vec3 iridescence(float x) {
  // Thin-film iridescent prism palette: cyan -> violet -> magenta -> gold -> turquoise.
  vec3 a = vec3(0.52, 0.50, 0.58);
  vec3 b = vec3(0.48, 0.44, 0.42);
  vec3 c = vec3(1.0, 1.0, 1.0);
  vec3 d = vec3(0.02, 0.28, 0.62);
  return clamp(a + b * cos(6.28318 * (c * x + d)), 0.0, 1.0);
}

vec3 acesToneMap(vec3 col) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((col * (a * col + b)) / (col * (c * col + d) + e), 0.0, 1.0);
}

float sdOctahedron(vec3 p, float s) {
  p = abs(p);
  float m = p.x + p.y + p.z - s;
  vec3 q;
  if (3.0 * p.x < m) {
    q = p.xyz;
  } else if (3.0 * p.y < m) {
    q = p.yzx;
  } else if (3.0 * p.z < m) {
    q = p.zxy;
  } else {
    return m * 0.57735027;
  }
  float k = clamp(0.5 * (q.z - q.y + s), 0.0, s);
  return length(vec3(q.x, q.y - s + k, q.z - k));
}

float sdPrism(vec3 p) {
  // Levitation & dual-axis hypnotic rotation.
  vec3 q = p - vec3(0.0, sin(uTime * 1.35) * 0.11, 0.0);
  q.xz = rot2D(uTime * 0.58 + uFlow * 0.22) * q.xz;
  q.yz = rot2D(0.32 + sin(uTime * 0.44) * 0.22) * q.yz;

  float pulseScale = 1.0 + uBass * 0.14 + uLevel * 0.05;
  q /= pulseScale;

  // Elongated faceted bipyramid crystal prism.
  vec3 stretched = vec3(q.x, q.y * 0.68, q.z);
  float oct = sdOctahedron(stretched, 1.08);

  // Subtle chamfered equatorial belt facets for extra jewel reflections.
  vec3 bevelP = q;
  bevelP.xz = rot2D(0.785398) * bevelP.xz;
  float belt = sdOctahedron(vec3(bevelP.x, bevelP.y * 0.92, bevelP.z), 1.02);
  float crystal = max(oct, belt - 0.12) - 0.025;
  return crystal * pulseScale * 0.78;
}

vec3 calcPrismNormal(vec3 p) {
  const vec2 e = vec2(0.0025, -0.0025);
  return normalize(
    e.xyy * sdPrism(p + e.xyy) +
    e.yyx * sdPrism(p + e.yyx) +
    e.yxy * sdPrism(p + e.yxy) +
    e.xxx * sdPrism(p + e.xxx)
  );
}

// Evaluates volumetric glow of 3 tilted 3D orbiting soundwave shockwave rings.
vec3 sampleOrbitRings(vec3 p) {
  vec3 glow = vec3(0.0);

  // Ring 1: Bass shockwave ring.
  {
    vec3 q = p;
    q.yz = rot2D(0.68 + sin(uTime * 0.5) * 0.16) * q.yz;
    q.xz = rot2D(uTime * 0.72) * q.xz;
    float ang = atan(q.z, q.x);
    float wave = sin(ang * 6.0 - uTime * 5.2) * (0.04 + uBass * 0.16);
    float rad = 1.56 + uBass * 0.14 + wave;
    vec2 tor = vec2(length(q.xz) - rad, q.y - sin(ang * 3.0 + uTime * 3.0) * (0.03 + uBass * 0.08));
    float d = length(tor);
    float intensity = exp(-d * 18.0) + 0.25 * exp(-d * 5.5);
    vec3 rCol = mix(vec3(0.14, 0.90, 1.0), vec3(0.45, 0.55, 1.0), 0.5 + 0.5 * sin(ang * 2.0 + uTime));
    glow += rCol * intensity * (0.58 + uBass * 0.95);
  }

  // Ring 2: Mid-range harmonic halo ring.
  {
    vec3 q = p;
    q.xy = rot2D(-0.82 + cos(uTime * 0.42) * 0.18) * q.xy;
    q.xz = rot2D(-uTime * 0.56) * q.xz;
    float ang = atan(q.z, q.x);
    float wave = cos(ang * 10.0 + uTime * 6.4) * (0.03 + uMid * 0.14);
    float rad = 2.02 + uMid * 0.12 + wave;
    vec2 tor = vec2(length(q.xz) - rad, q.y + cos(ang * 5.0 - uTime * 4.2) * (0.03 + uMid * 0.09));
    float d = length(tor);
    float intensity = exp(-d * 19.0) + 0.22 * exp(-d * 5.8);
    vec3 rCol = mix(vec3(0.76, 0.28, 1.0), vec3(1.0, 0.26, 0.70), 0.5 + 0.5 * cos(ang * 3.0 - uTime * 1.4));
    glow += rCol * intensity * (0.52 + uMid * 0.90);
  }

  // Ring 3: Treble shimmer orbital ring.
  {
    vec3 q = p;
    q.yz = rot2D(-0.52 + sin(uTime * 0.65) * 0.15) * q.yz;
    q.xy = rot2D(0.55 + uTime * 0.34) * q.xy;
    float ang = atan(q.z, q.x);
    float wave = sin(ang * 16.0 - uTime * 8.5) * (0.025 + uTreble * 0.11);
    float rad = 2.48 + uTreble * 0.10 + wave;
    vec2 tor = vec2(length(q.xz) - rad, q.y);
    float d = length(tor);
    float intensity = exp(-d * 22.0) + 0.18 * exp(-d * 6.5);
    vec3 rCol = mix(vec3(1.0, 0.72, 0.28), vec3(0.24, 0.96, 0.92), 0.5 + 0.5 * sin(ang * 4.0 + uTime * 2.0));
    glow += rCol * intensity * (0.44 + uTreble * 0.95);
  }

  return glow;
}

void main() {
  vec2 res = max(uResolution, vec2(1.0));
  vec2 uv = (gl_FragCoord.xy - 0.5 * res) / res.y;

  // Deep cosmic concert stage backdrop with nebula bloom and expanding audio shockwaves.
  float rScreen = length(uv);
  float angle = atan(uv.y, uv.x);
  vec3 bg = mix(vec3(0.055, 0.028, 0.135), vec3(0.012, 0.014, 0.036), smoothstep(0.0, 0.92, rScreen));

  // Soft cosmic nebula wisps.
  float neb = 0.5 + 0.5 * sin(angle * 3.0 + uTime * 0.45 + rScreen * 4.0);
  bg += mix(vec3(0.06, 0.22, 0.42), vec3(0.32, 0.08, 0.36), neb) * exp(-rScreen * 2.1) * (0.55 + uLevel * 0.55);

  // Twinkling background starfield.
  vec2 sCell = floor(uv * 54.0);
  vec2 sLocal = fract(uv * 54.0) - 0.5;
  float srnd = hash21(sCell);
  if (srnd > 0.94) {
    float tw = 0.5 + 0.5 * sin(uTime * (2.0 + srnd * 5.0) + srnd * 31.0);
    bg += vec3(0.75, 0.88, 1.0) * smoothstep(0.14, 0.01, length(sLocal)) * tw * (0.7 + uTreble * 0.6);
  }

  // Expanding concentric acoustic shockwave pulses in the backdrop.
  float shockPhase = fract(uTime * 0.42 + uFlow * 0.12);
  float shockR = shockPhase * 1.25;
  float shockRing = exp(-abs(rScreen - shockR) * 28.0) * (1.0 - shockPhase);
  float shockPhase2 = fract(shockPhase + 0.5);
  float shockR2 = shockPhase2 * 1.25;
  float shockRing2 = exp(-abs(rScreen - shockR2) * 32.0) * (1.0 - shockPhase2);
  bg += vec3(0.22, 0.85, 1.0) * shockRing * (0.28 + uBass * 0.72);
  bg += vec3(0.88, 0.28, 0.96) * shockRing2 * (0.22 + uMid * 0.62);

  // Subtle volumetric starlight rays radiating from behind the prism.
  float rayBase = clamp(0.5 + 0.5 * sin(angle * 8.0 - uTime * 0.8), 0.0, 1.0);
  float ray2 = rayBase * rayBase;
  float rays = ray2 * ray2 * ray2;
  bg += iridescence(angle * 0.15 + uTime * 0.12) * rays * exp(-rScreen * 2.8) * (0.26 + uLevel * 0.52);

  // Orbiting camera viewing the floating 3D crystal prism.
  float camOrbit = sin(uTime * 0.28) * 0.45;
  float camDist = 4.35 - uBass * 0.28;
  vec3 ro = vec3(sin(camOrbit) * camDist, 0.28 + sin(uTime * 0.45) * 0.18, cos(camOrbit) * camDist);
  vec3 ta = vec3(0.0, 0.02, 0.0);
  vec3 ww = normalize(ta - ro);
  vec3 uu = normalize(cross(vec3(0.0, 1.0, 0.0), ww));
  vec3 vv = cross(ww, uu);
  vec3 rd = normalize(ww * 1.48 + uu * uv.x + vv * uv.y);

  // Raymarch the floating crystal prism + integrate 3D orbiting soundwave rings with true depth occlusion.
  float t = 1.15;
  bool hit = false;
  vec3 ringAccum = vec3(0.0);
  float minPrismDist = 10.0;

  for (int i = 0; i < 64; i++) {
    vec3 pos = ro + rd * t;
    float d = sdPrism(pos);
    minPrismDist = min(minPrismDist, d);

    if (d < 0.002) {
      hit = true;
      break;
    }

    float stepSize = min(d, 0.13);

    // Accumulate step-invariant volumetric glow of the 3 orbiting 3D rings within the orbital shell.
    float radialLen = length(pos);
    if (radialLen > 1.0 && radialLen < 3.1) {
      ringAccum += sampleOrbitRings(pos) * stepSize * 0.46;
    }

    t += stepSize;
    if (t > 8.5) {
      break;
    }
  }

  vec3 col = bg;

  // Radiant halo immediately surrounding the crystal prism.
  col += iridescence(uTime * 0.18 + rScreen * 0.5) * exp(-max(minPrismDist, 0.0) * 5.2) * (0.36 + uLevel * 0.48);

  if (hit) {
    vec3 hitPos = ro + rd * t;
    vec3 n = calcPrismNormal(hitPos);
    vec3 v = -rd;
    float ndotv = clamp(dot(n, v), 0.0, 1.0);
    float fresnel = pow(max(1.0 - ndotv, 0.0), 2.8);

    // Three-point concert stage lighting for crisp crystal facets.
    vec3 l1 = normalize(vec3(1.4, 1.8, 1.5));
    vec3 l2 = normalize(vec3(-1.8, -0.7, 1.1));
    vec3 l3 = normalize(vec3(0.2, 1.5, -1.8));

    float diff1 = max(dot(n, l1), 0.0);
    float diff2 = max(dot(n, l2), 0.0);
    float spec1 = pow(max(dot(reflect(-l1, n), v), 0.0), 42.0);
    float spec2 = pow(max(dot(reflect(-l2, n), v), 0.0), 28.0);
    float spec3 = pow(max(dot(reflect(-l3, n), v), 0.0), 36.0);

    // Chromatic thin-film dispersion across crystal planes.
    float iridPhase = fresnel * 1.15 + dot(n, l1) * 0.35 + hitPos.y * 0.28 + uTime * 0.14;
    vec3 iridCol = iridescence(iridPhase);
    vec3 deepCrystal = vec3(0.05, 0.07, 0.18);

    // Pulsing internal energy core shining through crystal facets.
    float coreGlow = pow(ndotv, 1.8) * (0.45 + uBass * 0.85 + uLevel * 0.45);
    vec3 coreCol = mix(vec3(0.22, 0.94, 1.0), vec3(1.0, 0.35, 0.82), 0.5 + 0.5 * sin(uTime * 1.8));

    vec3 prismCol = deepCrystal * (0.35 + diff1 * 0.55 + diff2 * 0.35);
    prismCol += iridCol * (0.32 + diff1 * 0.55 + fresnel * (1.25 + uMid * 0.65));
    prismCol += coreCol * coreGlow * 0.85;
    prismCol += vec3(0.85, 0.96, 1.0) * spec1 * (1.1 + uTreble * 0.8);
    prismCol += vec3(1.0, 0.55, 0.92) * spec2 * (0.8 + uMid * 0.5);
    prismCol += vec3(0.38, 0.95, 1.0) * spec3 * 0.7;

    // Slight crystalline translucency blending background rays through facets.
    col = mix(col * 0.32 + prismCol, prismCol, 0.84);
  }

  // Composite orbiting 3D soundwave shockwave rings (naturally occluded behind hit prism!).
  col += ringAccum;

  // Glossy stage floor reflection pulse underneath the floating crystal.
  if (uv.y < -0.26) {
    float floorDist = abs(uv.y + 0.38);
    float floorPool = exp(-abs(uv.x) * 3.4) * exp(-floorDist * 14.0);
    col += mix(vec3(0.18, 0.85, 1.0), vec3(0.82, 0.28, 1.0), 0.5 + 0.5 * sin(uTime)) * floorPool * (0.28 + uBass * 0.45);
  }

  float vig = 1.0 - dot(uv * vec2(0.48, 0.68), uv * vec2(0.48, 0.68));
  col *= clamp(vig, 0.24, 1.0);

  col = acesToneMap(col);
  col = pow(max(col, vec3(0.0)), vec3(0.95));
  fragColor = vec4(col, 1.0);
}
`;

interface ProgramBundle {
  program: WebGLProgram;
  uResolution: WebGLUniformLocation | null;
  uTime: WebGLUniformLocation | null;
  uFlow: WebGLUniformLocation | null;
  uBass: WebGLUniformLocation | null;
  uMid: WebGLUniformLocation | null;
  uTreble: WebGLUniformLocation | null;
  uLevel: WebGLUniformLocation | null;
}

const THEME_SHADERS: Record<StageVisualTheme, string> = {
  cyberGrid: CYBER_GRID_FRAGMENT,
  auroraTunnel: AURORA_TUNNEL_FRAGMENT,
  prismPulse: PRISM_PULSE_FRAGMENT,
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export class StageWebGL2Visualizer {
  private readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private programs = new Map<StageVisualTheme, ProgramBundle>();
  private resizeObserver: ResizeObserver | null = null;

  private theme: StageVisualTheme = 'cyberGrid';
  private disposed = false;
  private contextLost = false;

  // Target live audio state
  private rawBass = 0;
  private rawMid = 0;
  private rawTreble = 0;
  private rawLevel = 0;
  private playing = false;

  // Smoothed visual driver state
  private smoothBass = 0.24;
  private smoothMid = 0.22;
  private smoothTreble = 0.2;
  private smoothLevel = 0.24;
  private stageTime = 0;
  private flowTime = 0;
  private lastTimestamp = 0;

  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
  };

  private readonly handleContextRestored = (): void => {
    if (this.disposed) return;
    this.contextLost = false;
    this.initWebGLResources();
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.lastTimestamp = typeof performance !== 'undefined' ? performance.now() : 0;

    try {
      const gl = canvas.getContext('webgl2', {
        preserveDrawingBuffer: true,
        antialias: true,
        alpha: false,
      });
      if (gl) {
        this.gl = gl;
        canvas.addEventListener('webglcontextlost', this.handleContextLost);
        canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
        const ready = this.initWebGLResources();
        if (!ready) {
          this.releaseWebGLResources();
          this.gl = null;
        }
      }
    } catch {
      this.gl = null;
    }

    if (!this.gl) {
      try {
        this.ctx2d = canvas.getContext('2d');
      } catch {
        this.ctx2d = null;
      }
    }

    this.resizeToDisplaySize();

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.resizeToDisplaySize();
      });
      this.resizeObserver.observe(canvas);
      if (canvas.parentElement) {
        this.resizeObserver.observe(canvas.parentElement);
      }
    }
  }

  public setTheme(theme: StageVisualTheme): void {
    this.theme = theme;
  }

  public updateAudio(
    bass: number,
    mid: number,
    treble: number,
    level: number,
    isPlaying: boolean,
  ): void {
    this.rawBass = clamp01(bass);
    this.rawMid = clamp01(mid);
    this.rawTreble = clamp01(treble);
    this.rawLevel = clamp01(level);
    this.playing = isPlaying;
  }

  public renderFrame(): void {
    if (this.disposed) return;

    const now = typeof performance !== 'undefined' ? performance.now() : this.lastTimestamp + 16.67;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

    this.stageTime += dt;

    // Synthesize a vivid harmonic idle motion when paused, while still responding immediately
    // if live keyboard / chord pad input triggers audio energy.
    const liveSignal = Math.max(this.rawBass, this.rawMid, this.rawTreble, this.rawLevel);
    const hasLiveAudio = this.playing || liveSignal > 0.04;

    const idleBass =
      0.24 + 0.14 * Math.sin(this.stageTime * 1.65) + 0.06 * Math.sin(this.stageTime * 3.3);
    const idleMid =
      0.22 + 0.12 * Math.sin(this.stageTime * 1.25 + 1.1) + 0.05 * Math.cos(this.stageTime * 2.4);
    const idleTreble =
      0.20 + 0.11 * Math.cos(this.stageTime * 1.9 + 2.3) + 0.05 * Math.sin(this.stageTime * 3.7);
    const idleLevel = 0.25 + 0.10 * Math.sin(this.stageTime * 1.4 + 0.5);

    const targetBass = hasLiveAudio ? Math.max(idleBass * 0.35, this.rawBass) : idleBass;
    const targetMid = hasLiveAudio ? Math.max(idleMid * 0.35, this.rawMid) : idleMid;
    const targetTreble = hasLiveAudio ? Math.max(idleTreble * 0.35, this.rawTreble) : idleTreble;
    const targetLevel = hasLiveAudio ? Math.max(idleLevel * 0.35, this.rawLevel) : idleLevel;

    // Fast attack, graceful decay smoothing for punchy concert visuals.
    this.smoothBass = this.smoothAudio(this.smoothBass, targetBass, dt);
    this.smoothMid = this.smoothAudio(this.smoothMid, targetMid, dt);
    this.smoothTreble = this.smoothAudio(this.smoothTreble, targetTreble, dt);
    this.smoothLevel = this.smoothAudio(this.smoothLevel, targetLevel, dt);

    const flowSpeed = (this.playing ? 1.15 : 0.65) + this.smoothBass * 1.35 + this.smoothLevel * 0.45;
    this.flowTime += dt * flowSpeed;

    this.resizeToDisplaySize();

    if (this.gl && !this.contextLost) {
      this.renderWebGL2();
    } else if (this.ctx2d) {
      this.renderFallback2D();
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.releaseWebGLResources();
    this.gl = null;
    this.ctx2d = null;
  }

  private smoothAudio(current: number, target: number, dt: number): number {
    const rate = target > current ? 18.0 : 6.5;
    const alpha = 1 - Math.exp(-rate * dt);
    return current + (target - current) * alpha;
  }

  private resizeToDisplaySize(): void {
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const rect = this.canvas.getBoundingClientRect();
    const cssWidth = Math.max(1, Math.floor(rect.width || this.canvas.clientWidth || 640));
    const cssHeight = Math.max(1, Math.floor(rect.height || this.canvas.clientHeight || 360));
    const backingWidth = Math.max(1, Math.floor(cssWidth * dpr));
    const backingHeight = Math.max(1, Math.floor(cssHeight * dpr));

    if (this.canvas.width !== backingWidth || this.canvas.height !== backingHeight) {
      this.canvas.width = backingWidth;
      this.canvas.height = backingHeight;
    }
  }

  private initWebGLResources(): boolean {
    const gl = this.gl;
    if (!gl) return false;

    this.releaseWebGLResources();

    const vertShader = this.compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    if (!vertShader) return false;

    const vao = gl.createVertexArray();
    if (!vao) {
      gl.deleteShader(vertShader);
      return false;
    }
    this.vao = vao;

    const themes: StageVisualTheme[] = ['cyberGrid', 'auroraTunnel', 'prismPulse'];
    for (const theme of themes) {
      const fragShader = this.compileShader(gl, gl.FRAGMENT_SHADER, THEME_SHADERS[theme]);
      if (!fragShader) {
        gl.deleteShader(vertShader);
        return false;
      }

      const program = gl.createProgram();
      if (!program) {
        gl.deleteShader(fragShader);
        gl.deleteShader(vertShader);
        return false;
      }

      gl.attachShader(program, vertShader);
      gl.attachShader(program, fragShader);
      gl.linkProgram(program);
      gl.deleteShader(fragShader);

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        gl.deleteShader(vertShader);
        return false;
      }

      this.programs.set(theme, {
        program,
        uResolution: gl.getUniformLocation(program, 'uResolution'),
        uTime: gl.getUniformLocation(program, 'uTime'),
        uFlow: gl.getUniformLocation(program, 'uFlow'),
        uBass: gl.getUniformLocation(program, 'uBass'),
        uMid: gl.getUniformLocation(program, 'uMid'),
        uTreble: gl.getUniformLocation(program, 'uTreble'),
        uLevel: gl.getUniformLocation(program, 'uLevel'),
      });
    }

    gl.deleteShader(vertShader);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    return true;
  }

  private compileShader(
    gl: WebGL2RenderingContext,
    type: number,
    source: string,
  ): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  private releaseWebGLResources(): void {
    const gl = this.gl;
    if (!gl) {
      this.programs.clear();
      this.vao = null;
      return;
    }

    for (const bundle of this.programs.values()) {
      gl.deleteProgram(bundle.program);
    }
    this.programs.clear();

    if (this.vao) {
      gl.deleteVertexArray(this.vao);
      this.vao = null;
    }
  }

  private renderWebGL2(): void {
    const gl = this.gl;
    if (!gl || !this.vao) return;
    const bundle = this.programs.get(this.theme) ?? this.programs.get('cyberGrid');
    if (!bundle) return;

    const width = this.canvas.width;
    const height = this.canvas.height;
    gl.viewport(0, 0, width, height);
    gl.clearColor(0.02, 0.02, 0.06, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(bundle.program);
    gl.bindVertexArray(this.vao);

    if (bundle.uResolution) gl.uniform2f(bundle.uResolution, width, height);
    if (bundle.uTime) gl.uniform1f(bundle.uTime, this.stageTime);
    if (bundle.uFlow) gl.uniform1f(bundle.uFlow, this.flowTime);
    if (bundle.uBass) gl.uniform1f(bundle.uBass, this.smoothBass);
    if (bundle.uMid) gl.uniform1f(bundle.uMid, this.smoothMid);
    if (bundle.uTreble) gl.uniform1f(bundle.uTreble, this.smoothTreble);
    if (bundle.uLevel) gl.uniform1f(bundle.uLevel, this.smoothLevel);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  private renderFallback2D(): void {
    const ctx = this.ctx2d;
    if (!ctx) return;

    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const minDim = Math.min(w, h);

    // Rich dark stage backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    if (this.theme === 'cyberGrid') {
      bg.addColorStop(0, '#09061a');
      bg.addColorStop(0.54, '#2d0c3b');
      bg.addColorStop(1, '#060814');
    } else if (this.theme === 'auroraTunnel') {
      bg.addColorStop(0, '#040d1a');
      bg.addColorStop(0.5, '#0b1e38');
      bg.addColorStop(1, '#120829');
    } else {
      bg.addColorStop(0, '#070818');
      bg.addColorStop(0.5, '#190c33');
      bg.addColorStop(1, '#050712');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    if (this.theme === 'cyberGrid') {
      const horizonY = h * 0.54;
      const sunR = minDim * (0.19 + this.smoothBass * 0.045);
      const sunGrad = ctx.createLinearGradient(0, horizonY - sunR * 1.4, 0, horizonY);
      sunGrad.addColorStop(0, '#fde047');
      sunGrad.addColorStop(0.5, '#fb7185');
      sunGrad.addColorStop(1, '#d946ef');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(cx, horizonY - sunR * 0.55, sunR, 0, Math.PI * 2);
      ctx.fill();

      // Perspective neon grid lines
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.42 + this.smoothLevel * 0.35})`;
      ctx.lineWidth = Math.max(1, minDim * 0.003);
      ctx.beginPath();
      for (let i = -8; i <= 8; i++) {
        ctx.moveTo(cx + i * w * 0.03, horizonY);
        ctx.lineTo(cx + i * w * 0.16, h);
      }
      const scroll = (this.flowTime * 0.45) % 1;
      for (let row = 0; row < 10; row++) {
        const t = Math.pow((row + scroll) / 10, 2);
        const y = horizonY + t * (h - horizonY);
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
    } else if (this.theme === 'auroraTunnel') {
      const rings = 10;
      const scroll = (this.flowTime * 0.55) % 1;
      ctx.lineWidth = Math.max(1.5, minDim * 0.004);
      for (let i = 0; i < rings; i++) {
        const t = ((i + scroll) / rings);
        const radius = minDim * 0.06 + Math.pow(t, 1.8) * minDim * 0.65 * (1 + this.smoothBass * 0.12);
        const rot = this.stageTime * 0.35 + t * 0.8;
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(52, 211, 153, ${Math.min(1, t * 0.9)})`
          : `rgba(167, 139, 250, ${Math.min(1, t * 0.9)})`;
        ctx.beginPath();
        for (let s = 0; s <= 6; s++) {
          const ang = rot + (s * Math.PI) / 3;
          const x = cx + Math.cos(ang) * radius;
          const y = cy + Math.sin(ang) * radius;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else {
      // PrismPulse 2D fallback: orbiting rings + iridescent diamond prism
      for (let r = 0; r < 3; r++) {
        const radiusX = minDim * (0.24 + r * 0.09 + this.smoothBass * 0.03);
        const radiusY = radiusX * (0.38 + 0.12 * Math.sin(this.stageTime + r));
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(this.stageTime * (0.4 + r * 0.25) * (r % 2 === 0 ? 1 : -1));
        ctx.strokeStyle = r === 0 ? '#38bdf8' : r === 1 ? '#c084fc' : '#fbbf24';
        ctx.lineWidth = Math.max(1.5, minDim * 0.0045);
        ctx.beginPath();
        ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const pr = minDim * (0.16 + this.smoothBass * 0.03);
      const grad = ctx.createLinearGradient(cx - pr, cy - pr, cx + pr, cy + pr);
      grad.addColorStop(0, '#38bdf8');
      grad.addColorStop(0.5, '#a855f7');
      grad.addColorStop(1, '#fb7185');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, cy - pr * 1.35);
      ctx.lineTo(cx + pr * 0.85, cy);
      ctx.lineTo(cx, cy + pr * 1.35);
      ctx.lineTo(cx - pr * 0.85, cy);
      ctx.closePath();
      ctx.fill();
    }
  }
}

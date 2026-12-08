import type { OpticsMode, Vec3, WorldState } from '../types';
import {
  getCanyonCenterX,
  MOUNTAIN_TUNNELS,
  MountainTunnel,
  sampleTunnel,
} from '../sim/terrainFeatures';
import type { CameraProjection } from './canopyRenderer';

/**
 * Pure zero-dependency WebGL2 Hardware Z-Buffered Low-Poly Synthetic Vision Renderer
 *
 * Aesthetic: Iconic deep-midnight flat-shaded low-poly facets with crisp 1px
 * anti-aliased holographic wireframe triangle edges + sweeping LIDAR pulse wave,
 * backed by a 24-bit hardware Z-buffer so towering mountains, canyon stone arches,
 * and fly-through mountain caverns have ZERO X-ray clipping or near-plane tears.
 */

const CAVERN_TUNNELS = MOUNTAIN_TUNNELS.filter((t) => t.kind === 'CAVERN').slice(0, 4);

const SKY_VS = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vNdc;
void main() {
  vNdc = POS[gl_VertexID];
  gl_Position = vec4(vNdc, 0.9999, 1.0);
}
`;

const SKY_FS = `#version 300 es
precision highp float;
in vec2 vNdc;
out vec4 fragColor;

uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uForward;
uniform vec4 uProj; // (2*focal/W, 2*focal/H, 2*cx/W - 1, 1 - 2*cy/H)
uniform int uOptics; // 0=DUSK, 1=DAY, 2=NVG, 3=FLIR
uniform float uInCavern;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  float cx = (vNdc.x - uProj.z) / uProj.x;
  float cy = (vNdc.y - uProj.w) / uProj.y;
  vec3 dir = normalize(uForward + uRight * cx + uUp * cy);

  float el = dir.y;
  vec3 sunDir = normalize(vec3(0.32, 0.12, 0.94));
  float sunDot = max(dot(dir, sunDir), 0.0);

  vec3 skyZenith, skyMid, skyHoriz, gndHoriz, gndDeep, glowCol, rimCol, sunCol;
  if (uOptics == 1) {
    skyZenith = vec3(0.03, 0.10, 0.22);
    skyMid    = vec3(0.09, 0.24, 0.42);
    skyHoriz  = vec3(0.26, 0.48, 0.68);
    gndHoriz  = vec3(0.12, 0.22, 0.32);
    gndDeep   = vec3(0.04, 0.08, 0.13);
    glowCol   = vec3(0.45, 0.85, 1.0);
    rimCol    = vec3(0.75, 0.92, 1.0);
    sunCol    = vec3(1.0, 0.96, 0.86);
  } else if (uOptics == 2) {
    skyZenith = vec3(0.005, 0.028, 0.014);
    skyMid    = vec3(0.012, 0.075, 0.036);
    skyHoriz  = vec3(0.04, 0.19, 0.09);
    gndHoriz  = vec3(0.025, 0.12, 0.06);
    gndDeep   = vec3(0.006, 0.032, 0.015);
    glowCol   = vec3(0.24, 1.0, 0.60);
    rimCol    = vec3(0.34, 1.0, 0.70);
    sunCol    = vec3(0.55, 1.0, 0.76);
  } else if (uOptics == 3) {
    skyZenith = vec3(0.025, 0.032, 0.048);
    skyMid    = vec3(0.06, 0.08, 0.11);
    skyHoriz  = vec3(0.14, 0.17, 0.22);
    gndHoriz  = vec3(0.14, 0.17, 0.22);
    gndDeep   = vec3(0.04, 0.05, 0.07);
    glowCol   = vec3(0.75, 0.85, 0.95);
    rimCol    = vec3(0.90, 0.95, 1.0);
    sunCol    = vec3(1.0, 1.0, 1.0);
  } else {
    // Classic XF-27 VALKYRIE deep twilight synthetic-vision sky + thin warm horizon limb
    skyZenith = vec3(0.008, 0.018, 0.048);
    skyMid    = vec3(0.026, 0.062, 0.135);
    skyHoriz  = vec3(0.095, 0.155, 0.255);
    gndHoriz  = vec3(0.048, 0.085, 0.155);
    gndDeep   = vec3(0.012, 0.024, 0.052);
    glowCol   = vec3(0.26, 0.80, 1.0);
    rimCol    = vec3(0.96, 0.48, 0.30);
    sunCol    = vec3(1.0, 0.74, 0.52);
  }

  vec3 col;
  if (el >= 0.0) {
    float t1 = smoothstep(0.0, 0.24, el);
    float t2 = smoothstep(0.16, 0.75, el);
    col = mix(skyHoriz, skyMid, t1);
    col = mix(col, skyZenith, t2);
  } else {
    float tg = smoothstep(0.0, 0.32, -el);
    col = mix(gndHoriz, gndDeep, tg);
  }

  // Crisp signature horizon band (warm coral rim + cyan atmospheric glow)
  float horizBand = exp(-pow(el * 13.0, 2.0));
  float warmBand  = exp(-pow((el - 0.015) * 20.0, 2.0));
  col += glowCol * horizBand * 0.22;
  col += rimCol * warmBand * (0.22 + 0.28 * pow(sunDot, 2.5));

  // Subtle sun bloom
  float sunDisc = smoothstep(0.9993, 0.99985, sunDot);
  float sunHalo = pow(sunDot, 32.0) * 0.36 + pow(sunDot, 7.0) * 0.10;
  col += sunCol * (sunDisc * 1.1 + sunHalo);

  // Subtle upper-sky stars in DUSK / NVG
  if ((uOptics == 0 || uOptics == 2) && el > 0.07) {
    vec2 starUv = vec2(atan(dir.x, dir.z) * 44.0, asin(clamp(el, -1.0, 1.0)) * 44.0);
    vec2 cell = floor(starUv);
    vec2 f = fract(starUv) - 0.5;
    float rnd = hash21(cell);
    if (rnd > 0.968) {
      float star = smoothstep(0.14, 0.0, length(f)) * smoothstep(0.07, 0.28, el);
      col += (uOptics == 2 ? vec3(0.4, 1.0, 0.68) : vec3(0.72, 0.90, 1.0)) * star * 0.65;
    }
  }

  col *= mix(1.0, 0.68, uInCavern);
  fragColor = vec4(col, 1.0);
}
`;

// Exact organic domain-warped non-periodic FBM heightfield matching terrainFeatures.ts!
const TERRAIN_COMMON_GLSL = `
uniform vec3 uCavStart[4];
uniform vec3 uCavEnd[4];
uniform vec4 uCavParams[4]; // (curveX, curveY, rx, ry)
uniform float uCavOver[4];

float tHash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

vec2 tHash22(vec2 p) {
  return vec2(
    fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123),
    fract(sin(dot(p, vec2(269.5, 183.3))) * 43758.5453123)
  );
}

float vnoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = tHash21(i);
  float b = tHash21(i + vec2(1.0, 0.0));
  float c = tHash21(i + vec2(0.0, 1.0));
  float d = tHash21(i + vec2(1.0, 1.0));
  return a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y;
}

float ridgedFbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.56;
  float weight = 1.0;
  for (int i = 0; i < 4; i++) {
    float n = 1.0 - abs(vnoise2(p) * 2.0 - 1.0);
    n = n * n * weight;
    weight = clamp(n * 1.45, 0.25, 1.0);
    sum += n * amp;
    p = vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) * 2.07 + vec2(17.3, -11.9);
    amp *= 0.48;
  }
  return sum;
}

float macroFbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.55;
  for (int i = 0; i < 3; i++) {
    sum += vnoise2(p) * amp;
    p = vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) * 2.03 + vec2(7.1, 13.7);
    amp *= 0.48;
  }
  return clamp(sum, 0.0, 1.0);
}

float getCanyonCenterX(float z) {
  return sin(z * 0.00021) * 1650.0 + sin(z * 0.00049 + 0.9) * 520.0;
}

vec3 sampleCavCenter(int idx, float t) {
  float ct = clamp(t, 0.0, 1.0);
  vec3 s = uCavStart[idx];
  vec3 e = uCavEnd[idx];
  vec3 d = e - s;
  float hLen = max(length(d.xz), 1.0);
  vec2 perp = vec2(d.z / hLen, -d.x / hLen);
  float bend = sin(ct * 3.14159265);
  return vec3(
    s.x + d.x * ct + perp.x * uCavParams[idx].x * bend,
    s.y + d.y * ct + uCavParams[idx].y * bend,
    s.z + d.z * ct + perp.y * uCavParams[idx].x * bend
  );
}

float cavernOverburdenAt(float x, float z) {
  float addH = 0.0;
  for (int i = 0; i < 4; i++) {
    float ov = uCavOver[i];
    if (ov <= 0.0) continue;
    vec3 s = uCavStart[i];
    vec3 e = uCavEnd[i];
    vec2 d = e.xz - s.xz;
    float lenSq = max(dot(d, d), 1.0);
    float projT = dot(vec2(x, z) - s.xz, d) / lenSq;
    if (projT < -0.25 || projT > 1.25) continue;
    vec3 cen = sampleCavCenter(i, projT);
    float latDist = length(vec2(x, z) - cen.xz);
    float alongMask = smoothstep(-0.04, 0.13, projT) * smoothstep(1.04, 0.87, projT);
    float rx = uCavParams[i].z;
    float latMask = 1.0 - smoothstep(rx * 0.5, rx * 5.8, latDist);
    float crag = 0.78 + 0.34 * abs(sin(x * 0.0011 + z * 0.0009)) + 0.16 * cos(x * 0.0023 - z * 0.0019);
    addH = max(addH, ov * alongMask * latMask * crag);
  }
  return addH;
}

float getAlpineHeight(float x, float z) {
  float canyonX = getCanyonCenterX(z);
  float distFromCanyon = abs(x - canyonX);
  float canyonWall = smoothstep(540.0, 2200.0, distFromCanyon);

  float baseX = (x - getCanyonCenterX(-9200.0)) / 950.0;
  float baseZ = (z + 9200.0) / 2100.0;
  float baseMask = smoothstep(0.6, 1.35, length(vec2(baseX, baseZ)));

  // Domain warp + macro continent/basin variation + 4-octave rotated ridged multifractal
  float warpX = (vnoise2(vec2(x * 0.000085 + 3.1, z * 0.000085 - 1.7)) - 0.5) * 4200.0;
  float warpZ = (vnoise2(vec2(x * 0.000085 - 5.4, z * 0.000085 + 4.2)) - 0.5) * 4200.0;
  vec2 wp = vec2(x + warpX, z + warpZ);

  float macro = macroFbm(wp * 0.000058 + vec2(2.4, -3.8));
  float massifMask = smoothstep(0.24, 0.78, macro);
  float heroPeakMask = smoothstep(0.62, 0.94, macro);

  float ridges = ridgedFbm(wp * 0.000145);
  float foothills = macroFbm(vec2(x, z) * 0.00024 + vec2(9.2, -6.1)) * 520.0;
  float alpineMass =
    foothills +
    ridges * (750.0 + massifMask * 2550.0) +
    pow(clamp(ridges, 0.0, 1.4), 2.1) * heroPeakMask * 1950.0;

  float rimNoise = 0.45 + 0.95 * vnoise2(vec2(x * 0.00042 + 1.2, z * 0.00042 - 2.3));
  float rimCliff = smoothstep(480.0, 1550.0, distFromCanyon) * (540.0 * rimNoise);
  float cavernPeak = cavernOverburdenAt(x, z);

  float floorH = 240.0 + (vnoise2(vec2(x, z) * 0.0004) - 0.5) * 70.0;
  return max(120.0, floorH + (alpineMass * canyonWall + rimCliff) * baseMask + cavernPeak);
}
`;

// World-locked organic irregular low-poly triangular mesh (hash-jittered vertices -> ZERO square grid feel!)
const TERRAIN_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCellOffset; // integer grid cell offset in [-halfN, +halfN]
layout(location = 1) in vec3 aBary;       // (1,0,0), (0,1,0), or (0,0,1) for crisp wireframe edges

uniform vec3 uCamPos;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uForward;
uniform vec4 uProj;
uniform vec2 uDepthAB;
uniform vec2 uGridOrigin; // snapped to exact uCellStep -> ZERO vertex swimming!
uniform float uCellStep;

${TERRAIN_COMMON_GLSL}

out vec3 vWorldPos;
out vec3 vBary;
out float vCamZ;

void main() {
  // World-space integer lattice ID -> deterministic organic jitter shared identically by all adjacent triangles!
  vec2 cellIdx = floor(uGridOrigin / uCellStep + 0.5) + aCellOffset;
  vec2 jitter = (tHash22(cellIdx) - 0.5) * (uCellStep * 0.66);
  float wx = cellIdx.x * uCellStep + jitter.x;
  float wz = cellIdx.y * uCellStep + jitter.y;
  float wy = getAlpineHeight(wx, wz);

  vWorldPos = vec3(wx, wy, wz);
  vBary = aBary;

  vec3 rel = vWorldPos - uCamPos;
  vec3 cam = vec3(dot(rel, uRight), dot(rel, uUp), dot(rel, uForward));
  vCamZ = cam.z;

  gl_Position = vec4(
    cam.x * uProj.x + cam.z * uProj.z,
    cam.y * uProj.y + cam.z * uProj.w,
    cam.z * uDepthAB.x + uDepthAB.y,
    cam.z
  );
}
`;

// Pure Low-Poly Flat-Shaded Holographic Synthetic Vision Fragment Shader!
const TERRAIN_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vBary;
in float vCamZ;

uniform int uOptics;
uniform float uTime;
uniform float uMaxDist;

${TERRAIN_COMMON_GLSL}

out vec4 fragColor;

void main() {
  // Per-pixel clean elliptical cave mouth cutout
  for (int i = 0; i < 4; i++) {
    vec3 s = uCavStart[i];
    vec3 e = uCavEnd[i];
    vec3 d = e - s;
    float lenSq = max(dot(d, d), 1.0);
    float projT = dot(vWorldPos - s, d) / lenSq;
    if (projT >= -0.05 && projT <= 1.05) {
      vec3 cen = sampleCavCenter(i, projT);
      float hLen = max(length(d.xz), 1.0);
      vec2 rightXZ = vec2(d.z / hLen, -d.x / hLen);
      float lat = dot(vWorldPos.xz - cen.xz, rightXZ);
      float vert = vWorldPos.y - cen.y;
      float rx = uCavParams[i].z * 1.08;
      float ry = uCavParams[i].w * 1.08;
      if (vert > -ry * 1.65) {
        float normR = length(vec2(lat / rx, max(vert, 0.0) / ry));
        if (normR < 1.0) {
          discard;
        }
      }
    }
  }

  // Crisp flat-shaded geometric facet normal (1 uniform tone per low-poly triangle!)
  vec3 flatN = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
  if (flatN.y < 0.0) flatN = -flatN;

  vec3 lightDir = normalize(vec3(0.35, 0.62, 0.70));
  float facetDot = dot(flatN, lightDir);
  float facetShade = clamp(0.45 + facetDot * 0.55, 0.25, 1.15);

  float elevNorm = clamp((vWorldPos.y - 240.0) / 2800.0, 0.0, 1.0);
  float distFade = clamp(1.0 - vCamZ / uMaxDist, 0.0, 1.0);

  // Sweeping cyan LIDAR pulse wave
  float lidarWaveZ = mod(uTime * 5800.0, 24000.0) + 900.0;
  float lidarHit = exp(-pow((vCamZ - lidarWaveZ) / 1400.0, 2.0));

  // Crisp 1px anti-aliased holographic triangle wireframe edges!
  vec3 fw = max(fwidth(vBary), vec3(0.0005));
  vec3 a3 = smoothstep(vec3(0.0), fw * 1.15, vBary);
  float edge = 1.0 - min(min(a3.x, a3.y), a3.z);

  vec3 faceCol, wireCol, fogCol;
  if (uOptics == 1) {
    // DAY tactical blue low-poly
    faceCol = vec3(0.07 + elevNorm * 0.14, 0.14 + elevNorm * 0.18, 0.24 + elevNorm * 0.20) * facetShade;
    wireCol = mix(vec3(0.36, 0.78, 0.98), vec3(0.75, 0.95, 1.0), clamp(elevNorm + lidarHit, 0.0, 1.0));
    fogCol  = vec3(0.26, 0.48, 0.68);
  } else if (uOptics == 2) {
    // NVG emerald low-poly wireframe
    float lum = (0.06 + elevNorm * 0.22) * facetShade;
    faceCol = vec3(lum * 0.14, lum * 1.05, lum * 0.42);
    wireCol = mix(vec3(0.22, 0.88, 0.52), vec3(0.55, 1.0, 0.78), clamp(elevNorm * 0.7 + lidarHit, 0.0, 1.0));
    fogCol  = vec3(0.04, 0.19, 0.09);
  } else if (uOptics == 3) {
    // FLIR monochrome synthetic wireframe
    float lum = (0.08 + elevNorm * 0.28) * facetShade;
    faceCol = vec3(lum, lum * 1.04, lum * 1.10);
    wireCol = vec3(0.84, 0.90, 0.98);
    fogCol  = vec3(0.14, 0.17, 0.22);
  } else {
    // DUSK: Signature XF-27 VALKYRIE deep midnight-indigo low-poly facets + cyan/violet wireframes!
    faceCol = vec3(
      0.028 + elevNorm * 0.085,
      0.052 + elevNorm * 0.115,
      0.110 + elevNorm * 0.185
    ) * facetShade;
    faceCol += vec3(0.04, 0.18, 0.26) * lidarHit;
    wireCol = mix(
      vec3(0.24, 0.74, 0.95),
      vec3(0.54, 0.68, 1.0),
      smoothstep(0.45, 0.85, elevNorm)
    );
    wireCol = mix(wireCol, vec3(0.34, 0.98, 1.0), lidarHit);
    fogCol  = vec3(0.095, 0.155, 0.255);
  }

  float wireAlpha = clamp(distFade * (0.24 + elevNorm * 0.28 + lidarHit * 0.52), 0.04, 0.82);
  vec3 col = mix(faceCol, wireCol, edge * wireAlpha);

  float fogAmt = smoothstep(0.45, 1.0, clamp(vCamZ / uMaxDist, 0.0, 1.0));
  col = mix(col, fogCol, fogAmt * 0.92);

  fragColor = vec4(col, 1.0);
}
`;

// Matching Low-Poly Flat-Shaded Wireframe Shader for Stone Arches, Mountain Caverns & Runway!
const STRUCT_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aBary;
layout(location = 2) in vec3 aColor;
layout(location = 3) in vec2 aMeta; // x = emissive rib glow, y = cavern interior depth

uniform vec3 uCamPos;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uForward;
uniform vec4 uProj;
uniform vec2 uDepthAB;

out vec3 vWorldPos;
out vec3 vBary;
out vec3 vColor;
out vec2 vMeta;
out float vCamZ;

void main() {
  vWorldPos = aPos;
  vBary = aBary;
  vColor = aColor;
  vMeta = aMeta;

  vec3 rel = aPos - uCamPos;
  vec3 cam = vec3(dot(rel, uRight), dot(rel, uUp), dot(rel, uForward));
  vCamZ = cam.z;

  gl_Position = vec4(
    cam.x * uProj.x + cam.z * uProj.z,
    cam.y * uProj.y + cam.z * uProj.w,
    cam.z * uDepthAB.x + uDepthAB.y,
    cam.z
  );
}
`;

const STRUCT_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vBary;
in vec3 vColor;
in vec2 vMeta;
in float vCamZ;

uniform int uOptics;
uniform float uTime;

out vec4 fragColor;

void main() {
  vec3 flatN = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
  vec3 lightDir = normalize(vec3(0.35, 0.62, 0.70));
  float facetShade = clamp(0.42 + abs(dot(flatN, lightDir)) * 0.56, 0.22, 1.05);
  float interiorDim = mix(1.0, 0.52, vMeta.y);

  // Crisp low-poly wireframe edge matching TERRAIN_FS identically!
  vec3 fw = max(fwidth(vBary), vec3(0.0005));
  vec3 a3 = smoothstep(vec3(0.0), fw * 1.15, vBary);
  float edge = 1.0 - min(min(a3.x, a3.y), a3.z);

  float lidarWaveZ = mod(uTime * 5800.0, 24000.0) + 900.0;
  float lidarHit = exp(-pow((vCamZ - lidarWaveZ) / 1400.0, 2.0)) * (1.0 - vMeta.y * 0.55);

  vec3 faceCol, wireCol, fogCol;
  if (uOptics == 1) {
    faceCol = vec3(0.09, 0.16, 0.27) * facetShade * interiorDim;
    wireCol = vec3(0.45, 0.85, 1.0);
    fogCol  = vec3(0.26, 0.48, 0.68);
  } else if (uOptics == 2) {
    float l = 0.12 * facetShade * interiorDim;
    faceCol = vec3(l * 0.14, l * 1.05, l * 0.42);
    wireCol = vec3(0.32, 0.96, 0.62);
    fogCol  = vec3(0.04, 0.19, 0.09);
  } else if (uOptics == 3) {
    float l = 0.15 * facetShade * interiorDim;
    faceCol = vec3(l, l * 1.04, l * 1.10);
    wireCol = vec3(0.84, 0.90, 0.98);
    fogCol  = vec3(0.14, 0.17, 0.22);
  } else {
    // Deep midnight-indigo low-poly facets seamlessly matching TERRAIN_FS!
    faceCol = vec3(0.042, 0.072, 0.145) * facetShade * interiorDim;
    faceCol += vec3(0.04, 0.18, 0.26) * lidarHit;
    wireCol = mix(vec3(0.28, 0.78, 0.98), vec3(0.38, 0.98, 1.0), lidarHit);
    fogCol  = vec3(0.095, 0.155, 0.255);
  }

  float wireAlpha = clamp(0.26 + lidarHit * 0.52 - vMeta.y * 0.08, 0.14, 0.78);
  vec3 rockCol = mix(faceCol, wireCol, edge * wireAlpha);

  // Glowing holographic interior LIDAR guide ribs & runway edge markers
  float pulse = 0.72 + 0.28 * sin(uTime * 5.0 - vCamZ * 0.006);
  vec3 emissiveCol = (uOptics == 2) ? vec3(0.32, 1.0, 0.64) : vColor;
  vec3 col = mix(rockCol, emissiveCol * (1.15 * pulse), vMeta.x);

  float fogAmt = smoothstep(8500.0, 24000.0, vCamZ) * (1.0 - vMeta.y * 0.8);
  col = mix(col, fogCol, fogAmt * 0.9);

  fragColor = vec4(col, 1.0);
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type);
  if (!sh) throw new Error('WebGL2 createShader failed');
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh) || 'unknown shader error';
    gl.deleteShader(sh);
    throw new Error(`GLSL compile error: ${log}`);
  }
  return sh;
}

function linkProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) || 'unknown link error';
    gl.deleteProgram(prog);
    throw new Error(`GLSL link error: ${log}`);
  }
  return prog;
}

function hexToRgb01(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function norm3(v: Vec3): Vec3 {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

/**
 * Push a low-poly oriented 3D triangle with barycentric coords for crisp wireframe edges:
 * `[px,py,pz, bx,by,bz, r,g,b, emissive, depth]`
 */
function pushOrientedTri(
  out: number[],
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  desiredNormal: Vec3,
  color: [number, number, number],
  emissive: number,
  tunnelDepth: number,
  hideDiagEdge = false
): void {
  const e1 = sub3(p1, p0);
  const e2 = sub3(p2, p0);
  const cr = cross3(e1, e2);
  let a = p0;
  let b = p1;
  let c = p2;
  if (dot3(cr, desiredNormal) > 0) {
    b = p2;
    c = p1;
  }
  // Barycentric coordinates (if hideDiagEdge, push 1 edge component out so quad stays clean if desired)
  const b0 = [1, 0, 0];
  const b1 = [0, 1, hideDiagEdge ? 1 : 0];
  const b2 = [0, 0, 1];
  out.push(a.x, a.y, a.z, b0[0], b0[1], b0[2], color[0], color[1], color[2], emissive, tunnelDepth);
  out.push(b.x, b.y, b.z, b1[0], b1[1], b1[2], color[0], color[1], color[2], emissive, tunnelDepth);
  out.push(c.x, c.y, c.z, b2[0], b2[1], b2[2], color[0], color[1], color[2], emissive, tunnelDepth);
}

function pushOrientedQuad(
  out: number[],
  p00: Vec3,
  p10: Vec3,
  p11: Vec3,
  p01: Vec3,
  desiredNormal: Vec3,
  color: [number, number, number],
  emissive: number,
  tunnelDepth: number
): void {
  pushOrientedTri(out, p00, p10, p11, desiredNormal, color, emissive, tunnelDepth);
  pushOrientedTri(out, p00, p11, p01, desiredNormal, color, emissive, tunnelDepth);
}

function sampleProfileRing(
  tnl: MountainTunnel,
  t: number,
  ringSeed: number,
  scaleR: number,
  jaggedAmp: number,
  segs: number,
  anchorFloorToBedrock: boolean
): { pts: Vec3[]; center: Vec3 } {
  const s = sampleTunnel(tnl, t);
  const pts: Vec3[] = [];
  const seed = tnl.id.length * 1.37 + ringSeed * 1.93;

  for (let k = 0; k <= segs; k++) {
    const frac = k / segs;
    const ang = frac * Math.PI;
    const crag =
      1 +
      Math.sin(ang * 5 + seed) * jaggedAmp +
      Math.cos(ang * 9 - seed * 0.7) * (jaggedAmp * 0.5);

    const stalactite =
      tnl.kind === 'CAVERN' && frac > 0.22 && frac < 0.78 && (k + ringSeed) % 3 === 0
        ? -0.11 * Math.sin(frac * Math.PI)
        : 0;

    let lx = Math.cos(ang) * s.rx * scaleR * crag;
    let ly = Math.sin(ang) * s.ry * scaleR * (crag + stalactite);

    if (anchorFloorToBedrock) {
      const bedrockLocalY = -s.center.y - 160;
      const footLocalY = -s.center.y + 120;
      if (k === 0 || k === segs) {
        lx *= scaleR > 1.1 ? 1.48 : 1.06;
        ly = bedrockLocalY;
      } else if (k === 1 || k === segs - 1) {
        lx *= scaleR > 1.1 ? 1.24 : 1.02;
        ly = footLocalY;
      } else if (scaleR > 1.1 && (k === 2 || k === segs - 2)) {
        lx *= 1.08;
        ly = Math.min(ly, -s.ry * 0.12);
      }
    } else {
      if (k === 0 || k === segs) {
        ly = -s.ry * 0.86;
      } else if (k === 1 || k === segs - 1) {
        ly = -s.ry * 0.32;
      }
    }

    pts.push({
      x: s.center.x + s.right.x * lx + s.up.x * ly,
      y: s.center.y + s.right.y * lx + s.up.y * ly,
      z: s.center.z + s.right.z * lx + s.up.z * ly,
    });
  }
  return { pts, center: s.center };
}

function buildStaticWorldStructures(): Float32Array {
  const verts: number[] = [];

  for (const tnl of MOUNTAIN_TUNNELS) {
    const beaconRgb = hexToRgb01(tnl.beaconColor);

    if (tnl.kind === 'ARCH') {
      const lenSteps = 6;
      const segs = 12;
      const inRings: { pts: Vec3[]; center: Vec3 }[] = [];
      const outRings: { pts: Vec3[]; center: Vec3 }[] = [];

      for (let i = 0; i <= lenSteps; i++) {
        const t = i / lenSteps;
        inRings.push(sampleProfileRing(tnl, t, i, 1.0, 0.08, segs, true));
        outRings.push(sampleProfileRing(tnl, t, i + 40, 1.46, 0.14, segs, true));
      }

      for (let i = 0; i < lenSteps; i++) {
        const iA = inRings[i];
        const iB = inRings[i + 1];
        const oA = outRings[i];
        const oB = outRings[i + 1];

        for (let k = 0; k < segs; k++) {
          const midIn: Vec3 = {
            x: (iA.pts[k].x + iB.pts[k + 1].x) * 0.5,
            y: (iA.pts[k].y + iB.pts[k + 1].y) * 0.5,
            z: (iA.pts[k].z + iB.pts[k + 1].z) * 0.5,
          };
          const midCenter: Vec3 = {
            x: (iA.center.x + iB.center.x) * 0.5,
            y: (iA.center.y + iB.center.y) * 0.5,
            z: (iA.center.z + iB.center.z) * 0.5,
          };

          const inNormal = norm3(sub3(midCenter, midIn));
          pushOrientedQuad(
            verts,
            iA.pts[k],
            iA.pts[k + 1],
            iB.pts[k + 1],
            iB.pts[k],
            inNormal,
            [0.14, 0.2, 0.3],
            0.0,
            0.0
          );

          const midOut: Vec3 = {
            x: (oA.pts[k].x + oB.pts[k + 1].x) * 0.5,
            y: (oA.pts[k].y + oB.pts[k + 1].y) * 0.5,
            z: (oA.pts[k].z + oB.pts[k + 1].z) * 0.5,
          };
          const outNormal = norm3(sub3(midOut, midCenter));
          pushOrientedQuad(
            verts,
            oA.pts[k],
            oA.pts[k + 1],
            oB.pts[k + 1],
            oB.pts[k],
            outNormal,
            [0.2, 0.28, 0.4],
            0.0,
            0.0
          );
        }
      }

      const sStart = sampleTunnel(tnl, 0);
      const sEnd = sampleTunnel(tnl, 1);
      const backNorm = { x: -sStart.tangent.x, y: -sStart.tangent.y, z: -sStart.tangent.z };
      const frontNorm = sEnd.tangent;

      for (let k = 0; k < segs; k++) {
        pushOrientedQuad(
          verts,
          outRings[0].pts[k],
          outRings[0].pts[k + 1],
          inRings[0].pts[k + 1],
          inRings[0].pts[k],
          backNorm,
          [0.18, 0.25, 0.36],
          0.0,
          0.0
        );
        pushOrientedQuad(
          verts,
          outRings[lenSteps].pts[k],
          outRings[lenSteps].pts[k + 1],
          inRings[lenSteps].pts[k + 1],
          inRings[lenSteps].pts[k],
          frontNorm,
          [0.18, 0.25, 0.36],
          0.0,
          0.0
        );
      }

      const midIdx = Math.floor(lenSteps / 2);
      const ribA = inRings[midIdx];
      const ribB = inRings[midIdx + 1];
      for (let k = 2; k < segs - 2; k++) {
        const pMid: Vec3 = {
          x: (ribA.pts[k].x + ribA.pts[k + 1].x) * 0.5,
          y: (ribA.pts[k].y + ribA.pts[k + 1].y) * 0.5,
          z: (ribA.pts[k].z + ribA.pts[k + 1].z) * 0.5,
        };
        const inward = norm3(sub3(ribA.center, pMid));
        const inset = (p: Vec3): Vec3 => ({
          x: p.x + inward.x * 4,
          y: p.y + inward.y * 4,
          z: p.z + inward.z * 4,
        });
        const a0 = inset(ribA.pts[k]);
        const a1 = inset(ribA.pts[k + 1]);
        const b0 = inset({
          x: ribA.pts[k].x + (ribB.pts[k].x - ribA.pts[k].x) * 0.14,
          y: ribA.pts[k].y + (ribB.pts[k].y - ribA.pts[k].y) * 0.14,
          z: ribA.pts[k].z + (ribB.pts[k].z - ribA.pts[k].z) * 0.14,
        });
        const b1 = inset({
          x: ribA.pts[k + 1].x + (ribB.pts[k + 1].x - ribA.pts[k + 1].x) * 0.14,
          y: ribA.pts[k + 1].y + (ribB.pts[k + 1].y - ribA.pts[k + 1].y) * 0.14,
          z: ribA.pts[k + 1].z + (ribB.pts[k + 1].z - ribA.pts[k + 1].z) * 0.14,
        });
        pushOrientedQuad(verts, a0, a1, b1, b0, inward, beaconRgb, 1.0, 0.0);
      }
      continue;
    }

    // FLY-THROUGH LOW-POLY MOUNTAIN CAVERN
    const lenSteps = 28;
    const segs = 14;
    const rings: { pts: Vec3[]; center: Vec3 }[] = [];
    for (let i = 0; i <= lenSteps; i++) {
      const t = i / lenSteps;
      rings.push(sampleProfileRing(tnl, t, i, 1.0, 0.1, segs, false));
    }

    for (let i = 0; i < lenSteps; i++) {
      const rA = rings[i];
      const rB = rings[i + 1];
      const tMid = (i + 0.5) / lenSteps;
      const depthFactor = Math.sin(tMid * Math.PI);

      for (let k = 0; k < segs; k++) {
        const midPt: Vec3 = {
          x: (rA.pts[k].x + rB.pts[k + 1].x) * 0.5,
          y: (rA.pts[k].y + rB.pts[k + 1].y) * 0.5,
          z: (rA.pts[k].z + rB.pts[k + 1].z) * 0.5,
        };
        const midCen: Vec3 = {
          x: (rA.center.x + rB.center.x) * 0.5,
          y: (rA.center.y + rB.center.y) * 0.5,
          z: (rA.center.z + rB.center.z) * 0.5,
        };
        const inNorm = norm3(sub3(midCen, midPt));
        pushOrientedQuad(
          verts,
          rA.pts[k],
          rA.pts[k + 1],
          rB.pts[k + 1],
          rB.pts[k],
          inNorm,
          [0.14, 0.2, 0.3],
          0.0,
          depthFactor
        );
      }

      pushOrientedQuad(
        verts,
        rA.pts[0],
        rA.pts[segs],
        rB.pts[segs],
        rB.pts[0],
        { x: 0, y: 1, z: 0 },
        [0.1, 0.16, 0.24],
        0.0,
        depthFactor
      );

      if (i > 0 && i % 3 === 0) {
        const ribFrac = 0.12;
        for (let k = 1; k < segs - 1; k++) {
          const pMid: Vec3 = {
            x: (rA.pts[k].x + rA.pts[k + 1].x) * 0.5,
            y: (rA.pts[k].y + rA.pts[k + 1].y) * 0.5,
            z: (rA.pts[k].z + rA.pts[k + 1].z) * 0.5,
          };
          const inward = norm3(sub3(rA.center, pMid));
          const inset = (p: Vec3): Vec3 => ({
            x: p.x + inward.x * 5,
            y: p.y + inward.y * 5,
            z: p.z + inward.z * 5,
          });
          const a0 = inset(rA.pts[k]);
          const a1 = inset(rA.pts[k + 1]);
          const b0 = inset({
            x: rA.pts[k].x + (rB.pts[k].x - rA.pts[k].x) * ribFrac,
            y: rA.pts[k].y + (rB.pts[k].y - rA.pts[k].y) * ribFrac,
            z: rA.pts[k].z + (rB.pts[k].z - rA.pts[k].z) * ribFrac,
          });
          const b1 = inset({
            x: rA.pts[k + 1].x + (rB.pts[k + 1].x - rA.pts[k + 1].x) * ribFrac,
            y: rA.pts[k + 1].y + (rB.pts[k + 1].y - rA.pts[k + 1].y) * ribFrac,
            z: rA.pts[k + 1].z + (rB.pts[k + 1].z - rA.pts[k + 1].z) * ribFrac,
          });
          pushOrientedQuad(verts, a0, a1, b1, b0, inward, beaconRgb, 0.92, depthFactor * 0.4);
        }
      }
    }

    // Thick low-poly portal collars sealing both cave mouths seamlessly into the mountain
    for (const endSpec of [
      { t: 0, tInner: 0.04, ring: rings[0], signOut: -1 },
      { t: 1, tInner: 0.96, ring: rings[lenSteps], signOut: 1 },
    ]) {
      const s = sampleTunnel(tnl, endSpec.t);
      const outerFront = sampleProfileRing(tnl, endSpec.t, 120 + endSpec.t * 10, 1.44, 0.14, segs, true);
      const outerBack = sampleProfileRing(tnl, endSpec.tInner, 125 + endSpec.t * 10, 1.54, 0.14, segs, true);
      const outFaceNorm: Vec3 = {
        x: s.tangent.x * endSpec.signOut,
        y: s.tangent.y * endSpec.signOut,
        z: s.tangent.z * endSpec.signOut,
      };
      for (let k = 0; k < segs; k++) {
        pushOrientedQuad(
          verts,
          outerFront.pts[k],
          outerFront.pts[k + 1],
          endSpec.ring.pts[k + 1],
          endSpec.ring.pts[k],
          outFaceNorm,
          [0.18, 0.25, 0.36],
          0.0,
          0.05
        );
        const midOut: Vec3 = {
          x: (outerFront.pts[k].x + outerBack.pts[k + 1].x) * 0.5,
          y: (outerFront.pts[k].y + outerBack.pts[k + 1].y) * 0.5,
          z: (outerFront.pts[k].z + outerBack.pts[k + 1].z) * 0.5,
        };
        const outNorm = norm3(sub3(midOut, s.center));
        pushOrientedQuad(
          verts,
          outerFront.pts[k],
          outerFront.pts[k + 1],
          outerBack.pts[k + 1],
          outerBack.pts[k],
          outNorm,
          [0.18, 0.25, 0.36],
          0.0,
          0.05
        );
      }
    }
  }

  // Homebase Runway 36
  const rwX = getCanyonCenterX(-9200);
  const rwZ = -9200;
  const rwY = 266;
  pushOrientedQuad(
    verts,
    { x: rwX - 65, y: rwY, z: rwZ - 1400 },
    { x: rwX + 65, y: rwY, z: rwZ - 1400 },
    { x: rwX + 65, y: rwY, z: rwZ + 1800 },
    { x: rwX - 65, y: rwY, z: rwZ + 1800 },
    { x: 0, y: 1, z: 0 },
    [0.08, 0.14, 0.22],
    0.0,
    0.0
  );
  for (const side of [-66, 66]) {
    pushOrientedQuad(
      verts,
      { x: rwX + side - 3, y: rwY + 2, z: rwZ - 1400 },
      { x: rwX + side + 3, y: rwY + 2, z: rwZ - 1400 },
      { x: rwX + side + 3, y: rwY + 2, z: rwZ + 1800 },
      { x: rwX + side - 3, y: rwY + 2, z: rwZ + 1800 },
      { x: 0, y: 1, z: 0 },
      [0.34, 0.94, 1.0],
      0.95,
      0.0
    );
  }

  return new Float32Array(verts);
}

/**
 * Build non-indexed world-locked low-poly triangular grid with exact barycentric coordinates
 * so every single triangle gets razor-sharp flat shading + 1px anti-aliased wireframe edges!
 */
function buildLowPolyTerrainMesh(halfCells: number): { verts: Float32Array; vertCount: number } {
  const cellsPerSide = halfCells * 2;
  const totalVerts = cellsPerSide * cellsPerSide * 6;
  const verts = new Float32Array(totalVerts * 5); // [ox, oz, bx, by, bz]
  let p = 0;

  const pushV = (ox: number, oz: number, bx: number, by: number, bz: number) => {
    verts[p++] = ox;
    verts[p++] = oz;
    verts[p++] = bx;
    verts[p++] = by;
    verts[p++] = bz;
  };

  for (let j = -halfCells; j < halfCells; j++) {
    for (let i = -halfCells; i < halfCells; i++) {
      // Alternate diagonal split per checkerboard cell for authentic organic low-poly facets!
      if (((i + j) & 1) === 0) {
        pushV(i, j, 1, 0, 0);
        pushV(i + 1, j, 0, 1, 0);
        pushV(i + 1, j + 1, 0, 0, 1);

        pushV(i, j, 1, 0, 0);
        pushV(i + 1, j + 1, 0, 1, 0);
        pushV(i, j + 1, 0, 0, 1);
      } else {
        pushV(i, j, 1, 0, 0);
        pushV(i + 1, j, 0, 1, 0);
        pushV(i, j + 1, 0, 0, 1);

        pushV(i + 1, j, 1, 0, 0);
        pushV(i + 1, j + 1, 0, 1, 0);
        pushV(i, j + 1, 0, 0, 1);
      }
    }
  }

  return { verts, vertCount: totalVerts };
}

function opticsToInt(mode: OpticsMode): number {
  switch (mode) {
    case 'DAY':
      return 1;
    case 'NVG':
      return 2;
    case 'FLIR':
      return 3;
    case 'DUSK':
    default:
      return 0;
  }
}

export class GLWorldRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  public readonly available: boolean = false;

  private skyProg!: WebGLProgram;
  private terrainProg!: WebGLProgram;
  private structProg!: WebGLProgram;

  private emptyVao!: WebGLVertexArrayObject;
  private terrainVao!: WebGLVertexArrayObject;
  private terrainVertCount = 0;

  private structVao!: WebGLVertexArrayObject;
  private structVertCount = 0;

  private skyU!: Record<string, WebGLUniformLocation | null>;
  private terU!: Record<string, WebGLUniformLocation | null>;
  private strU!: Record<string, WebGLUniformLocation | null>;

  private cavStartFlat = new Float32Array(12);
  private cavEndFlat = new Float32Array(12);
  private cavParamsFlat = new Float32Array(16);
  private cavOverFlat = new Float32Array(4);

  private readonly cellStep = 480.0;
  private readonly halfCells = 42; // 84 x 84 low-poly cells covering ~40km x 40km!

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      depth: true,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      return;
    }
    this.gl = gl;

    try {
      this.skyProg = linkProgram(gl, SKY_VS, SKY_FS);
      this.terrainProg = linkProgram(gl, TERRAIN_VS, TERRAIN_FS);
      this.structProg = linkProgram(gl, STRUCT_VS, STRUCT_FS);
    } catch (err) {
      console.error('[GLWorldRenderer] shader init failed:', err);
      this.gl = null;
      return;
    }

    for (let i = 0; i < 4; i++) {
      const t = CAVERN_TUNNELS[i];
      if (!t) continue;
      this.cavStartFlat[i * 3] = t.start.x;
      this.cavStartFlat[i * 3 + 1] = t.start.y;
      this.cavStartFlat[i * 3 + 2] = t.start.z;
      this.cavEndFlat[i * 3] = t.end.x;
      this.cavEndFlat[i * 3 + 1] = t.end.y;
      this.cavEndFlat[i * 3 + 2] = t.end.z;
      this.cavParamsFlat[i * 4] = t.curveX;
      this.cavParamsFlat[i * 4 + 1] = t.curveY;
      this.cavParamsFlat[i * 4 + 2] = t.radiusX;
      this.cavParamsFlat[i * 4 + 3] = t.radiusY;
      this.cavOverFlat[i] = t.overburdenAdd;
    }

    this.emptyVao = gl.createVertexArray()!;

    // Upload static world-locked low-poly terrain mesh ONCE (14,112 triangles, 0ms CPU per frame!)
    const grid = buildLowPolyTerrainMesh(this.halfCells);
    this.terrainVertCount = grid.vertCount;
    this.terrainVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.terrainVao);
    const tVbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, tVbo);
    gl.bufferData(gl.ARRAY_BUFFER, grid.verts, gl.STATIC_DRAW);
    const tStride = 5 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, tStride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, tStride, 2 * 4);

    // Upload static 3D watertight low-poly stone arches, mountain caverns & runway ONCE
    const structData = buildStaticWorldStructures();
    this.structVertCount = structData.length / 11;
    this.structVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.structVao);
    const sVbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, sVbo);
    gl.bufferData(gl.ARRAY_BUFFER, structData, gl.STATIC_DRAW);
    const sStride = 11 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, sStride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, sStride, 3 * 4);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, sStride, 6 * 4);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, sStride, 9 * 4);
    gl.bindVertexArray(null);

    this.skyU = {
      uRight: gl.getUniformLocation(this.skyProg, 'uRight'),
      uUp: gl.getUniformLocation(this.skyProg, 'uUp'),
      uForward: gl.getUniformLocation(this.skyProg, 'uForward'),
      uProj: gl.getUniformLocation(this.skyProg, 'uProj'),
      uOptics: gl.getUniformLocation(this.skyProg, 'uOptics'),
      uInCavern: gl.getUniformLocation(this.skyProg, 'uInCavern'),
    };

    this.terU = {
      uCamPos: gl.getUniformLocation(this.terrainProg, 'uCamPos'),
      uRight: gl.getUniformLocation(this.terrainProg, 'uRight'),
      uUp: gl.getUniformLocation(this.terrainProg, 'uUp'),
      uForward: gl.getUniformLocation(this.terrainProg, 'uForward'),
      uProj: gl.getUniformLocation(this.terrainProg, 'uProj'),
      uDepthAB: gl.getUniformLocation(this.terrainProg, 'uDepthAB'),
      uGridOrigin: gl.getUniformLocation(this.terrainProg, 'uGridOrigin'),
      uCellStep: gl.getUniformLocation(this.terrainProg, 'uCellStep'),
      uMaxDist: gl.getUniformLocation(this.terrainProg, 'uMaxDist'),
      uOptics: gl.getUniformLocation(this.terrainProg, 'uOptics'),
      uTime: gl.getUniformLocation(this.terrainProg, 'uTime'),
      uCavStart: gl.getUniformLocation(this.terrainProg, 'uCavStart'),
      uCavEnd: gl.getUniformLocation(this.terrainProg, 'uCavEnd'),
      uCavParams: gl.getUniformLocation(this.terrainProg, 'uCavParams'),
      uCavOver: gl.getUniformLocation(this.terrainProg, 'uCavOver'),
    };

    this.strU = {
      uCamPos: gl.getUniformLocation(this.structProg, 'uCamPos'),
      uRight: gl.getUniformLocation(this.structProg, 'uRight'),
      uUp: gl.getUniformLocation(this.structProg, 'uUp'),
      uForward: gl.getUniformLocation(this.structProg, 'uForward'),
      uProj: gl.getUniformLocation(this.structProg, 'uProj'),
      uDepthAB: gl.getUniformLocation(this.structProg, 'uDepthAB'),
      uOptics: gl.getUniformLocation(this.structProg, 'uOptics'),
      uTime: gl.getUniformLocation(this.structProg, 'uTime'),
    };

    gl.useProgram(this.terrainProg);
    gl.uniform3fv(this.terU.uCavStart, this.cavStartFlat);
    gl.uniform3fv(this.terU.uCavEnd, this.cavEndFlat);
    gl.uniform4fv(this.terU.uCavParams, this.cavParamsFlat);
    gl.uniform1fv(this.terU.uCavOver, this.cavOverFlat);

    this.available = true;
  }

  public syncSize(): void {
    if (!this.gl) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.gl.viewport(0, 0, w, h);
  }

  public render(
    world: WorldState,
    proj: CameraProjection,
    shakeX: number,
    shakeY: number
  ): void {
    const gl = this.gl;
    if (!gl) return;

    this.syncSize();

    const { aircraft: ac, avionics: av } = world;
    const optInt = opticsToInt(av.opticsMode);

    const effCx = proj.cx + shakeX;
    const effCy = proj.cy + shakeY;
    const px = (2 * proj.focal) / proj.width;
    const py = (2 * proj.focal) / proj.height;
    const ox = (2 * effCx) / proj.width - 1;
    const oy = 1 - (2 * effCy) / proj.height;

    const zNear = 4.0;
    const zFar = 52000.0;
    const depthA = (zFar + zNear) / (zFar - zNear);
    const depthB = (-2 * zFar * zNear) / (zFar - zNear);

    gl.clearDepth(1.0);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    // 1) Full-screen Sky Dome
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.skyProg);
    gl.uniform3f(this.skyU.uRight, ac.basis.right.x, ac.basis.right.y, ac.basis.right.z);
    gl.uniform3f(this.skyU.uUp, ac.basis.up.x, ac.basis.up.y, ac.basis.up.z);
    gl.uniform3f(this.skyU.uForward, ac.basis.forward.x, ac.basis.forward.y, ac.basis.forward.z);
    gl.uniform4f(this.skyU.uProj, px, py, ox, oy);
    gl.uniform1i(this.skyU.uOptics, optInt);
    gl.uniform1f(this.skyU.uInCavern, ac.inCavern ? 1.0 : 0.0);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Enable hardware 24-bit Z-buffer for ALL low-poly mountains, stone arches & caverns!
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);

    // 2) World-locked flat-shaded low-poly wireframe mountain range
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.terrainProg);
    const gx0 = Math.round(ac.pos.x / this.cellStep) * this.cellStep;
    const gz0 = Math.round(ac.pos.z / this.cellStep) * this.cellStep;
    const maxDist = this.halfCells * this.cellStep * 0.96;
    gl.uniform3f(this.terU.uCamPos, ac.pos.x, ac.pos.y, ac.pos.z);
    gl.uniform3f(this.terU.uRight, ac.basis.right.x, ac.basis.right.y, ac.basis.right.z);
    gl.uniform3f(this.terU.uUp, ac.basis.up.x, ac.basis.up.y, ac.basis.up.z);
    gl.uniform3f(this.terU.uForward, ac.basis.forward.x, ac.basis.forward.y, ac.basis.forward.z);
    gl.uniform4f(this.terU.uProj, px, py, ox, oy);
    gl.uniform2f(this.terU.uDepthAB, depthA, depthB);
    gl.uniform2f(this.terU.uGridOrigin, gx0, gz0);
    gl.uniform1f(this.terU.uCellStep, this.cellStep);
    gl.uniform1f(this.terU.uMaxDist, maxDist);
    gl.uniform1i(this.terU.uOptics, optInt);
    gl.uniform1f(this.terU.uTime, av.missionTime);
    gl.bindVertexArray(this.terrainVao);
    gl.drawArrays(gl.TRIANGLES, 0, this.terrainVertCount);

    // 3) Backface-culled low-poly wireframe Stone Arches, Mountain Caverns & Runway
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.frontFace(gl.CCW);
    gl.useProgram(this.structProg);
    gl.uniform3f(this.strU.uCamPos, ac.pos.x, ac.pos.y, ac.pos.z);
    gl.uniform3f(this.strU.uRight, ac.basis.right.x, ac.basis.right.y, ac.basis.right.z);
    gl.uniform3f(this.strU.uUp, ac.basis.up.x, ac.basis.up.y, ac.basis.up.z);
    gl.uniform3f(this.strU.uForward, ac.basis.forward.x, ac.basis.forward.y, ac.basis.forward.z);
    gl.uniform4f(this.strU.uProj, px, py, ox, oy);
    gl.uniform2f(this.strU.uDepthAB, depthA, depthB);
    gl.uniform1i(this.strU.uOptics, optInt);
    gl.uniform1f(this.strU.uTime, av.missionTime);
    gl.bindVertexArray(this.structVao);
    gl.drawArrays(gl.TRIANGLES, 0, this.structVertCount);

    gl.bindVertexArray(null);
  }
}

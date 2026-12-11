"use client";

import { useEffect, useRef, useState } from "react";

interface SheetLine {
  done: boolean;
  label: string;
  meta: string;
}

interface DossierSheet {
  eyebrow: string;
  title: string;
  folio: string;
  status: string;
  statusTone: "ok" | "warn";
  summary: string;
  lines: SheetLine[];
}

const DOSSIER_SHEETS: DossierSheet[] = [
  {
    eyebrow: "EB-1A CRITERION 08",
    title: "Leading & Critical Role",
    folio: "03 / 10",
    status: "Needs 1 item",
    statusTone: "warn",
    summary: "Role scope and organizational reliance",
    lines: [
      { done: true, label: "Appointment & scope letter", meta: "PDF · 2025-10-12" },
      { done: true, label: "Architecture ownership brief", meta: "DOCX · 3 pages" },
      { done: false, label: "Department chart excerpt", meta: "Pending file metadata" },
    ],
  },
  {
    eyebrow: "EB-1A CRITERION 06",
    title: "Scholarly Authorship",
    folio: "02 / 10",
    status: "Ready for review",
    statusTone: "ok",
    summary: "Peer-reviewed technical publications",
    lines: [
      { done: true, label: "Proceedings full-text record", meta: "PDF · IEEE Trans." },
      { done: true, label: "Indexing citation export", meta: "CSV · 184 citations" },
      { done: true, label: "Editorial acceptance notice", meta: "PDF · 2024-08-22" },
    ],
  },
  {
    eyebrow: "EB-1A CRITERION 04",
    title: "Judging Peer Work",
    folio: "01 / 10",
    status: "Needs 1 item",
    statusTone: "warn",
    summary: "Formal review invitations and logs",
    lines: [
      { done: true, label: "Program committee invitation", meta: "PDF · 2025-11-14" },
      { done: true, label: "Peer review completion log", meta: "CSV · 14 reviews" },
      { done: false, label: "Committee chair confirmation", meta: "Add metadata date" },
    ],
  },
];

// Keep GLSL strictly clear of GLSL ES reserved words (smooth, flat, sample, filter, etc.).
const VERT_SHADOW = `#version 300 es
layout(location = 0) in vec2 a_uv;

uniform mat4 u_mvp;
uniform float u_time;
uniform float u_sheetPhase;
uniform float u_baseZ;
uniform float u_rotZ;
uniform vec2 u_offsetXY;
uniform float u_amp;
uniform vec2 u_cursor;
uniform float u_turnMix;

out vec2 v_uv;
out float v_lift;

float evalLift(vec2 uv) {
  float rDist = max(0.0, (uv.x - 0.14) / 0.86);
  float br = pow(rDist, 1.7) * pow(max(0.0, 0.94 - uv.y) / 0.94, 1.45);
  float tr = pow(max(0.0, (uv.x - 0.22) / 0.78), 1.85) * pow(max(0.0, (uv.y - 0.14) / 0.86), 1.55);
  float waveA = 0.55 + 0.45 * sin(u_time * 0.92 + u_sheetPhase - uv.y * 1.15);
  float waveB = 0.5 + 0.5 * cos(u_time * 0.68 + u_sheetPhase * 1.3 + uv.x * 0.9);
  float hoverBump = max(0.0, u_cursor.x * 0.35 + (0.25 - u_cursor.y) * 0.28) * 0.045;
  float turnLift = sin(u_turnMix * 3.14159265) * 0.14 * rDist;
  return (0.046 + u_amp * waveA + hoverBump) * br + (0.024 + u_amp * 0.52 * waveB) * tr + turnLift;
}

void main() {
  v_uv = a_uv;
  float lift = evalLift(a_uv);
  v_lift = lift;
  float pad = 0.055 + lift * 0.34;
  float w = 0.92 + pad;
  float h = 1.19 + pad;
  float lx = (a_uv.x - 0.5) * w;
  float ly = (a_uv.y - 0.5) * h;

  float c = cos(u_rotZ);
  float s = sin(u_rotZ);
  vec2 rotPos = vec2(lx * c - ly * s, lx * s + ly * c);
  vec2 dropVec = vec2(0.032 + lift * 0.36, -0.038 - lift * 0.38);
  vec3 worldPos = vec3(rotPos + u_offsetXY + dropVec, u_baseZ - 0.008);
  gl_Position = u_mvp * vec4(worldPos, 1.0);
}
`;

const FRAG_SHADOW = `#version 300 es
precision highp float;

in vec2 v_uv;
in float v_lift;
out vec4 fragColor;

float edgeMask(float coord, float feather) {
  return smoothstep(0.0, feather, coord) * smoothstep(1.0, 1.0 - feather, coord);
}

void main() {
  float feather = clamp(0.07 + v_lift * 0.58, 0.07, 0.24);
  float mx = edgeMask(v_uv.x, feather);
  float my = edgeMask(v_uv.y, feather);
  float strength = mx * my * clamp(0.24 - v_lift * 0.55, 0.06, 0.24);
  vec3 umbra = vec3(0.11, 0.15, 0.18);
  fragColor = vec4(umbra * strength, strength);
}
`;

const VERT_SHEET = `#version 300 es
layout(location = 0) in vec2 a_uv;

uniform mat4 u_mvp;
uniform float u_time;
uniform float u_sheetPhase;
uniform float u_baseZ;
uniform float u_rotZ;
uniform vec2 u_offsetXY;
uniform float u_amp;
uniform vec2 u_cursor;
uniform float u_turnMix;

out vec2 v_uv;
out vec3 v_worldPos;
out vec3 v_worldNormal;
out float v_curlAmt;

vec3 sheetSurface(vec2 uv) {
  float w = 0.92;
  float h = 1.19;
  float rDist = max(0.0, (uv.x - 0.14) / 0.86);
  float br = pow(rDist, 1.7) * pow(max(0.0, 0.94 - uv.y) / 0.94, 1.45);
  float tr = pow(max(0.0, (uv.x - 0.22) / 0.78), 1.85) * pow(max(0.0, (uv.y - 0.14) / 0.86), 1.55);

  float waveA = 0.55 + 0.45 * sin(u_time * 0.92 + u_sheetPhase - uv.y * 1.15);
  float waveB = 0.5 + 0.5 * cos(u_time * 0.68 + u_sheetPhase * 1.3 + uv.x * 0.9);
  float hoverBump = max(0.0, u_cursor.x * 0.35 + (0.25 - u_cursor.y) * 0.28) * 0.045;

  float turnArc = sin(u_turnMix * 3.14159265);
  float liftZ = (0.046 + u_amp * waveA + hoverBump) * br
              + (0.024 + u_amp * 0.52 * waveB) * tr
              + turnArc * 0.14 * rDist;

  float pullInX = liftZ * 0.15;
  float pullInY = liftZ * 0.07;

  float lx = (uv.x - 0.5) * w - pullInX + sin(u_turnMix * 3.14159265) * 0.09;
  float ly = (uv.y - 0.5) * h + pullInY + sin(u_turnMix * 3.14159265) * 0.03;

  float c = cos(u_rotZ + turnArc * 0.06);
  float s = sin(u_rotZ + turnArc * 0.06);
  vec2 rotPos = vec2(lx * c - ly * s, lx * s + ly * c);
  return vec3(rotPos + u_offsetXY, u_baseZ + liftZ);
}

void main() {
  v_uv = a_uv;
  float stepEps = 0.008;
  float epsU = a_uv.x > 0.99 ? -stepEps : stepEps;
  float epsV = a_uv.y > 0.99 ? -stepEps : stepEps;
  vec3 p0 = sheetSurface(a_uv);
  vec3 pu = sheetSurface(vec2(a_uv.x + epsU, a_uv.y));
  vec3 pv = sheetSurface(vec2(a_uv.x, a_uv.y + epsV));
  vec3 du = (pu - p0) / epsU;
  vec3 dv = (pv - p0) / epsV;

  v_worldPos = p0;
  v_worldNormal = normalize(cross(du, dv));
  v_curlAmt = max(0.0, p0.z - u_baseZ);
  gl_Position = u_mvp * vec4(p0, 1.0);
}
`;

const FRAG_SHEET = `#version 300 es
precision highp float;

uniform sampler2D u_tex;
uniform vec3 u_camPos;
uniform vec2 u_cursor;
uniform float u_depthShade;

in vec2 v_uv;
in vec3 v_worldPos;
in vec3 v_worldNormal;
in float v_curlAmt;

out vec4 fragColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float fiberTooth(vec2 uv) {
  vec2 q = uv * vec2(190.0, 240.0);
  vec2 i = floor(q);
  vec2 f = fract(q);
  vec2 b = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float c = hash21(i + vec2(1.0, 0.0));
  float d = hash21(i + vec2(0.0, 1.0));
  float e = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, c, b.x), mix(d, e, b.x), b.y);
}

void main() {
  vec4 pageInk = texture(u_tex, v_uv);

  float fine = fiberTooth(v_uv);
  float coarse = fiberTooth(v_uv * 0.31 + vec2(4.2, 1.7));
  float tooth = fine * 0.65 + coarse * 0.35;

  float nxOff = (fiberTooth(v_uv + vec2(0.002, 0.0)) - fine) * 0.085;
  float nyOff = (fiberTooth(v_uv + vec2(0.0, 0.002)) - fine) * 0.085;
  vec3 nVec = normalize(v_worldNormal + vec3(nxOff, nyOff, 0.0));
  if (!gl_FrontFacing) nVec = -nVec;

  vec3 keyLight = normalize(vec3(-0.52 + u_cursor.x * 0.16, 0.56 + u_cursor.y * 0.12, 0.86));
  vec3 viewDir = normalize(u_camPos - v_worldPos);
  vec3 midVec = normalize(keyLight + viewDir);

  float diffWrap = max(0.0, (dot(nVec, keyLight) + 0.32) / 1.32);
  float bounceLight = max(0.0, dot(nVec, normalize(vec3(0.35, -0.45, 0.65)))) * 0.24;
  float crestGlow = pow(max(0.0, dot(nVec, midVec)), 12.0) * (0.045 + v_curlAmt * 0.35);

  vec3 warmPaper = vec3(0.992, 0.988, 0.976);
  vec3 litInk = pageInk.rgb * warmPaper;
  litInk *= (0.982 + tooth * 0.026);
  litInk *= (0.76 + 0.28 * diffWrap + bounceLight) * u_depthShade;
  litInk += vec3(1.0, 0.985, 0.955) * crestGlow;

  // Crisp 120gsm archival deckle rim highlight & beveled edge ply.
  float edgeDist = min(min(v_uv.x, 1.0 - v_uv.x), min(v_uv.y, 1.0 - v_uv.y));
  float rimBright = (1.0 - smoothstep(0.0, 0.0045, edgeDist)) * (0.055 * (1.0 - v_uv.x) + 0.035 * v_uv.y);
  float plyShadow = (1.0 - smoothstep(0.0, 0.0055, min(1.0 - v_uv.x, v_uv.y))) * 0.085;
  litInk = litInk + vec3(rimBright) - vec3(plyShadow * 0.9, plyShadow * 0.95, plyShadow);

  // Subtle corner crease vignette where tucked underneath upper sheet.
  float occlude = 1.0 - smoothstep(0.0, 0.26, v_curlAmt) * 0.015;
  litInk *= occlude;

  fragColor = vec4(clamp(litInk, 0.0, 1.0), 1.0);
}
`;

function buildMatrixPerspective(fovDeg: number, aspect: number, nearZ: number, farZ: number): Float32Array {
  const f = 1.0 / Math.tan((fovDeg * Math.PI) / 360);
  const nf = 1 / (nearZ - farZ);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (farZ + nearZ) * nf, -1,
    0, 0, 2 * farZ * nearZ * nf, 0,
  ]);
}

function buildMatrixLookAt(eye: [number, number, number], target: [number, number, number], up: [number, number, number]): Float32Array {
  let zx = eye[0] - target[0];
  let zy = eye[1] - target[1];
  let zz = eye[2] - target[2];
  const zLen = Math.hypot(zx, zy, zz) || 1;
  zx /= zLen; zy /= zLen; zz /= zLen;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  const xLen = Math.hypot(xx, xy, xz) || 1;
  xx /= xLen; xy /= xLen; xz /= xLen;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  return new Float32Array([
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1,
  ]);
}

function mulMat4(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col += 1) {
    const b0 = b[col * 4];
    const b1 = b[col * 4 + 1];
    const b2 = b[col * 4 + 2];
    const b3 = b[col * 4 + 3];
    out[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

function buildGridGeometry(cols: number, rows: number): { verts: Float32Array; indices: Uint16Array } {
  const verts = new Float32Array((cols + 1) * (rows + 1) * 2);
  let ptr = 0;
  for (let r = 0; r <= rows; r += 1) {
    const v = r / rows;
    for (let c = 0; c <= cols; c += 1) {
      verts[ptr++] = c / cols;
      verts[ptr++] = v;
    }
  }
  const indices = new Uint16Array(cols * rows * 6);
  let iPtr = 0;
  const stride = cols + 1;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const i0 = r * stride + c;
      const i1 = i0 + 1;
      const i2 = (r + 1) * stride + c;
      const i3 = i2 + 1;
      indices[iPtr++] = i0;
      indices[iPtr++] = i1;
      indices[iPtr++] = i2;
      indices[iPtr++] = i1;
      indices[iPtr++] = i3;
      indices[iPtr++] = i2;
    }
  }
  return { verts, indices };
}

function drawArchivalSheetCanvas(sheet: DossierSheet): HTMLCanvasElement {
  const w = 1024;
  const h = 1320;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d");
  if (!ctx) return cv;

  // Base unbleached archival rag paper warmth.
  const baseGrad = ctx.createLinearGradient(0, 0, w, h);
  baseGrad.addColorStop(0, "#fcfbf7");
  baseGrad.addColorStop(0.55, "#faf8f2");
  baseGrad.addColorStop(1, "#f4efe4");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle laid paper horizontal watermarking and micro speckles.
  ctx.strokeStyle = "rgba(122, 92, 58, 0.04)";
  ctx.lineWidth = 1;
  for (let y = 26; y < h; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  for (let i = 0; i < 4200; i += 1) {
    const px = ((i * 7919) % w);
    const py = ((i * 6271) % h);
    ctx.fillStyle = i % 3 === 0 ? "rgba(93, 107, 114, 0.045)" : "rgba(122, 92, 58, 0.035)";
    ctx.fillRect(px, py, 1.5, 1.5);
  }

  // Outer hair border inside paper trim.
  ctx.strokeStyle = "rgba(31, 48, 56, 0.08)";
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, w - 84, h - 84);

  // Top letterhead bar.
  ctx.fillStyle = "#0d7480";
  ctx.font = '500 22px "DM Mono", monospace';
  ctx.fillText(sheet.eyebrow, 86, 128);

  ctx.fillStyle = "#5d6b72";
  ctx.textAlign = "right";
  ctx.fillText(sheet.folio, w - 86, 128);
  ctx.textAlign = "left";

  // Crisp editorial title.
  ctx.fillStyle = "#1f3038";
  ctx.font = '600 50px "Albert Sans", system-ui, sans-serif';
  ctx.fillText(sheet.title, 86, 206);

  ctx.fillStyle = "#5d6b72";
  ctx.font = '400 26px "Albert Sans", system-ui, sans-serif';
  ctx.fillText(sheet.summary, 86, 254);

  // Status badge pill.
  const isOk = sheet.statusTone === "ok";
  const pillW = 248;
  const pillH = 44;
  ctx.fillStyle = isOk ? "rgba(13, 116, 128, 0.12)" : "rgba(122, 92, 58, 0.13)";
  ctx.beginPath();
  ctx.roundRect(86, 290, pillW, pillH, 22);
  ctx.fill();
  ctx.fillStyle = isOk ? "#0d7480" : "#7a5c3a";
  ctx.font = '600 20px "Albert Sans", system-ui, sans-serif';
  ctx.fillText(sheet.status, 112, 319);

  // Section divider.
  ctx.strokeStyle = "rgba(31, 48, 56, 0.13)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(86, 378);
  ctx.lineTo(w - 86, 378);
  ctx.stroke();

  // Checklist proof records.
  let rowY = 448;
  for (const row of sheet.lines) {
    ctx.fillStyle = row.done ? "rgba(255, 255, 255, 0.72)" : "rgba(236, 240, 242, 0.56)";
    ctx.strokeStyle = row.done ? "rgba(13, 116, 128, 0.24)" : "rgba(31, 48, 56, 0.14)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(86, rowY, w - 172, 168, 16);
    ctx.fill();
    ctx.stroke();

    // Checkbox box.
    const boxX = 124;
    const boxY = rowY + 46;
    ctx.fillStyle = row.done ? "#0d7480" : "#ffffff";
    ctx.strokeStyle = row.done ? "#0d7480" : "rgba(31, 48, 56, 0.34)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, 44, 44, 11);
    ctx.fill();
    ctx.stroke();

    if (row.done) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(boxX + 11, boxY + 23);
      ctx.lineTo(boxX + 19, boxY + 31);
      ctx.lineTo(boxX + 33, boxY + 14);
      ctx.stroke();
    }

    ctx.fillStyle = "#1f3038";
    ctx.font = '600 28px "Albert Sans", system-ui, sans-serif';
    ctx.fillText(row.label, 194, rowY + 70);

    ctx.fillStyle = "#5d6b72";
    ctx.font = '500 21px "DM Mono", monospace';
    ctx.fillText(row.meta, 194, rowY + 114);

    rowY += 206;
  }

  // Ruled ledger note block at bottom of page (pure evidentiary fields, no prose claims).
  const ledgerY = 1094;
  ctx.strokeStyle = "rgba(31, 48, 56, 0.14)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(86, ledgerY);
  ctx.lineTo(w - 86, ledgerY);
  ctx.stroke();

  ctx.fillStyle = "#5d6b72";
  ctx.font = '500 19px "DM Mono", monospace';
  ctx.fillText("FILE METADATA ONLY · RETAINS NAME, TYPE & DATE", 86, ledgerY + 44);
  ctx.fillText("EXPERT REVIEW REQUIRED · NOT LEGAL ADVICE", 86, ledgerY + 80);

  return cv;
}

function draw2dFallbackPaper(canvas: HTMLCanvasElement, w: number, h: number, activeIndex: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const pw = Math.max(1, Math.round(w * dpr));
  const ph = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const scale = Math.min(w / 540, h / 640);
  const cx = w * 0.5;
  const cy = h * 0.51;
  const slots = [
    { rot: 0.115, ox: 46, oy: -24, curl: 22, shade: 0.94 },
    { rot: -0.092, ox: -38, oy: 18, curl: 16, shade: 0.97 },
    { rot: -0.018, ox: -6, oy: 4, curl: 26, shade: 1.0 },
  ];

  slots.forEach((slot, i) => {
    const sheet = DOSSIER_SHEETS[(i + activeIndex) % DOSSIER_SHEETS.length];
    const sheetTex = drawArchivalSheetCanvas(sheet);
    const cardW = 330 * scale;
    const cardH = 426 * scale;

    ctx.save();
    ctx.translate(cx + slot.ox * scale, cy + slot.oy * scale);
    ctx.rotate(slot.rot);

    // Multi-layered soft paper shadow.
    ctx.shadowColor = "rgba(31, 48, 56, 0.22)";
    ctx.shadowBlur = 24 * scale;
    ctx.shadowOffsetX = 12 * scale;
    ctx.shadowOffsetY = 18 * scale;

    // Slight lifted right-bottom corner silhouette path.
    const hw = cardW / 2;
    const hh = cardH / 2;
    const lift = slot.curl * scale;
    ctx.beginPath();
    ctx.moveTo(-hw, -hh);
    ctx.lineTo(hw - lift * 0.12, -hh - lift * 0.18);
    ctx.quadraticCurveTo(hw + lift * 0.18, 0, hw - lift * 0.4, hh - lift * 0.55);
    ctx.quadraticCurveTo(0, hh + lift * 0.12, -hw, hh);
    ctx.closePath();
    ctx.fillStyle = "#faf8f2";
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.clip();
    ctx.drawImage(sheetTex, -hw, -hh, cardW, cardH);

    // Corner shading gradient to evoke bent cotton paper.
    const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    grad.addColorStop(0, `rgba(255,255,255,${0.04 * slot.shade})`);
    grad.addColorStop(0.76, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(31,48,56,0.08)");
    ctx.fillStyle = grad;
    ctx.fillRect(-hw, -hh, cardW, cardH);
    ctx.restore();
  });
}

export function PaperDossierStage() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [fallback2d, setFallback2d] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const pausedRef = useRef(false);
  const activeRef = useRef(0);
  const turnStartRef = useRef(-10);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    activeRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let canvas: HTMLCanvasElement | null = document.createElement("canvas");
    canvas.className = "paper-canvas";
    canvas.setAttribute("aria-hidden", "true");
    host.appendChild(canvas);

    let destroyed = false;
    let raf = 0;
    let inView = true;
    let gl: WebGL2RenderingContext | null = null;
    let glFallbackActive = false;

    const ctxAttrs: WebGLContextAttributes = {
      alpha: true,
      antialias: true,
      depth: true,
      premultipliedAlpha: true,
      powerPreference: "default",
    };

    try {
      gl = canvas.getContext("webgl2", ctxAttrs);
    } catch {
      gl = null;
    }

    const switchTo2DFallback = () => {
      if (destroyed || glFallbackActive) return;
      glFallbackActive = true;
      setFallback2d(true);
      try {
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
      } catch {
        // ignore cleanup
      }
      if (canvas && canvas.parentElement) canvas.remove();
      const cv2 = document.createElement("canvas");
      cv2.className = "paper-canvas paper-canvas--fallback";
      cv2.setAttribute("aria-hidden", "true");
      host.appendChild(cv2);
      canvas = cv2;
      draw2dFallbackPaper(cv2, host.clientWidth || 560, host.clientHeight || 640, activeRef.current);
    };

    if (!gl) {
      switchTo2DFallback();
      const ro2d = new ResizeObserver(() => {
        if (canvas && !destroyed) {
          draw2dFallbackPaper(canvas, host.clientWidth || 560, host.clientHeight || 640, activeRef.current);
        }
      });
      ro2d.observe(host);
      return () => {
        destroyed = true;
        ro2d.disconnect();
        if (canvas && canvas.parentElement) canvas.remove();
      };
    }

    const compile = (type: number, source: string): WebGLShader => {
      if (!gl) throw new Error("No GL context");
      const sh = gl.createShader(type);
      if (!sh) throw new Error("Shader allocation failed");
      gl.shaderSource(sh, source);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const msg = gl.getShaderInfoLog(sh) || "Shader compile error";
        gl.deleteShader(sh);
        throw new Error(msg);
      }
      return sh;
    };

    const link = (vsSrc: string, fsSrc: string): WebGLProgram => {
      if (!gl) throw new Error("No GL context");
      const vs = compile(gl.VERTEX_SHADER, vsSrc);
      const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
      const prog = gl.createProgram();
      if (!prog) throw new Error("Program allocation failed");
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        const msg = gl.getProgramInfoLog(prog) || "Program link error";
        gl.deleteProgram(prog);
        throw new Error(msg);
      }
      return prog;
    };

    let shadowProg: WebGLProgram;
    let sheetProg: WebGLProgram;
    try {
      shadowProg = link(VERT_SHADOW, FRAG_SHADOW);
      sheetProg = link(VERT_SHEET, FRAG_SHEET);
    } catch {
      switchTo2DFallback();
      const ro2d = new ResizeObserver(() => {
        if (canvas && !destroyed) {
          draw2dFallbackPaper(canvas, host.clientWidth || 560, host.clientHeight || 640, activeRef.current);
        }
      });
      ro2d.observe(host);
      return () => {
        destroyed = true;
        ro2d.disconnect();
        if (canvas && canvas.parentElement) canvas.remove();
      };
    }

    const grid = buildGridGeometry(34, 44);
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    const ebo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, grid.verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, grid.indices, gl.STATIC_DRAW);

    const uploadTextures = () => {
      if (destroyed || !gl || gl.isContextLost()) return;
      DOSSIER_SHEETS.forEach((sheet, idx) => {
        const src = drawArchivalSheetCanvas(sheet);
        gl!.bindTexture(gl!.TEXTURE_2D, textures[idx]);
        gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, 1);
        gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, src);
        gl!.generateMipmap(gl!.TEXTURE_2D);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
      });
    };

    const textures: WebGLTexture[] = DOSSIER_SHEETS.map(() => gl!.createTexture()!);
    uploadTextures();
    document.fonts?.ready.then(() => {
      uploadTextures();
      renderFrame(performance.now());
    }).catch(() => {});

    const getLocs = (prog: WebGLProgram, names: string[]) =>
      Object.fromEntries(names.map((n) => [n, gl!.getUniformLocation(prog, n)]));

    const shLocs = getLocs(shadowProg, [
      "u_mvp", "u_time", "u_sheetPhase", "u_baseZ", "u_rotZ", "u_offsetXY", "u_amp", "u_cursor", "u_turnMix",
    ]);
    const pgLocs = getLocs(sheetProg, [
      "u_mvp", "u_time", "u_sheetPhase", "u_baseZ", "u_rotZ", "u_offsetXY", "u_amp", "u_cursor", "u_turnMix", "u_tex", "u_camPos", "u_depthShade",
    ]);

    let cursorX = 0.2;
    let cursorY = 0.2;
    let targetX = 0.2;
    let targetY = 0.2;
    let simTime = 1.65;
    let lastTs = 0;

    const resizeCanvas = () => {
      if (!canvas || !gl) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(1, Math.round((host.clientWidth || 560) * dpr));
      const ch = Math.max(1, Math.round((host.clientHeight || 640) * dpr));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      gl.viewport(0, 0, cw, ch);
    };
    resizeCanvas();

    const slotSpecs = [
      { rotZ: 0.115, offX: 0.088, offY: -0.048, baseZ: 0.012, amp: 0.032, phase: 0.2, shade: 0.94 },
      { rotZ: -0.092, offX: -0.074, offY: 0.034, baseZ: 0.042, amp: 0.042, phase: 1.75, shade: 0.975 },
      { rotZ: -0.016, offX: -0.008, offY: 0.008, baseZ: 0.076, amp: 0.058, phase: 3.1, shade: 1.0 },
    ];

    const renderFrame = (nowMs: number) => {
      if (destroyed || !gl || !canvas || gl.isContextLost()) return;
      const dt = lastTs ? Math.min((nowMs - lastTs) / 1000, 0.08) : 0;
      lastTs = nowMs;

      if (!pausedRef.current && !reducedMotion) {
        simTime += dt;
      }

      const ease = 1 - Math.exp(-dt * 6.5);
      cursorX += (targetX - cursorX) * ease;
      cursorY += (targetY - cursorY) * ease;

      const elapsedTurn = simTime - turnStartRef.current;
      const turnMix = elapsedTurn >= 0 && elapsedTurn < 0.72 ? elapsedTurn / 0.72 : 0;

      const aspect = Math.max(0.45, canvas.width / Math.max(1, canvas.height));
      const zoomDist = aspect < 0.92 ? 3.22 / aspect : 3.24;
      const camPos: [number, number, number] = [cursorX * 0.08, -0.36 + cursorY * 0.05, zoomDist];
      const proj = buildMatrixPerspective(30, aspect, 0.2, 20.0);
      const view = buildMatrixLookAt(camPos, [0.0, 0.0, 0.04], [0, 1, 0]);
      const mvp = mulMat4(proj, view);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(vao);

      for (let slotIdx = 0; slotIdx < slotSpecs.length; slotIdx += 1) {
        const spec = slotSpecs[slotIdx];
        const texIdx = (slotIdx + activeRef.current) % textures.length;
        const isTop = slotIdx === 2;
        const sheetTurn = isTop ? turnMix : 0;

        // Draw expanding cast paper shadow onto surface/lower sheet.
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.useProgram(shadowProg);
        gl.uniformMatrix4fv(shLocs.u_mvp, false, mvp);
        gl.uniform1f(shLocs.u_time, simTime);
        gl.uniform1f(shLocs.u_sheetPhase, spec.phase);
        gl.uniform1f(shLocs.u_baseZ, spec.baseZ);
        gl.uniform1f(shLocs.u_rotZ, spec.rotZ);
        gl.uniform2f(shLocs.u_offsetXY, spec.offX, spec.offY);
        gl.uniform1f(shLocs.u_amp, spec.amp);
        gl.uniform2f(shLocs.u_cursor, cursorX, cursorY);
        gl.uniform1f(shLocs.u_turnMix, sheetTurn);
        gl.drawElements(gl.TRIANGLES, grid.indices.length, gl.UNSIGNED_SHORT, 0);

        // Draw curved 3D cotton paper mesh.
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.useProgram(sheetProg);
        gl.uniformMatrix4fv(pgLocs.u_mvp, false, mvp);
        gl.uniform1f(pgLocs.u_time, simTime);
        gl.uniform1f(pgLocs.u_sheetPhase, spec.phase);
        gl.uniform1f(pgLocs.u_baseZ, spec.baseZ);
        gl.uniform1f(pgLocs.u_rotZ, spec.rotZ);
        gl.uniform2f(pgLocs.u_offsetXY, spec.offX, spec.offY);
        gl.uniform1f(pgLocs.u_amp, spec.amp);
        gl.uniform2f(pgLocs.u_cursor, cursorX, cursorY);
        gl.uniform1f(pgLocs.u_turnMix, sheetTurn);
        gl.uniform3f(pgLocs.u_camPos, camPos[0], camPos[1], camPos[2]);
        gl.uniform1f(pgLocs.u_depthShade, spec.shade);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, textures[texIdx]);
        gl.uniform1i(pgLocs.u_tex, 0);
        gl.drawElements(gl.TRIANGLES, grid.indices.length, gl.UNSIGNED_SHORT, 0);
      }
    };

    const tick = (ts: number) => {
      raf = 0;
      if (destroyed) return;
      renderFrame(ts);
      if (!pausedRef.current && !reducedMotion && inView && !document.hidden) {
        raf = requestAnimationFrame(tick);
      }
    };

    const syncLoop = () => {
      if (destroyed) return;
      if (!pausedRef.current && !reducedMotion && inView && !document.hidden) {
        if (!raf) {
          lastTs = 0;
          raf = requestAnimationFrame(tick);
        }
      } else {
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
        renderFrame(performance.now());
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      if (!r.width || !r.height) return;
      targetX = ((e.clientX - r.left) / r.width) * 2 - 1;
      targetY = 1 - ((e.clientY - r.top) / r.height) * 2;
      if (pausedRef.current || reducedMotion) renderFrame(performance.now());
    };
    const onPointerLeave = () => {
      targetX = 0.2;
      targetY = 0.2;
      if (pausedRef.current || reducedMotion) renderFrame(performance.now());
    };
    const onClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement)?.closest(".loop-pause")) return;
      turnStartRef.current = simTime;
      setActiveIndex((prev) => (prev + 1) % DOSSIER_SHEETS.length);
      if (pausedRef.current || reducedMotion) renderFrame(performance.now());
    };
    const onVisibility = () => syncLoop();

    host.addEventListener("pointermove", onPointerMove, { passive: true });
    host.addEventListener("pointerleave", onPointerLeave, { passive: true });
    host.addEventListener("click", onClick);
    document.addEventListener("visibilitychange", onVisibility);

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries.some((entry) => entry.isIntersecting);
        syncLoop();
      },
      { rootMargin: "12% 0px" }
    );
    io.observe(host);

    const ro = new ResizeObserver(() => {
      resizeCanvas();
      renderFrame(performance.now());
    });
    ro.observe(host);

    renderFrame(performance.now());
    syncLoop();

    return () => {
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      host.removeEventListener("pointermove", onPointerMove);
      host.removeEventListener("pointerleave", onPointerLeave);
      host.removeEventListener("click", onClick);
      document.removeEventListener("visibilitychange", onVisibility);
      try {
        textures.forEach((t) => gl?.deleteTexture(t));
        gl?.deleteBuffer(vbo);
        gl?.deleteBuffer(ebo);
        gl?.deleteVertexArray(vao);
        gl?.deleteProgram(shadowProg);
        gl?.deleteProgram(sheetProg);
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
      } catch {
        // ignore cleanup
      }
      if (canvas && canvas.parentElement) canvas.remove();
    };
  }, []);

  // Keep 2D fallback updated when user clicks to turn sheet.
  useEffect(() => {
    if (!fallback2d || !hostRef.current) return;
    const cv2 = hostRef.current.querySelector<HTMLCanvasElement>(".paper-canvas--fallback");
    if (cv2) {
      draw2dFallbackPaper(cv2, hostRef.current.clientWidth || 560, hostRef.current.clientHeight || 640, activeIndex);
    }
  }, [activeIndex, fallback2d]);

  return (
    <div
      ref={hostRef}
      className="paper-stage"
      data-scene="dossier-paper"
      aria-label="Interactive animated stack of three EB-1A criterion paper sheets"
    >
      <noscript>
        <div className="paper-fallback-card">
          <strong>EB-1A Criterion 04 · Judging Peer Work</strong>
          <p>Program committee invitation · Peer review completion log</p>
        </div>
      </noscript>
      <button
        type="button"
        className="loop-pause"
        aria-pressed={paused}
        aria-label={paused ? "Play animation" : "Pause animation"}
        title={paused ? "Play animation" : "Pause animation"}
        onClick={(e) => {
          e.stopPropagation();
          setPaused((prev) => !prev);
        }}
      >
        {paused ? (
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M5.25 3.7v8.6c0 .62.68 1 1.2.66l6.5-4.3c.47-.31.47-1 0-1.32l-6.5-4.3c-.52-.34-1.2.04-1.2.66Z" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <rect x="4.25" y="3.25" width="2.75" height="9.5" rx="0.9" />
            <rect x="9" y="3.25" width="2.75" height="9.5" rx="0.9" />
          </svg>
        )}
      </button>
    </div>
  );
}

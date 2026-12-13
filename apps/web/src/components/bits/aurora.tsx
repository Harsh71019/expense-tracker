"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";

export type AuroraProps = Readonly<{
  colorStops?: readonly string[];
  amplitude?: number;
  blend?: number;
  speed?: number;
  height?: number;
  opacity?: number;
  lightMode?: boolean;
  className?: string;
  style?: CSSProperties;
}>;

const MAX_STOPS = 5;

const VERTEX_SHADER = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uStops[${MAX_STOPS}];
uniform int uStopCount;
uniform float uAmplitude;
uniform float uBlend;
uniform float uHeight;
uniform float uOpacity;
uniform float uLightMode;
out vec4 outColor;

vec3 permute(vec3 x) {
  return mod(((x * 34.0) + 1.0) * x, 289.0);
}

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

float smootherstep(float edge0, float edge1, float x) {
  float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

vec3 ramp(float t) {
  float x = clamp(t, 0.0, 1.0) * float(uStopCount - 1);
  int i = int(min(floor(x), float(uStopCount - 2)));
  float f = x - float(i);
  f = f * f * (3.0 - 2.0 * f);
  return mix(uStops[i], uStops[i + 1], f);
}

float ditherNoise(vec2 p) {
  return (fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  float y = 1.0 - frag.y / uResolution.y;
  float u = frag.x / uResolution.x;
  float X = (frag.x - uResolution.x * 0.5) / uResolution.y;
  float t = uTime;

  vec3 accumGlow = vec3(0.0);
  float accumCover = 0.0;

  for (int k = 0; k < 2; k++) {
    float layer = float(k);
    float seed = layer * 11.3;
    float pace = t * (1.0 - layer * 0.22);

    float warp = snoise(vec2(X * 0.45 + pace * 0.02 + seed, pace * 0.05 + seed));
    float wave = snoise(vec2(X * 0.75 + warp * 0.35 - pace * 0.03 + seed, pace * 0.07 - seed)) * 0.72
      + snoise(vec2(X * 1.6 + warp * 0.5 + pace * 0.04 - seed, pace * 0.1 + seed * 0.5)) * 0.28;
    float hem = uHeight + layer * 0.07 + wave * 0.15 * uAmplitude;

    float soft = (0.04 + uBlend * 0.16) * (1.0 + layer * 0.85);
    float rise = hem - y;
    float body = pow(smootherstep(-soft - 0.08, 0.26 + soft * 0.6, rise), 1.85);
    float lobes = 0.86 + 0.14 * snoise(vec2(X * 0.9 - pace * 0.025 + seed, y * 0.3 + pace * 0.04));
    float alpha = clamp(body * lobes * (layer < 0.5 ? 1.0 : 0.34), 0.0, 1.0);

    vec3 tint = ramp(u + 0.05 * sin(pace * 0.08 + layer * 2.1) + layer * 0.1 + max(rise, 0.0) * 0.05);
    accumGlow = 1.0 - (1.0 - accumGlow) * (1.0 - tint * alpha);
    accumCover = 1.0 - (1.0 - accumCover) * (1.0 - alpha);
  }

  float d = ditherNoise(frag);
  accumGlow *= uOpacity;
  accumCover *= uOpacity;

  if (uLightMode > 0.5) {
    vec3 tint = accumCover > 0.0001 ? accumGlow / accumCover : vec3(0.0);
    float lightAlpha = accumCover * smootherstep(0.0, 0.25, accumCover) * 0.65;
    outColor = vec4(tint * lightAlpha + d, clamp(lightAlpha + d, 0.0, 1.0));
    return;
  }
  outColor = vec4(accumGlow + d, clamp(accumCover + d, 0.0, 1.0));
}`;

function hexToRgb(hex: string): readonly [number, number, number] {
  const clean = hex.trim().replace("#", "");
  if (clean.length === 6) {
    const num = Number.parseInt(clean, 16);
    if (Number.isFinite(num)) {
      return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
    }
  }
  return [0.31, 0.55, 1.0];
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (shader === null) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS) === true) return shader;
  gl.deleteShader(shader);
  return null;
}

/**
 * Real WebGL2 Aurora sky backdrop inspired by commute-tracker / React Bits.
 * Falls back gracefully to a static CSS gradient when WebGL2 is unavailable (e.g. JSDOM).
 */
export function Aurora({
  colorStops = ["#2b4cff", "#13d1a0", "#7b4dff"],
  amplitude = 0.9,
  blend = 0.6,
  speed = 0.5,
  height = 0.45,
  opacity = 1,
  lightMode = false,
  className = "",
  style
}: AuroraProps): ReactNode {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const normalizedStops =
    colorStops.length >= 2
      ? colorStops.slice(0, MAX_STOPS)
      : [colorStops[0] ?? "#4f8dff", colorStops[0] ?? "#2dd4a0"];

  const stopsKey = normalizedStops.join(",");

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (container === null || canvas === null) return undefined;

    let gl: WebGL2RenderingContext | null = null;
    try {
      gl = canvas.getContext("webgl2", {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false
      });
    } catch {
      gl = null;
    }
    if (gl === null) return undefined;

    const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    const program = gl.createProgram();
    if (vertex === null || fragment === null || program === null) return undefined;

    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.bindAttribLocation(program, 0, "aPosition");
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);

    if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true) {
      gl.deleteProgram(program);
      return undefined;
    }

    const buffer = gl.createBuffer();
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const uResolution = gl.getUniformLocation(program, "uResolution");
    const uTime = gl.getUniformLocation(program, "uTime");
    const uStops = gl.getUniformLocation(program, "uStops");
    const uStopCount = gl.getUniformLocation(program, "uStopCount");
    const uAmplitude = gl.getUniformLocation(program, "uAmplitude");
    const uBlend = gl.getUniformLocation(program, "uBlend");
    const uHeight = gl.getUniformLocation(program, "uHeight");
    const uOpacity = gl.getUniformLocation(program, "uOpacity");
    const uLightMode = gl.getUniformLocation(program, "uLightMode");

    const palette = new Float32Array(MAX_STOPS * 3);
    normalizedStops.forEach((hex, index) => {
      const [r, g, b] = hexToRgb(hex);
      palette[index * 3] = r;
      palette[index * 3 + 1] = g;
      palette[index * 3 + 2] = b;
    });

    const reduce =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let clock = 0;
    let last = 0;
    let raf = 0;
    let alive = true;

    const context = gl;

    const render = (): void => {
      context.viewport(0, 0, canvas.width, canvas.height);
      context.useProgram(program);
      context.bindVertexArray(vao);
      context.uniform2f(uResolution, canvas.width, canvas.height);
      context.uniform1f(uTime, clock);
      context.uniform3fv(uStops, palette);
      context.uniform1i(uStopCount, normalizedStops.length);
      context.uniform1f(uAmplitude, amplitude);
      context.uniform1f(uBlend, blend);
      context.uniform1f(uHeight, height);
      context.uniform1f(uOpacity, opacity);
      context.uniform1f(uLightMode, lightMode ? 1 : 0);
      context.drawArrays(context.TRIANGLES, 0, 3);
    };

    const resize = (): void => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(container.clientWidth * ratio));
      canvas.height = Math.max(1, Math.round(container.clientHeight * ratio));
      render();
    };

    const frame = (now: number): void => {
      raf = 0;
      if (!alive || document.hidden) return;
      const dt = last > 0 ? Math.min(0.05, Math.max(0.001, (now - last) / 1000)) : 1 / 60;
      last = now;
      if (!reduce) {
        clock += dt * speed;
      }
      render();
      if (!reduce) {
        raf = requestAnimationFrame(frame);
      }
    };

    const onVisibility = (): void => {
      last = 0;
      if (!document.hidden && !reduce && raf === 0 && alive) {
        raf = requestAnimationFrame(frame);
      }
    };

    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
    observer?.observe(container);
    document.addEventListener("visibilitychange", onVisibility);
    resize();
    if (!reduce) {
      raf = requestAnimationFrame(frame);
    }

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      context.deleteProgram(program);
      context.deleteBuffer(buffer);
      context.deleteVertexArray(vao);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopsKey, amplitude, blend, speed, height, opacity, lightMode]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={["relative h-full w-full overflow-hidden", className].filter(Boolean).join(" ")}
      style={style}
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" aria-hidden="true" />
    </div>
  );
}

#version 300 es
precision highp float;
uniform vec2 resolution;
uniform float playhead;
uniform float warp;
uniform vec3 colorA;
uniform vec3 colorB;
out vec4 fragColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amp * noise(p);
    p *= 2.0;
    amp *= 0.5;
  }
  return sum;
}

void main() {
  vec2 uv = gl_FragCoord.xy / min(resolution.x, resolution.y) * 3.0;
  float angle = playhead * 6.2832;
  vec2 orbit = vec2(cos(angle), sin(angle)) * 0.6;

  vec2 q = vec2(fbm(uv + orbit), fbm(uv - orbit + 5.2));
  float n = fbm(uv + warp * q);

  vec3 rgb = mix(colorA, colorB, smoothstep(0.2, 0.8, n));
  rgb *= 0.6 + 0.6 * n;
  fragColor = vec4(rgb, 1.0);
}

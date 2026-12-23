// Squeezes a freshly painted, fully solid picture on the graphics chip itself. BC1: an eighth of the memory. Can't? Then BC7 (one kind of block): a quarter. It takes well under a millisecond of our own time.
const VS = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;
const BC7 = `#version 300 es
precision highp float; precision highp int; uniform highp sampler2D T; uniform int level; uniform ivec2 size; uniform int wide; out highp uvec4 o; vec3 c[16];
float fit(vec3 a, vec3 b, out int at[16]) { // nearest of the 16 steps between a and b, for every pixel
  const float W[16] = float[](0., 4., 9., 13., 17., 21., 26., 30., 34., 38., 43., 47., 51., 55., 60., 64.); vec3 d = b - a; float l = max(dot(d, d), 1e-6), bad = 0.;
  for (int i = 0; i < 16; i++) { float t = clamp(dot(c[i] - a, d) / l, 0., 1.); int k = int(t * 15. + .5); vec3 e = c[i] - floor(a + d * W[k] / 64. + .5); at[i] = k; bad += dot(e, e); } return bad; }
vec3 snap(vec3 v) { return clamp(floor((v - 1.) / 2. + .5), 0., 127.) * 2. + 1.; }
void main() {
  int n0 = int(gl_FragCoord.y) * wide + int(gl_FragCoord.x), cols = (size.x + 3) / 4; ivec2 p = ivec2(n0 % cols, n0 / cols) * 4; vec3 mid = vec3(0); for (int i = 0; i < 16; i++) { c[i] = floor(texelFetch(T, min(p + ivec2(i & 3, i >> 2), size - 1), level).rgb * 255. + .5); mid += c[i] / 16.; }
  vec3 x = vec3(0), y = vec3(0); for (int i = 0; i < 16; i++) { vec3 d = c[i] - mid; x += d * d; y += d * d.yzx; } // the direction in which the colours differ most
  mat3 m = mat3(x.x, y.x, y.z, y.x, x.y, y.y, y.z, y.y, x.z); vec3 v = x + 1e-3; for (int i = 0; i < 6; i++) { v = m * v; v /= max(max(abs(v.x), max(abs(v.y), abs(v.z))), 1e-6); } v = length(v) > 1e-3 ? normalize(v) : vec3(.577);
  float lo = 1e9, hi = -1e9; for (int i = 0; i < 16; i++) { float t = dot(c[i] - mid, v); lo = min(lo, t); hi = max(hi, t); }
  vec3 a = snap(mid + v * lo), b = snap(mid + v * hi); int at[16]; float bad = fit(a, b, at);
  for (int n = 0; n < 2; n++) { // the best two ends for these steps, then the best steps again
    float aa = 0., ab = 0., bb = 0.; vec3 xa = vec3(0), xb = vec3(0); for (int i = 0; i < 16; i++) { float t = float(at[i]) / 15., s = 1. - t; aa += s * s; ab += s * t; bb += t * t; xa += c[i] * s; xb += c[i] * t; }
    float det = aa * bb - ab * ab; if (det < 1e-4) break; vec3 a2 = snap((xa * bb - xb * ab) / det), b2 = snap((xb * aa - xa * ab) / det); int at2[16]; float bad2 = fit(a2, b2, at2); if (bad2 >= bad) break; a = a2; b = b2; at = at2; bad = bad2; }
  if (at[0] > 7) { vec3 s = a; a = b; b = s; for (int i = 0; i < 16; i++) at[i] = 15 - at[i]; }
  uvec3 A = uvec3(a) >> 1, B = uvec3(b) >> 1; o = uvec4(64u | A.r << 7 | B.r << 14 | A.g << 21 | B.g << 28, B.g >> 4 | A.b << 3 | B.b << 10 | 127u << 17 | 127u << 24 | 1u << 31, 1u, 0u);
  o.z |= uint(at[0]) << 1; for (int i = 1; i < 8; i++) o.z |= uint(at[i]) << (4 * i); for (int i = 8; i < 16; i++) o.w |= uint(at[i]) << (4 * (i - 8));
}`;
const BC1 = `#version 300 es
precision highp float; precision highp int; uniform highp sampler2D T; uniform int level, wide; uniform ivec2 size; out highp uvec4 o; vec3 c[16]; const vec3 N = vec3(31, 63, 31);
vec3 full(vec3 v) { return floor(v * vec3(8, 4, 8)) + floor(v / vec3(4, 16, 4)); } // 5, 6 and 5 bits, as the chip will read them
float fit(vec3 a, vec3 b, out int at[16]) { // nearest of the 4 steps between a and b, for every pixel
  a = full(a); b = full(b); vec3 d = b - a; float l = max(dot(d, d), 1e-6), bad = 0.;
  for (int i = 0; i < 16; i++) { float k = floor(clamp(dot(c[i] - a, d) / l, 0., 1.) * 3. + .5); vec3 e = c[i] - (a + d * k / 3.); at[i] = int(k); bad += dot(e, e); } return bad; }
void ends(vec3 mid, int at[16], out vec3 a, out vec3 b) { // the best two ends for these steps, trying the roundings near the ideal ones for red, green and blue apart
  float aa = 0., ab = 0., bb = 0.; vec3 xa = vec3(0), xb = vec3(0), best = vec3(1e9); for (int i = 0; i < 16; i++) { float t = float(at[i]) / 3., s = 1. - t; vec3 v = c[i] - mid; aa += s * s; ab += s * t; bb += t * t; xa += v * s; xb += v * t; }
  float det = aa * bb - ab * ab; vec3 u = mid, v = mid; if (det > 1e-3) { u += (xa * bb - xb * ab) / det; v += (xb * aa - xa * ab) / det; } u = floor(clamp(u, 0., 255.) * N / 255.); v = floor(clamp(v, 0., 255.) * N / 255.); a = u; b = v;
  for (int k = 0; k < 16; k++) { vec3 p = clamp(u + float(k & 3) - 1., vec3(0), N), q = clamp(v + float(k >> 2) - 1., vec3(0), N), f = full(p) - mid, g = full(q) - mid, e = aa * f * f + 2. * ab * f * g + bb * g * g - 2. * (f * xa + g * xb); bvec3 y = lessThan(e, best); a = mix(a, p, y); b = mix(b, q, y); best = min(best, e); } }
uvec2 block(int n) {
  ivec2 many = (size + 3) / 4; if (n >= many.x * many.y) return uvec2(0); ivec2 p = ivec2(n % many.x, n / many.x) * 4; vec3 mid = vec3(0); for (int i = 0; i < 16; i++) { c[i] = floor(texelFetch(T, min(p + ivec2(i & 3, i >> 2), size - 1), level).rgb * 255. + .5); mid += c[i] / 16.; }
  vec3 x = vec3(0), y = vec3(0); for (int i = 0; i < 16; i++) { vec3 d = c[i] - mid; x += d * d; y += d * d.yzx; } // the direction in which the colours differ most
  mat3 m = mat3(x.x, y.x, y.z, y.x, x.y, y.y, y.z, y.y, x.z); vec3 v = x + 1e-3; for (int i = 0; i < 6; i++) { v = m * v; v /= max(max(abs(v.x), max(abs(v.y), abs(v.z))), 1e-6); } v = length(v) > 1e-3 ? normalize(v) : vec3(.577);
  float lo = 1e9, hi = -1e9; for (int i = 0; i < 16; i++) { float t = dot(c[i] - mid, v); lo = min(lo, t); hi = max(hi, t); }
  int at[16], at2[16]; vec3 a, b, a2, b2; float bad = 1e9, bad2;
  for (int go = 0; go < 2; go++) { // from the two outermost colours; then, for almost even blocks, from one colour in between
    if (go == 1) { if (hi - lo > 24.) break; for (int i = 0; i < 16; i++) at2[i] = 1; } else for (int i = 0; i < 16; i++) at2[i] = int(clamp((dot(c[i] - mid, v) - lo) / max(hi - lo, 1e-3), 0., 1.) * 3. + .5);
    float was = 1e9; for (int k = 0; k < 4; k++) { ends(mid, at2, a2, b2); bad2 = fit(a2, b2, at2); if (bad2 < bad) { bad = bad2; a = a2; b = b2; at = at2; } if (bad2 >= was) break; was = bad2; } }
  uvec3 A = uvec3(a), B = uvec3(b); uint p0 = A.r << 11 | A.g << 5 | A.b, p1 = B.r << 11 | B.g << 5 | B.b, r = 0u; if (p0 == p1) return uvec2(p0 | p1 << 16, 0u); // the first end must be the bigger number: that means 4 steps
  for (int i = 0; i < 16; i++) { int k = p0 > p1 ? at[i] : 3 - at[i]; r |= (k == 0 ? 0u : k == 3 ? 1u : uint(k + 1)) << (2 * i); } return uvec2(p0 > p1 ? p0 | p1 << 16 : p1 | p0 << 16, r); }
void main() { int n = (int(gl_FragCoord.y) * wide + int(gl_FragCoord.x)) * 2; o = uvec4(block(n), block(n + 1)); }`;
const LEVELS = 4, KINDS = [{ ext: 'WEBGL_compressed_texture_s3tc', src: BC1, format: 0x83F0, bytes: 8 }, { ext: 'EXT_texture_compression_bptc', src: BC7, format: 0x8E8C, bytes: 16 }]; // best first; every point we draw is 16 bytes: two blocks of 8 or one of 16
export class Squash {
  // pen: a Pen. canvas: both sides a multiple of 4, nothing see-through. Gives the same kind of thing as pen.make, or null if this computer can't: then use pen.make.
  make(pen, canvas) {
    const { gl } = pen, w = canvas.width, h = canvas.height, T = gl.TEXTURE_2D; pen.flush(); if (this.pens !== pen.held || this.w !== w || this.h !== h) { if (this.pens === pen.held) this.rest(); this.gl = gl; this.kind = KINDS.find((k) => this.start(gl, w, h, k)); this.pens = pen.held; this.w = w; this.h = h; } if (!this.kind) return null; const { format, bytes } = this.kind; // pen.held is new after the graphics chip was taken away
    const was = [gl.getParameter(gl.CURRENT_PROGRAM), gl.getParameter(gl.FRAMEBUFFER_BINDING), gl.getParameter(gl.VIEWPORT)], t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(T, t); gl.texStorage2D(T, LEVELS, format, w, h); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(T, this.from); gl.texSubImage2D(T, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(T); gl.useProgram(this.P); gl.bindVertexArray(this.none); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, this.f);
    for (let i = 0; i < LEVELS; i++) {
      const a = w >> i, b = h >> i, size = Math.ceil(a / 4) * Math.ceil(b / 4) * bytes, x = this.wide, y = Math.ceil(size / 16 / x); gl.bindTexture(T, this.from); gl.viewport(0, 0, x, y); gl.uniform1i(this.level, i); gl.uniform2i(this.size, a, b); gl.uniform1i(this.row, x); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.b); gl.readPixels(0, 0, x, y, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); // stays on the chip: from the drawing into a buffer, from the buffer into the picture
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, this.b); gl.bindTexture(T, t); gl.compressedTexSubImage2D(T, i, 0, 0, a, b, format, size, 0); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    }
    gl.bindVertexArray(null); gl.enable(gl.BLEND); gl.useProgram(was[0]); gl.bindFramebuffer(gl.FRAMEBUFFER, was[1]); gl.viewport(...was[2]); return { t, w, h, width: w, height: h, pen: true };
  }
  start(gl, w, h, { ext, src: FS, bytes }) {
    if (w % 4 || h % 4 || !gl.getExtension(ext)) return false; const wide = this.wide = Math.ceil(w / 64 * bytes), high = Math.ceil(w * h * bytes / 256 / wide), was = gl.getParameter(gl.FRAMEBUFFER_BINDING), T = gl.TEXTURE_2D, P = this.P = gl.createProgram();
    for (const [k, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(P, s); gl.deleteShader(s); } gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { console.warn('squash', gl.getProgramInfoLog(P)); return false; }
    this.level = gl.getUniformLocation(P, 'level'); this.size = gl.getUniformLocation(P, 'size'); this.row = gl.getUniformLocation(P, 'wide'); this.none = gl.createVertexArray(); this.f = gl.createFramebuffer(); this.b = gl.createBuffer(); gl.activeTexture(gl.TEXTURE0);
    this.from = gl.createTexture(); gl.bindTexture(T, this.from); gl.texStorage2D(T, LEVELS, gl.RGBA8, w, h); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST);
    this.to = gl.createTexture(); gl.bindTexture(T, this.to); gl.texStorage2D(T, 1, gl.RGBA32UI, wide, high); gl.bindFramebuffer(gl.FRAMEBUFFER, this.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T, this.to, 0); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, was);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.b); gl.bufferData(gl.PIXEL_PACK_BUFFER, wide * high * 16, gl.DYNAMIC_COPY); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); if (!ok) this.rest(); return ok;
  }
  rest() { const { gl } = this; if (!this.from) return; gl.deleteTexture(this.from); gl.deleteTexture(this.to); gl.deleteFramebuffer(this.f); gl.deleteBuffer(this.b); gl.deleteVertexArray(this.none); gl.deleteProgram(this.P); this.from = this.pens = null; } // gives the workbench back; the next make sets it up again
}

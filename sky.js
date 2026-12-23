// Weather and light in the air, and the view from very high up. Everything is worked out by the graphics chip, on a small picture of its own.
const FLAT = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0, 1); }`;
const HEAD = `#version 300 es
precision highp float; out vec4 o; uniform vec2 size; uniform float T;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= .5; } return v / .9375; }
`;
const AIR = HEAD + `uniform vec4 V; uniform vec4 L; uniform vec3 S; // V: the land in view, in metres; L: clouds, mist, sun rays, how dark; S: where the storm is, does it blow, how orange
void over(inout vec4 c, vec3 k, float a) { c.rgb = c.rgb * (1. - a) + k * a; c.a = c.a * (1. - a) + a; }
void main() { vec2 u = gl_FragCoord.xy / size, p = vec2(mix(V.x, V.z, u.x), mix(V.w, V.y, u.y)), g = vec2(p.x, p.y / .5736); vec4 c = vec4(0); float lit = 1. - .82 * L.w;
  if (L.x > .01) over(c, vec3(.05, .035, .06), .32 * L.x * smoothstep(.57, .73, fbm(g * .030 - T * vec2(.030, .008))));
  if (L.y > .01) over(c, vec3(.93, .84, .76) * lit, L.y * .62 * smoothstep(.40, .80, fbm(g * .045 - T * vec2(.045, .02)) * .8 + .28 * fbm(g * .012 + 5.)));
  if (S.y > .5) { vec2 q = vec2(p.x * .060 - T * .55, p.y * .13 - T * .05); float n = fbm(q), m = fbm(q * 2.3 + 3. * n), e = p.x + p.y * .35 - S.x + 26. * (fbm(vec2(p.y * .07, T * .16)) - .5) + 12. * (n - .5);
    float into = smoothstep(4., -7., e) * smoothstep(-185., -120., e), wall = exp(-pow((e + 9.) / 12., 2.)), light = clamp((n - fbm(q + vec2(.16, .22))) * 2.4 + .5, 0., 1.);
    float veil = smoothstep(.34, .72, n * .55 + m * .45); vec3 dust = mix(vec3(.66, .33, .13), vec3(1., .70, .38), clamp(light * .55 + .5 * veil, 0., 1.)); over(c, dust * lit, into * clamp(.16 + .46 * veil + .50 * wall, 0., .94)); c.rgb += vec3(.13, .055, .0) * into * lit;
    over(c, vec3(.16, .09, .05), .30 * smoothstep(34., 2., e) * (1. - into)); } // the shadow it throws ahead
  if (L.z > .01) { vec2 w = vec2(u.x * size.x / size.y, 1. - u.y), d = normalize(vec2(.80, .60)); float s = dot(w, vec2(-d.y, d.x)) + (V.x * .0045 - V.y * .006), along = dot(w, d), r = pow(fbm(vec2(s * 5.2, T * .045)), 2.6) * 1.9 + .45 * pow(noise(vec2(s * 21., T * .09)), 3.);
    c.rgb += vec3(1., .69, .36) * r * L.z * .62 * smoothstep(1.9, .05, along); }
  o = c; }`;
const FOG = HEAD + `uniform sampler2D M; uniform vec4 V; uniform vec3 G; uniform float N; // M: what you have seen; G: metres across, screen metres per metre, tilt; N: how dark
float gap(vec2 q) { vec2 d = max(-q, q - 1.); return max(d.x, d.y) > 0. ? 1. : texture(M, q).a; }
void main() { vec2 u = gl_FragCoord.xy / size, p = vec2(mix(V.x, V.z, u.x), mix(V.w, V.y, u.y)), g = vec2(p.x, p.y / G.z), k = g / G.y; vec2 q = vec2(k.y + k.x, k.y - k.x) * .5 / G.x + .5;
  float n = fbm(g * .055 - T * vec2(.030, .012)), m = fbm(g * .16 + 2.2 * n + T * vec2(.020, -.015)); q += (vec2(n, m) - .5) * 5. / G.x;
  float d = gap(q) * .2; for (int i = 0; i < 8; i++) { float a = float(i) * .7854; d += gap(q + vec2(cos(a), sin(a)) * (i % 2 == 0 ? 3.2 : 1.7) / G.x) * .1; }
  float far = smoothstep(.40, .92, d + (m - .5) * .34 * smoothstep(.36, .60, d)), past = smoothstep(.10, .42, d) * (1. - far);
  float up = clamp((n - fbm((g + vec2(3., 4.)) * .055 - T * vec2(.030, .012))) * 2.6 + .5, 0., 1.), body = clamp(.55 * up + .75 * (m - .22), 0., 1.);
  vec3 dust = mix(mix(vec3(.205, .215, .225), vec3(.50, .505, .49), body), mix(vec3(.035, .036, .066), vec3(.105, .108, .175), body), N), old = mix(vec3(.10, .11, .14), vec3(.03, .03, .06), N);
  float a = .985 * far, b = .36 * past; o = vec4(dust * a + old * b * (1. - a), a + b * (1. - a)); }`;
const SPACE = HEAD + `uniform float f, up; // f: how much of it you see; up: seconds since you left the air
void main() { vec2 q = (gl_FragCoord.xy - .5 * size) / size.y; float R = 1.9, k = smoothstep(0., 9., up), limb = mix(-.62, -.17, k); vec2 C = vec2(.06, limb - R), v = q - C; float d = length(v), h = d - R;
  float a = .30 - .012 * min(up, 30.), rise = mix(-.050, .012, smoothstep(4.5, 13., up)); vec2 sun = C + (R + rise) * vec2(sin(a * .62), cos(a * .62)); float near = length(q - sun), side = exp(-abs(atan(v.x, v.y) - a * .62) * 4.2), out_ = smoothstep(4.0, 9.5, up);
  vec3 c = vec3(.004, .006, .014); vec2 g = gl_FragCoord.xy / size.y * 150., id = floor(g), w = fract(g) - .5; float s = hash(id), star = step(.965, s) * smoothstep(.16 + .22 * fract(s * 91.), .0, length(w - .5 * (vec2(hash(id + 3.), hash(id + 7.)) - .5))); c += star * vec3(.85, .92, 1.) * (.55 + .45 * sin(T * (1. + 3. * fract(s * 37.)) + s * 90.)) * (.35 + fract(s * 57.)) * (1. - .75 * out_ * exp(-near * 1.4)); c += vec3(.030, .026, .050) * fbm(vec2(dot(q, vec2(.6, .8)) * 4., dot(q, vec2(-.8, .6)) * 1.3) * 2.) * exp(-pow(dot(q, vec2(.6, .8)) - .32, 2.) * 14.);
  if (h < 0.) { float z = sqrt(max(0., R * R - d * d)); vec3 n = vec3(v, z) / R, l = normalize(vec3(sin(a * .62) * 1., .98, -.20 + .08 * out_)); float day = smoothstep(-.02, .42, dot(n, l)) * out_, cl = smoothstep(.45, .75, fbm(n.xz * 9. / (.5 + n.y) + vec2(T * .004, 2.))), sea = smoothstep(.47, .53, fbm(n.xz * 4.6 / (.6 + n.y) + 11.));
    vec3 land = mix(vec3(.05, .11, .19), vec3(.33, .23, .14), sea); land = mix(land, vec3(.95, .87, .80), cl * .75); c = land * (day * vec3(1.25, .86, .60) + vec3(.030, .040, .075)); c += vec3(1., .46, .16) * exp(h * 46.) * side * out_ * .8; c += vec3(.16, .36, .85) * exp(h * 22.) * (.10 + .5 * side * out_);
    vec2 home = q - vec2(-.115, limb - .115); float fire = length(home * vec2(1., 1.7)); c += vec3(1., .60, .22) * (exp(-fire * 260.) * 2.2 + exp(-fire * 42.) * .32) * (.86 + .14 * sin(T * 7.) * sin(T * 3.1)); }
  else c += vec3(.20, .45, 1.) * exp(-h * 30.) * (.20 + .9 * side * out_) + vec3(1., .50, .20) * exp(-h * 64.) * side * out_ * 1.3;
  float hid = smoothstep(-.012, .010, length(sun - C) - R + .012), glow = out_ * mix(.25, 1., hid); vec2 e = q - sun; float ang = atan(e.y, e.x), beams = .55 + .45 * noise(vec2(ang * 7., T * .12)) * noise(vec2(ang * 17., 4.)); 
  c += glow * (vec3(1., .93, .80) * (h > 0. ? smoothstep(.030, .022, near) : 0.) * 2. + vec3(1., .74, .42) * exp(-near * 15.) * 1.1 + vec3(1., .55, .25) * exp(-near * 3.6) * .42 * beams + vec3(.75, .86, 1.) * exp(-abs(e.y) * 210.) * exp(-abs(e.x) * 2.6) * .55);
  vec2 cw = vec2(q.x * 3.2, q.y * 1.5 + up * 3.4 + up * up * .5); float puff = smoothstep(.42, .80, fbm(cw * 1.4) * .7 + .3 * fbm(cw * 4.)) * (1. - smoothstep(1.9, 3.3, up));
  vec3 air = mix(mix(vec3(.86, .58, .36), vec3(.16, .24, .44), smoothstep(.0, 1.7, up)), vec3(.004, .006, .014), smoothstep(1.4, 3.4, up)); air = mix(air, mix(vec3(1.5, 1.05, .72), vec3(.55, .62, .85), smoothstep(.6, 2.4, up)), puff * .8); c = mix(air, c, smoothstep(1.5, 4., up)); c = 1. - exp(-c * 1.35); c += (hash(gl_FragCoord.xy) - .5) / 200.; o = vec4(c * f, f); }`;
const program = (gl, src) => { const P = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, FLAT], [gl.FRAGMENT_SHADER, src]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(P, q); } gl.linkProgram(P); const at = {}; return { P, u: (n) => (at[n] ??= gl.getUniformLocation(P, n)) }; };
export class Sky {
  constructor(pen) { this.pen = pen; this.start(); }
  start() { const { gl } = this.pen; this.a = program(gl, AIR); this.s = program(gl, SPACE); this.f = program(gl, FOG); this.pics = {}; } // also after the graphics chip was taken away
  small(name, by, prog, T, fill) { // worked out on a small picture, then laid over everything that is there
    const { pen } = this, { gl } = pen, w = Math.ceil(pen.w / by), h = Math.ceil(pen.h / by); pen.flush(); let k = this.pics[name];
    if (!k || k.w !== w || k.h !== h) { if (k) { gl.deleteTexture(k.t); gl.deleteFramebuffer(k.f); } k = this.pics[name] = { t: gl.createTexture(), f: gl.createFramebuffer(), w, h, pen: true }; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, k.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); pen.edge(gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, k.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, k.t, 0); gl.bindTexture(gl.TEXTURE_2D, pen.blank); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, k.f); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); const { P, u } = prog; gl.useProgram(P); gl.uniform2f(u('size'), w, h); gl.uniform1f(u('T'), T); fill(gl, u); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, pen.w, pen.h); gl.useProgram(pen.program); const i = pen.unit(k); pen.state(1, 255, 255, 255, 1, i); pen.box(0, 0, pen.w, pen.h, 0, 1, 1, 0); pen.flush(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, pen.blank);
  }
  air(view, light, storm, T) { this.small('air', 6, this.a, T, (gl, u) => { gl.uniform4f(u('V'), ...view); gl.uniform4f(u('L'), ...light); gl.uniform3f(u('S'), ...storm); }); }
  fog(view, mask, land, dark, T) { this.small('fog', 4, this.f, T, (gl, u) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mask.t); gl.uniform1i(u('M'), 0); gl.uniform4f(u('V'), ...view); gl.uniform3f(u('G'), ...land); gl.uniform1f(u('N'), dark); }); }
  space(f, up, T) { const { pen } = this, { gl } = pen, { P, u } = this.s; pen.flush(); gl.useProgram(P); gl.uniform2f(u('size'), pen.w, pen.h); gl.uniform1f(u('T'), T); gl.uniform1f(u('f'), f); gl.uniform1f(u('up'), up); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.useProgram(pen.program); }
}

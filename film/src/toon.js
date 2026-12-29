// 赛璐璐渲染：平涂两阶 + 阴影网点 + 墨线。墨线由深度和法线的突变得出。
import * as THREE from 'three';
export const INK = '#17152e', SS = 2; // 两倍采样，出图时缩回
const cel = (gloss) => `
  float lum = dot(diffuseColor.rgb, vec3(.333)) + 1e-3, lf = dot(reflectedLight.directDiffuse, vec3(.333)) / lum, fw = max(fwidth(lf), .006);
  float lit = smoothstep(.27 - fw, .27 + fw, lf); vec2 hp = mat2(.7071, -.7071, .7071, .7071) * gl_FragCoord.xy / ${(8.5 * SS).toFixed(1)};
  float hd = length(fract(hp) - .5), hw = fwidth(hp.x) * .8, dotk = 1. - smoothstep(.31 - hw, .31 + hw, hd);
  vec3 sh = diffuseColor.rgb * mix(vec3(.70, .64, .90), vec3(.40, .33, .66), dotk); outgoingLight = mix(sh, diffuseColor.rgb, lit);
  ${gloss ? `float sp = dot(normalize(normal), normalize(directionalLights[0].direction + vec3(0., 0., 1.))); outgoingLight = mix(outgoingLight, vec3(1.), smoothstep(${gloss} - .002, ${gloss} + .002, sp) * lit * .9);` : ''}
  #include <opaque_fragment>`;
export function toon({ roughness, metalness, gloss, ...o } = {}) {
  const m = new THREE.MeshLambertMaterial(o), k = gloss ? gloss.toFixed(4) : '';
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', cel(k)); }; m.customProgramCacheKey = () => 'cel' + k; return m;
}
export class Inker {
  constructor(gl, w, h) {
    this.gl = gl; this.w = w; this.h = h; const W = w * SS, H = h * SS;
    this.col = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }); this.nor = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    this.nm = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide }); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene();
    this.m = new THREE.ShaderMaterial({ depthTest: false, transparent: true, premultipliedAlpha: true, blending: THREE.NoBlending,
      uniforms: { c: { value: this.col.texture }, n: { value: this.nor.texture }, d: { value: this.nor.depthTexture }, px: { value: new THREE.Vector2(1 / W, 1 / H) }, th: { value: 1 }, wide: { value: 1 }, ink: { value: new THREE.Color(INK) } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 v; uniform sampler2D c, n, d; uniform vec2 px; uniform float th, wide; uniform vec3 ink;
        float D(vec2 u){ return texture2D(d, u).r; } vec3 N(vec2 u){ return texture2D(n, u).xyz * 2. - 1.; }
        vec4 at(vec2 u){ vec4 k = texture2D(c, u); float z = D(u), a = 0.; vec2 r = px * 2.6 * wide * ${SS.toFixed(1)} * .5, q = r * .7071;
          a = max(a, abs(D(u + vec2(r.x, 0.)) + D(u - vec2(r.x, 0.)) - 2. * z)); a = max(a, abs(D(u + vec2(0., r.y)) + D(u - vec2(0., r.y)) - 2. * z)); a = max(a, abs(D(u + q) + D(u - q) - 2. * z)); a = max(a, abs(D(u + vec2(q.x, -q.y)) + D(u - vec2(q.x, -q.y)) - 2. * z));
          float e = step(th, a); vec2 s = r * .55; if (z < 1.) { e = max(e, step(.42, 1. - dot(N(u + vec2(s.x, 0.)), N(u - vec2(s.x, 0.))))); e = max(e, step(.42, 1. - dot(N(u + vec2(0., s.y)), N(u - vec2(0., s.y))))); }
          return mix(k, vec4(ink, 1.), e); }
        void main(){ vec2 o = px * .5; vec4 k = (at(v + o) + at(v - o) + at(v + vec2(o.x, -o.y)) + at(v + vec2(-o.x, o.y))) * .25; if (k.a > 0.) k.rgb /= k.a; gl_FragColor = k; #include <colorspace_fragment>
          gl_FragColor.rgb *= gl_FragColor.a; }`.replace(' #include', '\n#include') });
    this.sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m));
  }
  // 画到画布左上角 w×h 的区域
  draw(scene, cam, wide = 1) {
    const { gl } = this, H = gl.domElement.height; gl.setRenderTarget(this.col); gl.setClearColor(0, 0); gl.clear(); gl.render(scene, cam);
    const au = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false; scene.overrideMaterial = this.nm; gl.setRenderTarget(this.nor); gl.clear(); gl.render(scene, cam); scene.overrideMaterial = null; gl.shadowMap.autoUpdate = au;
    this.m.uniforms.th.value = (cam.top - cam.bottom) * .011 / (cam.far - cam.near); this.m.uniforms.wide.value = wide;
    gl.setRenderTarget(null); gl.setViewport(0, H - this.h, this.w, this.h); gl.setScissor(0, H - this.h, this.w, this.h); gl.setScissorTest(true); gl.clear(); gl.render(this.sc, this.cam); gl.setScissorTest(false);
  }
}

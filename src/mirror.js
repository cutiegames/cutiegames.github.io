// The rear-view mirror: a small second look at the island, backwards, painted into the glass above the dashboard.
import { THREE, material } from './engine.js';
import { NEAR, FAR } from './post.js';
const W = 0.222, H = 0.073, Z = 1.488, Y = 2.13;

export class Mirror {
  constructor(van) {
    this.van = van; this.rt = new THREE.WebGLRenderTarget(448, 148, { count: 2, samples: 4, depthTexture: new THREE.DepthTexture(448, 148, THREE.FloatType) }); this.rt.texture.minFilter = this.rt.texture.magFilter = THREE.LinearFilter; this.rt.texture.generateMipmaps = false;
    this.cam = new THREE.PerspectiveCamera(25, W / H, NEAR, FAR); this.eye = new THREE.Object3D(); this.eye.position.set(0, Y + 0.05, Z - 0.02); this.eye.rotation.set(-0.075, 0, 0); van.tilt.add(this.eye); this.fr = new THREE.Frustum(); this.on = false; this.beat = 0; this.ball = new THREE.Sphere(new THREE.Vector3(), 0.2);
    const g = new THREE.CircleGeometry(1, 40); g.rotateY(Math.PI); g.scale(W, H, 1);
    this.mesh = new THREE.Mesh(g, material(`out vec2 vP; out vec3 vN; out vec3 vW; void main() { vP = position.xy / vec2(${W}, ${H}); vN = mat3(modelMatrix) * normalize(vec3(vP * .25, -1.)); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `uniform sampler2D tBack, tFar; uniform float uLive; in vec2 vP; in vec3 vN, vW;
      void main() { float r = dot(vP, vP); vec2 uv = vP * (.94 + .06 * r) * .5 + .5; vec3 c = texture(tBack, uv).rgb; float d = texture(tFar, uv).r, z = ${(2 * NEAR * FAR).toFixed(1)} / (${(FAR + NEAR).toFixed(2)} - (d * 2. - 1.) * ${(FAR - NEAR).toFixed(2)}); if (d < .99999) c = mix(c, uAir, .6 * (1. - exp(-max(z - 40., 0.) / 1100.)));
        vec3 plain = mix(uSkyLow, uSkyMid, smoothstep(-.6, .8, vP.y)); c = mix(plain, c, uLive); c = mix(c, uSkyLow, .06 + .10 * smoothstep(.02, .0, abs(vP.x * .8 + vP.y * .35 - .42) - .05)); c *= 1. - .30 * smoothstep(.72, 1., r); put(c, normalize(vN), .33, .5, 1.); }`, { uniforms: { tBack: { value: this.rt.textures[0] }, tFar: { value: this.rt.depthTexture }, uLive: { value: 0 } } }));
    this.mesh.position.set(0, Y, Z); this.mesh.renderOrder = -2; van.tilt.add(this.mesh);
  }
  /** Is it time for a new look back? Only when someone inside can see the glass. */
  wants(inside, main) { this.mesh.getWorldPosition(this.ball.center); const see = inside && main.intersectsSphere(this.ball); if (!see) { this.on = false; return false; } const now = !this.on || this.beat++ % 3 === 0; this.on = true; if (now) { const c = this.cam; this.eye.updateWorldMatrix(true, false); this.eye.matrixWorld.decompose(c.position, c.quaternion, c.scale); c.updateMatrixWorld(); this.m = (this.m || new THREE.Matrix4()).multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.m); } return now; }
  paint(r, scene, sky, skip) { const off = skip.filter((o) => o.visible && (o.visible = false, true)); const u = sky.material.uniforms.uInv.value, keep = u.clone(); u.copy(this.m).invert(); this.mesh.visible = false; r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(); r.render(scene, this.cam); u.copy(keep); this.mesh.visible = true; for (const o of off) o.visible = true; }
  live(on) { this.mesh.material.uniforms.uLive.value = on ? 1 : 0; }
}

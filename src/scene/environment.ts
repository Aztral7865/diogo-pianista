// Estúdio: reflexos por softboxes procedurais (PMREM), luzes de palco, chão e um cone de luz barato.
import {
  AdditiveBlending, BackSide, BoxGeometry, CanvasTexture, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide,
  HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PMREMGenerator, Points,
  BufferGeometry, Float32BufferAttribute, Scene, ShaderMaterial, SpotLight, SRGBColorSpace, Vector3, type WebGLRenderer,
} from 'three';
import { sceneConfig, type QualityProfile, type Vec3 } from '../app/config';

const v = (a: Vec3) => new Vector3(a[0], a[1], a[2]);

/** Sala de reflexos: preta, com três softboxes quentes. É o "HDRI" do laqueado, sem baixar nada. */
export function buildReflectionEnvironment(renderer: WebGLRenderer) {
  const room = new Scene();
  room.add(new Mesh(new BoxGeometry(24, 14, 24), new MeshBasicMaterial({ color: new Color(0x0d0b0a), side: BackSide })));

  const softbox = (w: number, h: number, intensity: number, color: number, pos: Vec3, look: Vec3) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(intensity), side: DoubleSide }));
    m.position.copy(v(pos));
    m.lookAt(v(look));
    room.add(m);
  };
  softbox(5.5, 1.6, 7, 0xffe2bf, [0, 6.2, 0.6], [0, 0, 0]);
  softbox(0.55, 5.0, 5, 0xffd7ad, [-6.5, 2.6, 1.5], [0, 1, 0]);
  softbox(0.4, 4.0, 2.5, 0xc9d6ff, [5.8, 2.4, -3.8], [0, 1, 0]);
  softbox(3.2, 0.25, 3, 0xffe2bf, [0.5, 2.8, 6.5], [0, 0.6, 0]);
  // Faixa baixa e contínua em volta da sala: desenha a linha de brilho no tampo e nas curvas durante a volta.
  const ring = new Mesh(
    new CylinderGeometry(10.5, 10.5, 0.7, 96, 1, true),
    new MeshBasicMaterial({ color: new Color(0xffe6c8).multiplyScalar(0.9), side: BackSide }),
  );
  ring.position.y = 2.6;
  room.add(ring);
  const floor = new Mesh(new PlaneGeometry(24, 24), new MeshBasicMaterial({ color: 0x14110f }));
  floor.rotation.x = -Math.PI / 2;
  room.add(floor);

  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.035);
  pmrem.dispose();
  room.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.isMesh) { mesh.geometry.dispose(); (mesh.material as MeshBasicMaterial).dispose(); }
  });
  return target.texture;
}

function radialTexture(inner: string, outer: string, size = 512): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.55, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export class Studio {
  readonly key: SpotLight;
  readonly rim: SpotLight;
  readonly floor: Mesh;
  readonly beam: Mesh;
  readonly dust: Points;
  private beamMaterial: ShaderMaterial;
  private dustMaterial: ShaderMaterial;
  private keyBaseTarget: Vector3;

  constructor(scene: Scene, quality: QualityProfile) {
    const cfg = sceneConfig;
    const fill = new HemisphereLight(cfg.fill.sky, cfg.fill.ground, cfg.fill.intensity);
    scene.add(fill);

    const spot = (c: typeof cfg.keyLight, shadows: boolean) => {
      const s = new SpotLight(c.color, c.intensity, 0, (c.angle * Math.PI) / 180, c.penumbra, 2);
      s.position.copy(v(c.position as Vec3));
      s.target.position.copy(v(c.target as Vec3));
      scene.add(s, s.target);
      if (shadows && quality.shadowMapSize > 0) {
        s.castShadow = true;
        s.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
        s.shadow.camera.near = 2;
        s.shadow.camera.far = 12;
        s.shadow.bias = -0.00015;
        s.shadow.normalBias = 0.02;
        s.shadow.radius = 6;
      }
      return s;
    };
    this.key = spot(cfg.keyLight, true);
    this.rim = spot(cfg.rimLight, false);
    this.keyBaseTarget = this.key.target.position.clone();

    // Chão: levemente reflexivo, escurecendo até sumir na névoa.
    const floorMat = new MeshStandardMaterial({
      color: 0xffffff, map: radialTexture('#17130f', '#0a0807'), roughness: 0.8, metalness: 0, envMapIntensity: 0.18,
    });
    this.floor = new Mesh(new CircleGeometry(14, 96), floorMat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    scene.add(this.floor);

    // Cone de luz: aditivo, muito fraco, mais denso perto do refletor.
    const from = v(cfg.keyLight.position as Vec3);
    const to = v(cfg.keyLight.target as Vec3);
    const length = from.distanceTo(to) * 1.15;
    const radius = Math.tan((cfg.keyLight.angle * Math.PI) / 180) * length;
    const coneGeo = new ConeGeometry(radius, length, 48, 1, true);
    coneGeo.translate(0, -length / 2, 0);
    this.beamMaterial = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
      uniforms: { uColor: { value: new Color(cfg.keyLight.color) }, uStrength: { value: 0.05 }, uLength: { value: length } },
      vertexShader: /* glsl */`
        varying float vAlong; varying vec3 vNormalV; varying vec3 vViewDir;
        uniform float uLength;
        void main() {
          vAlong = -position.y / uLength;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        varying float vAlong; varying vec3 vNormalV; varying vec3 vViewDir;
        uniform vec3 uColor; uniform float uStrength;
        void main() {
          float facing = abs(dot(vNormalV, vViewDir));
          float edge = pow(facing, 2.2);
          float fade = smoothstep(1.0, 0.15, vAlong) * smoothstep(0.0, 0.06, vAlong);
          gl_FragColor = vec4(uColor * edge * fade * uStrength, 1.0);
        }`,
    });
    this.beam = new Mesh(coneGeo, this.beamMaterial);
    this.beam.position.copy(from);
    this.beam.lookAt(to);
    this.beam.rotateX(-Math.PI / 2);
    this.beam.renderOrder = 5;
    scene.add(this.beam);

    // Poeira no feixe.
    const count = quality.post ? 160 : 70;
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const t = Math.random();
      const p = from.clone().lerp(to, 0.25 + t * 0.75);
      const r = radius * (0.25 + t * 0.75) * Math.sqrt(Math.random()) * 0.8;
      const a = Math.random() * Math.PI * 2;
      pos[i * 3] = p.x + Math.cos(a) * r;
      pos[i * 3 + 1] = p.y + (Math.random() - 0.5) * 0.4;
      pos[i * 3 + 2] = p.z + Math.sin(a) * r;
      seed[i] = Math.random();
    }
    const dustGeo = new BufferGeometry();
    dustGeo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    dustGeo.setAttribute('aSeed', new Float32BufferAttribute(seed, 1));
    this.dustMaterial = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uColor: { value: new Color(0xffe4c0) } },
      vertexShader: /* glsl */`
        attribute float aSeed; uniform float uTime; uniform float uPixelRatio; varying float vAlpha;
        void main() {
          vec3 p = position;
          float t = uTime * (0.02 + aSeed * 0.03);
          p.x += sin(t * 6.2831 + aSeed * 40.0) * 0.12;
          p.y += mod(t + aSeed, 1.0) * 0.5 - 0.25;
          p.z += cos(t * 6.2831 + aSeed * 17.0) * 0.12;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (1.0 + aSeed * 1.4) * uPixelRatio * (2.4 / -mv.z);
          vAlpha = 0.16 * smoothstep(0.0, 0.25, mod(t + aSeed, 1.0)) * (1.0 - smoothstep(0.75, 1.0, mod(t + aSeed, 1.0)));
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uColor; varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          gl_FragColor = vec4(uColor * vAlpha * smoothstep(0.5, 0.0, d), 1.0);
        }`,
    });
    this.dust = new Points(dustGeo, this.dustMaterial);
    this.dust.frustumCulled = false;
    scene.add(this.dust);
  }

  update(elapsed: number, pixelRatio: number): void {
    this.dustMaterial.uniforms.uTime.value = elapsed;
    this.dustMaterial.uniforms.uPixelRatio.value = pixelRatio;
  }

  /** Desloca o alvo do refletor (luz de palco que acompanha o ponteiro). */
  aimKey(offset: Vector3): void {
    this.key.target.position.copy(this.keyBaseTarget).add(offset);
  }

  set beamStrength(value: number) { this.beamMaterial.uniforms.uStrength.value = value; }
  get beamStrength(): number { return this.beamMaterial.uniforms.uStrength.value; }

}

// "Sobre mim": o Diogo se materializa ao lado do piano.
// Partículas amostradas da máscara alfa do recorte convergem para o contorno do corpo (vertex shader,
// uniform animado pelo GSAP); a foto é revelada por um dissolve guiado pelas mesmas partículas.
// Alternativa mais simples e robusta: "feixe", uma luz de palco que desce e revela o recorte.
import {
  AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, NormalBlending, PlaneGeometry,
  Points, ShaderMaterial, SRGBColorSpace, Texture, Vector3,
} from 'three';
import { gsap } from 'gsap';
import { poses, type Vec3 } from '../app/config';

export type MaterializeMode = 'particulas' | 'feixe';

interface Sampled { positions: Float32Array; colors: Float32Array; seeds: Float32Array; count: number; aspect: number; }

/** Lê o recorte e escolhe pontos onde há figura (alfa), com a cor da foto naquele ponto. */
export function sampleCutout(img: HTMLImageElement, wanted: number): Sampled {
  const aspect = img.naturalWidth / img.naturalHeight;
  const h = 360;
  const w = Math.round(h * aspect);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h).data;
  const candidates: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = data[(y * w + x) * 4 + 3];
      if (a > 140) candidates.push(y * w + x);
    }
  }
  const count = Math.min(wanted, candidates.length * 6);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const color = new Color();
  for (let i = 0; i < count; i++) {
    const idx = candidates[(Math.random() * candidates.length) | 0];
    const px = idx % w, py = (idx / w) | 0;
    const jx = px + Math.random(), jy = py + Math.random();
    positions[i * 3] = (jx / w - 0.5) * aspect;
    positions[i * 3 + 1] = 0.5 - jy / h;
    positions[i * 3 + 2] = (Math.random() - 0.5);
    const o = idx * 4;
    color.setRGB(data[o] / 255, data[o + 1] / 255, data[o + 2] / 255, SRGBColorSpace);
    colors[i * 3] = color.r; colors[i * 3 + 1] = color.g; colors[i * 3 + 2] = color.b;
    seeds[i] = Math.random();
  }
  return { positions, colors, seeds, count, aspect };
}

const PARTICLE_VERT = /* glsl */`
  attribute vec3 aColor;
  attribute float aSeed;
  uniform float uProgress;
  uniform float uHeight;
  uniform float uAspect;
  uniform float uJitter;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform vec3 uOrigin;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec3 target = vec3(position.x * uHeight, position.y * uHeight, position.z * uJitter);
    float delay = aSeed * 0.45 + (0.5 - position.y) * 0.25;
    float t = clamp((uProgress - delay) / 0.55, 0.0, 1.0);
    float e = 1.0 - pow(1.0 - t, 3.0);
    vec3 swirl = vec3(sin(aSeed * 40.0 + uProgress * 6.0), cos(aSeed * 23.0 + uProgress * 5.0), sin(aSeed * 13.0)) * 0.22 * (1.0 - e);
    vec3 start = uOrigin + vec3((aSeed - 0.5) * 0.9, aSeed * 0.25, (fract(aSeed * 7.13) - 0.5) * 0.5);
    vec3 p = mix(start, target, e) + swirl;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPixelRatio * (1.0 / -mv.z) * mix(1.6, 1.0, e);
    vColor = mix(vec3(0.85, 0.72, 0.48), aColor, smoothstep(0.55, 1.0, e));
    vAlpha = smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.85, 1.0, uProgress) * 0.85);
  }`;

const PARTICLE_FRAG = /* glsl */`
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    gl_FragColor = vec4(vColor, vAlpha * smoothstep(0.5, 0.2, d));
    #include <colorspace_fragment>
  }`;

const PHOTO_VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const PHOTO_FRAG = /* glsl */`
  uniform sampler2D uMap;
  uniform float uReveal;
  uniform float uBeam;
  uniform float uMode;
  varying vec2 vUv;
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    vec4 tex = texture2D(uMap, vUv);
    float mask;
    if (uMode < 0.5) {
      float field = n2(vUv * 22.0) * 0.6 + (1.0 - vUv.y) * 0.4;
      mask = smoothstep(field - 0.08, field, uReveal * 1.1);
    } else {
      float beam = smoothstep(uBeam + 0.12, uBeam - 0.05, 1.0 - vUv.y);
      float side = 1.0 - smoothstep(0.32, 0.62, abs(vUv.x - 0.5));
      mask = beam * mix(0.55, 1.0, side) * uReveal;
    }
    // a foto original corta as costas (esquerda) e o quadril (base): as bordas somem no escuro em vez de virar linhas retas
    float a = tex.a * mask * smoothstep(0.0, 0.12, vUv.x) * smoothstep(0.0, 0.2, vUv.y);
    if (a < 0.01) discard;
    gl_FragColor = vec4(tex.rgb, a);
    #include <colorspace_fragment>
  }`;

export class Materialization {
  readonly group = new Group();
  private points: Points | null = null;
  private samples: Sampled | null = null; // a amostragem da foto é cara no celular: feita uma vez só
  private photo: Mesh;
  private photoMat: ShaderMaterial;
  private pointsMat: ShaderMaterial | null = null;
  private timeline: gsap.core.Timeline | null = null;
  private lookFrom = new Vector3(0, 1.4, 4);

  constructor(private texture: Texture, private cutout: HTMLImageElement, private particleCount: number, private mode: MaterializeMode) {
    const cfg = poses.materialization;
    const aspect = cutout.naturalWidth / cutout.naturalHeight;
    this.photoMat = new ShaderMaterial({
      uniforms: { uMap: { value: texture }, uReveal: { value: 0 }, uBeam: { value: 0 }, uMode: { value: mode === 'feixe' ? 1 : 0 } },
      vertexShader: PHOTO_VERT, fragmentShader: PHOTO_FRAG, transparent: true, depthWrite: false, side: DoubleSide,
    });
    this.photo = new Mesh(new PlaneGeometry(cfg.height * aspect, cfg.height), this.photoMat);
    this.photo.renderOrder = 4;
    this.group.add(this.photo);
    this.group.position.fromArray(cfg.center as Vec3);
    this.group.visible = false;
  }

  /** Na carga: monta as partículas e deixa o grupo visível só durante a compilação dos shaders. */
  prepareForCompile(pixelRatio: number, origin: Vector3): void {
    if (this.mode !== 'feixe') this.buildPoints(pixelRatio, origin);
    this.group.visible = true;
  }

  endCompile(): void { this.group.visible = false; }

  /** Vira o plano para a câmera (só no eixo vertical) e aplica o ajuste fino de giro. */
  faceTowards(cameraPosition: Vector3): void {
    this.lookFrom.copy(cameraPosition);
    this.group.lookAt(cameraPosition.x, this.group.position.y, cameraPosition.z);
    this.group.rotateY((poses.materialization.yaw * Math.PI) / 180);
  }

  /** Recria posição, giro e tamanho a partir da configuração (usado pela calibração). */
  syncFromConfig(): void {
    const cfg = poses.materialization;
    this.group.position.fromArray(cfg.center as Vec3);
    this.faceTowards(this.lookFrom);
    const aspect = this.cutout.naturalWidth / this.cutout.naturalHeight;
    this.photo.geometry.dispose();
    this.photo.geometry = new PlaneGeometry(cfg.height * aspect, cfg.height);
    if (this.pointsMat) this.pointsMat.uniforms.uHeight.value = cfg.height;
  }

  private buildPoints(pixelRatio: number, origin: Vector3): void {
    if (this.points) return;
    const s = (this.samples ??= sampleCutout(this.cutout, this.particleCount));
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(s.positions, 3));
    geo.setAttribute('aColor', new Float32BufferAttribute(s.colors, 3));
    geo.setAttribute('aSeed', new Float32BufferAttribute(s.seeds, 1));
    const local = this.group.worldToLocal(origin.clone());
    this.pointsMat = new ShaderMaterial({
      uniforms: {
        uProgress: { value: 0 }, uHeight: { value: poses.materialization.height }, uAspect: { value: s.aspect },
        uJitter: { value: poses.materialization.depthJitter }, uSize: { value: 2.6 }, uPixelRatio: { value: pixelRatio },
        uOrigin: { value: local },
      },
      vertexShader: PARTICLE_VERT, fragmentShader: PARTICLE_FRAG,
      transparent: true, depthWrite: false, blending: this.mode === 'feixe' ? AdditiveBlending : NormalBlending,
    });
    this.points = new Points(geo, this.pointsMat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.group.add(this.points);
  }

  /** Materializa. origin: de onde as partículas saem (as teclas). */
  play(duration: number, pixelRatio: number, origin: Vector3, calm: boolean): Promise<void> {
    this.timeline?.kill();
    this.stopTweens();
    this.group.visible = true;
    this.group.updateMatrixWorld(true);
    const reveal = this.photoMat.uniforms.uReveal;
    const beam = this.photoMat.uniforms.uBeam;
    if (calm) {
      reveal.value = 0; beam.value = 1;
      return new Promise((resolve) => { gsap.to(reveal, { value: 1, duration: 0.5, ease: 'power1.out', onComplete: resolve }); });
    }
    if (this.mode === 'feixe') {
      reveal.value = 1; beam.value = 0;
      return new Promise((resolve) => { gsap.to(beam, { value: 1.15, duration: duration * 0.8, ease: 'power2.inOut', onComplete: resolve }); });
    }
    this.buildPoints(pixelRatio, origin);
    const u = this.pointsMat!.uniforms;
    // as partículas podem ter sido montadas na carga: origem (depende do giro do grupo) e densidade de tela atuais
    u.uPixelRatio.value = pixelRatio;
    u.uOrigin.value.copy(this.group.worldToLocal(origin.clone()));
    const progress = u.uProgress;
    progress.value = 0; reveal.value = 0; beam.value = 1;
    return new Promise((resolve) => {
      this.timeline = gsap.timeline({ onComplete: resolve })
        .to(progress, { value: 1, duration, ease: 'none' }, 0)
        .to(reveal, { value: 1, duration: duration * 0.45, ease: 'power1.inOut' }, duration * 0.55);
    });
  }

  /** Some. As partículas ficam montadas (pouca memória): remontá-las a cada visita recompilaria o shader no meio da viagem. */
  vanish(duration: number): Promise<void> {
    this.timeline?.kill();
    this.stopTweens();
    const reveal = this.photoMat.uniforms.uReveal;
    return new Promise((resolve) => {
      gsap.to(reveal, {
        value: 0, duration, ease: 'power1.in',
        onComplete: () => { this.group.visible = false; resolve(); },
      });
      if (this.pointsMat) gsap.to(this.pointsMat.uniforms.uProgress, { value: 0, duration, ease: 'power1.in' });
    });
  }

  /** Para o que ainda corre: um sumiço pela metade não pode esconder a aparição seguinte (nem o contrário). */
  private stopTweens(): void {
    const u = this.photoMat.uniforms;
    gsap.killTweensOf([u.uReveal, u.uBeam]);
    if (this.pointsMat) gsap.killTweensOf(this.pointsMat.uniforms.uProgress);
  }

  private disposePoints(): void {
    if (!this.points) return;
    this.points.removeFromParent();
    this.points.geometry.dispose();
    this.pointsMat?.dispose();
    this.points = null;
    this.pointsMat = null;
  }

  dispose(): void {
    this.disposePoints();
    this.photo.geometry.dispose();
    this.photoMat.dispose();
    this.texture.dispose();
  }
}

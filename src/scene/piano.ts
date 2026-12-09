// O piano: carrega o GLB preparado no Blender, refaz os materiais e expõe as peças móveis.
import {
  CanvasTexture, Color, DataTexture, FloatType, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  NearestFilter, Object3D, PlaneGeometry, Quaternion, RedFormat, Vector3, type Material, type WebGLProgramParametersWithUniforms,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { sceneConfig, type QualityProfile, type Vec3 } from '../app/config';
import { NOISE_GLSL } from './glsl';

export const KEY_COUNT = 88;
const DEG = Math.PI / 180;

type PartName = 'Body' | 'Lid' | 'LidFront' | 'LidProp' | 'Fallboard' | 'MusicStand' | 'Keys' | 'Bench'
  | 'Strings' | 'Pins' | 'Interior' | 'Action';

/** Laqueado com micro-variação de rugosidade, poeira e marcas finas, sem depender de UV. */
function lacquer(): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({
    color: 0x050505, roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1,
  });
  m.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLacquerPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvLacquerPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLacquerPos;\n${NOISE_GLSL}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        float smudge = smoothstep(0.55, 0.9, fbm3(vLacquerPos * 2.3));
        float hairline = smoothstep(0.86, 0.98, fbm3(vLacquerPos * vec3(38.0, 2.0, 38.0)));
        material.clearcoatRoughness = clamp(material.clearcoatRoughness + smudge * 0.09 + hairline * 0.05, 0.0, 1.0);
        material.roughness = clamp(material.roughness + smudge * 0.12, 0.0, 1.0);`);
  };
  m.customProgramCacheKey = () => 'lacquer';
  return m;
}

function buildMaterials(): Record<string, Material> {
  const brass = new MeshPhysicalMaterial({ color: 0xc9a465, metalness: 1, roughness: 0.24, clearcoat: 0.25, clearcoatRoughness: 0.2 });
  const steel = new MeshStandardMaterial({ color: 0xb8bbbf, metalness: 1, roughness: 0.3 });
  const shared = lacquer();
  return {
    black_paint: shared,
    foot_lower: shared,
    lid_back_part: shared,
    black_plastic: new MeshStandardMaterial({ color: 0x0d0d0e, roughness: 0.55 }),
    iron: steel,
    wheels: brass,
    pedal_rod_right: brass,
    lid_hinge_lid: brass,
    agraffe: brass,
    metal_frame: new MeshStandardMaterial({ color: 0xb48a45, metalness: 0.72, roughness: 0.36 }),
    stringsbasswound: new MeshStandardMaterial({ color: 0xc27a4c, metalness: 1, roughness: 0.32 }),
    damperredfelt: new MeshPhysicalMaterial({ color: 0x260807, roughness: 1, sheen: 0.7, sheenColor: new Color(0x4f1d18), sheenRoughness: 0.8 }),
    damperwhitefelt: new MeshPhysicalMaterial({ color: 0xd8d2c6, roughness: 1, sheen: 0.6, sheenColor: new Color(0xffffff), sheenRoughness: 0.8 }),
    agraffe_felts: new MeshPhysicalMaterial({ color: 0x2c0a08, roughness: 1, sheen: 0.6, sheenColor: new Color(0x4f1d18) }),
    key_white: new MeshPhysicalMaterial({ color: 0xf1ede3, roughness: 0.24, clearcoat: 0.5, clearcoatRoughness: 0.14 }),
    wooden_fram__black_matte: new MeshStandardMaterial({ color: 0x080707, roughness: 0.85 }),
    minibridge: new MeshStandardMaterial({ color: 0xd9d3c6, roughness: 0.6 }),
  };
}

const KEY_EBONY = new MeshPhysicalMaterial({ color: 0x0b0b0b, roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.22 });

const INTERIOR_PARTS: PartName[] = ['Strings', 'Pins', 'Interior', 'Action'];

export class Piano {
  readonly root = new Group();
  readonly parts = {} as Record<PartName, Object3D>;
  readonly keyState = new Float32Array(KEY_COUNT);
  private keyTexture: DataTexture;
  private keyDip = { value: sceneConfig.keyDipRadians };
  private interiorAllowed: boolean;
  private lacquerMaterial: Material | null = null;
  readonly standFace = { center: new Vector3(), normal: new Vector3(), up: new Vector3() };

  constructor(quality: QualityProfile) {
    this.interiorAllowed = quality.interior;
    const tex = new DataTexture(new Float32Array(128), 128, 1, RedFormat, FloatType);
    tex.magFilter = tex.minFilter = NearestFilter;
    tex.needsUpdate = true;
    this.keyTexture = tex;
  }

  async load(buffer: ArrayBuffer): Promise<void> {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.parseAsync(buffer, '');
    const scene = gltf.scene;
    const materials = buildMaterials();
    this.lacquerMaterial = materials.black_paint;

    scene.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      const original = mesh.material as MeshStandardMaterial;
      const replacement = materials[original.name];
      if (replacement) {
        mesh.material = replacement;
      } else {
        original.roughness = 0.62;
        original.metalness = 0;
      }
    });

    const names: PartName[] = ['Body', 'Lid', 'LidFront', 'LidProp', 'Fallboard', 'MusicStand', 'Keys', 'Bench', 'Strings', 'Pins', 'Interior', 'Action'];
    for (const n of names) {
      const part = scene.getObjectByName(n);
      if (!part) throw new Error(`Peça ausente no modelo: ${n}`);
      this.parts[n] = part;
    }

    for (const n of ['Body', 'Lid', 'LidFront', 'MusicStand', 'Bench', 'LidProp', 'Fallboard'] as PartName[]) {
      this.parts[n].traverse((o) => { if ((o as Mesh).isMesh) { o.castShadow = true; o.receiveShadow = n === 'Body' || n === 'Bench'; } });
    }
    for (const n of INTERIOR_PARTS) this.parts[n].visible = false;

    this.patchKeys();
    this.root.add(scene);
    this.raiseStand(1);
    this.computeStandFace();
    await this.addNameplate();
  }

  /** Teclas: cada vértice sabe de qual tecla é (_keyid); o shader gira a tecla em torno do balancim. */
  private patchKeys(): void {
    const keys = this.parts.Keys;
    const holder = keys.children[0] as Object3D;
    holder.updateMatrix();
    const pivotLocal = new Vector3(0, 0, 0).applyMatrix4(holder.matrix.clone().invert());
    keys.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      const base = mesh.material as MeshPhysicalMaterial;
      const mat = base === this.lacquerMaterial ? KEY_EBONY.clone() : base.clone();
      mat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
        shader.uniforms.uKeyTex = { value: this.keyTexture };
        shader.uniforms.uKeyDip = this.keyDip;
        shader.uniforms.uKeyPivot = { value: pivotLocal };
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', `#include <common>
            attribute float _keyid;
            uniform sampler2D uKeyTex;
            uniform float uKeyDip;
            uniform vec3 uKeyPivot;
            mat2 keyRot() {
              float a = texelFetch(uKeyTex, ivec2(int(_keyid + 0.5), 0), 0).r * uKeyDip;
              float c = cos(a), s = sin(a);
              return mat2(c, s, -s, c);
            }`)
          .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
            objectNormal.yz = keyRot() * objectNormal.yz;`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            transformed.yz = uKeyPivot.yz + keyRot() * (transformed.yz - uKeyPivot.yz);`);
      };
      mat.customProgramCacheKey = () => `keys-${mat.name}`;
      mesh.material = mat;
    });
  }

  /** Atualiza a textura de estado das teclas (0 = solta, 1 = afundada). */
  syncKeys(): void {
    const data = this.keyTexture.image.data as Float32Array;
    data.set(this.keyState, 0);
    this.keyTexture.needsUpdate = true;
  }

  raiseStand(amount: number): void {
    this.parts.MusicStand.rotation.x = amount * sceneConfig.musicStandAngle * DEG;
    this.parts.MusicStand.updateMatrixWorld(true);
  }

  /** Abre a tampa (0 a 1) e ergue o suporte até tocar a face de baixo. */
  setLid(amount: number): void {
    const angle = amount * sceneConfig.lidOpenAngle * DEG;
    this.parts.Lid.rotation.z = angle;
    this.parts.LidProp.rotation.z = -this.propAngleFor(angle);
    const showInterior = this.interiorAllowed && amount > 0.001;
    for (const n of INTERIOR_PARTS) this.parts[n].visible = showInterior;
  }

  /** Só na carga: deixa as peças internas visíveis enquanto os shaders delas compilam (a tampa abre sem travar). */
  revealInteriorForCompile(show: boolean): void {
    if (!this.interiorAllowed) return;
    for (const n of INTERIOR_PARTS) this.parts[n].visible = show;
  }

  get interiorEnabled(): boolean { return this.interiorAllowed; }

  /** Resolve o ângulo do suporte para que a ponta encoste na tampa aberta. */
  private propAngleFor(lidAngle: number): number {
    if (lidAngle <= 0) return 0;
    const hinge = this.parts.Lid.position;
    const pivot = this.parts.LidProp.position;
    const length = 0.8;
    const dx = Math.cos(lidAngle), dy = Math.sin(lidAngle);
    let lo = 0, hi = Math.PI / 2;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      const tx = pivot.x - Math.cos(mid) * length;
      const ty = pivot.y + Math.sin(mid) * length;
      const cross = (tx - hinge.x) * dy - (ty - hinge.y) * dx;
      if (cross > 0) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  private computeStandFace(): void {
    const stand = this.parts.MusicStand;
    stand.updateMatrixWorld(true);
    const q = stand.getWorldQuaternion(new Quaternion());
    this.standFace.normal.set(0, 1, 0).applyQuaternion(q);
    this.standFace.up.set(0, 0, -1).applyQuaternion(q);
    this.standFace.center.copy(stand.getWorldPosition(new Vector3())).addScaledVector(this.standFace.normal, 0.02);
  }

  /** Placa com o nome do Diogo, em latão, onde ficava a marca do fabricante. */
  private async addNameplate(): Promise<void> {
    const cfg = sceneConfig.nameplate;
    await document.fonts.load('500 120px "Bodoni Moda Variable"');
    const w = 1024, h = 160;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d')!;
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '500 112px "Bodoni Moda Variable"';
    if ('letterSpacing' in g) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '18px';
    g.fillText(cfg.text.toUpperCase(), w / 2, h / 2 + 6);
    const mask = new CanvasTexture(c);
    const mat = new MeshPhysicalMaterial({
      color: 0xd8b878, metalness: 1, roughness: 0.26, alphaMap: mask, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2,
    });
    const plate = new Mesh(new PlaneGeometry(cfg.size[0], cfg.size[1]), mat);
    plate.position.fromArray(cfg.center as Vec3);
    const normal = new Vector3().fromArray(cfg.normal as Vec3).normalize();
    plate.lookAt(plate.position.clone().add(normal));
    plate.name = 'Nameplate';
    this.root.add(plate);
  }
}

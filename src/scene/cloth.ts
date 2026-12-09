// O pano: simulação de tecido feita no Blender (tools/blender/cloth_sim.py), gravada quadro a quadro
// numa textura (VAT) e tocada no vertex shader. As normais saem dos vizinhos da grade.
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DataArrayTexture, DoubleSide, FloatType, Mesh,
  MeshDepthMaterial, MeshPhysicalMaterial, NearestFilter, RepeatWrapping, RGBADepthPacking, RGBAFormat, Vector2,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { gsap } from 'gsap';

interface VatHeader { nx: number; nz: number; frames: number; fps: number; min: number[]; max: number[]; }

/**
 * Lê o arquivo do pano (gerado por tools/blender/cloth_sim.py).
 * VAT2: 'VAT2' | uint32 tamanho do cabeçalho | JSON | bytes baixos | bytes altos,
 * onde cada valor é a diferença (módulo 2^16) para o mesmo vértice no quadro anterior.
 */
export async function decodeVat(gz: ArrayBuffer): Promise<{ header: VatHeader; positions: Float32Array }> {
  const stream = new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'));
  const raw = await new Response(stream).arrayBuffer();
  const view = new DataView(raw);
  const magic = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  if (magic !== 'VAT2') throw new Error('Arquivo do pano inválido');
  const headerLength = view.getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 8, headerLength))) as VatHeader;
  const perFrame = header.nx * header.nz * 3;
  const total = perFrame * header.frames;
  const lo = new Uint8Array(raw, 8 + headerLength, total);
  const hi = new Uint8Array(raw, 8 + headerLength + total, total);
  const q = new Uint16Array(total);
  for (let i = 0; i < total; i++) {
    const d = lo[i] | (hi[i] << 8);
    q[i] = i < perFrame ? d : (q[i - perFrame] + d) & 0xffff;
  }
  const count = header.nx * header.nz * header.frames;
  const positions = new Float32Array(count * 4);
  const scale = [0, 1, 2].map((k) => (header.max[k] - header.min[k]) / 65535);
  for (let i = 0; i < count; i++) {
    positions[i * 4] = header.min[0] + q[i * 3] * scale[0];
    positions[i * 4 + 1] = header.min[1] + q[i * 3 + 1] * scale[1];
    positions[i * 4 + 2] = header.min[2] + q[i * 3 + 2] * scale[2];
    positions[i * 4 + 3] = 1;
  }
  return { header, positions };
}

/** Trama do tecido: normal map procedural, repetida muitas vezes. */
function weaveNormalMap(): CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  const img = g.createImageData(s, s);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const warp = Math.sin((x / s) * Math.PI * 32);
      const weft = Math.sin((y / s) * Math.PI * 32);
      const over = ((Math.floor(x / 4) + Math.floor(y / 4)) % 2) === 0;
      const nx = over ? warp * 0.5 : 0;
      const ny = over ? 0 : weft * 0.5;
      const i = (y * s + x) * 4;
      img.data[i] = 128 + nx * 90;
      img.data[i + 1] = 128 + ny * 90;
      img.data[i + 2] = 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(70, 110);
  return t;
}

const VAT_GLSL = /* glsl */`
  precision highp sampler2DArray;
  uniform sampler2DArray uVat;
  uniform float uFrame;
  uniform int uFrames;
  uniform ivec2 uGrid;
  attribute vec2 aGrid;
  vec3 vatAt(ivec2 g) {
    g = clamp(g, ivec2(0), uGrid - 1);
    int f0 = int(floor(uFrame));
    int f1 = min(f0 + 1, uFrames - 1);
    vec3 a = texelFetch(uVat, ivec3(g, f0), 0).xyz;
    vec3 b = texelFetch(uVat, ivec3(g, f1), 0).xyz;
    return mix(a, b, fract(uFrame));
  }
`;

export class Cloth {
  readonly mesh: Mesh;
  private texture: DataArrayTexture;
  private uniforms: Record<string, { value: unknown }>;
  private fade = { value: 1 };
  readonly frames: number;
  readonly fps: number;

  constructor(header: VatHeader, positions: Float32Array) {
    const { nx, nz, frames } = header;
    this.frames = frames;
    this.fps = header.fps;
    const tex = new DataArrayTexture(positions, nx, nz, frames);
    tex.format = RGBAFormat;
    tex.type = FloatType;
    tex.magFilter = tex.minFilter = NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    this.texture = tex;

    const count = nx * nz;
    const grid = new Float32Array(count * 2);
    const uv = new Float32Array(count * 2);
    const pos = new Float32Array(count * 3);
    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const i = iz * nx + ix;
        grid[i * 2] = ix; grid[i * 2 + 1] = iz;
        uv[i * 2] = ix / (nx - 1); uv[i * 2 + 1] = iz / (nz - 1);
        pos[i * 3] = positions[i * 4]; pos[i * 3 + 1] = positions[i * 4 + 1]; pos[i * 3 + 2] = positions[i * 4 + 2];
      }
    }
    const index: number[] = [];
    for (let iz = 0; iz < nz - 1; iz++) {
      for (let ix = 0; ix < nx - 1; ix++) {
        const a = iz * nx + ix;
        index.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1);
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('uv', new BufferAttribute(uv, 2));
    geo.setAttribute('aGrid', new BufferAttribute(grid, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    if (geo.boundingSphere) geo.boundingSphere.radius *= 4;

    this.uniforms = {
      uVat: { value: tex },
      uFrame: { value: 0 },
      uFrames: { value: frames },
      uGrid: { value: [nx, nz] },
    };

    const mat = new MeshPhysicalMaterial({
      color: new Color(0xe4e3df), roughness: 0.9, sheen: 0.5, sheenRoughness: 0.65, sheenColor: new Color(0xcfcac0),
      normalMap: weaveNormalMap(), normalScale: new Vector2(0.25, 0.25), side: DoubleSide, transparent: true,
    });
    mat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => this.inject(shader, true);
    mat.customProgramCacheKey = () => 'cloth-vat';

    const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
    depth.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => this.inject(shader, false);
    depth.customProgramCacheKey = () => 'cloth-vat-depth';

    this.mesh = new Mesh(geo, mat);
    this.mesh.customDepthMaterial = depth;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.name = 'Pano';
  }

  private inject(shader: WebGLProgramParametersWithUniforms, withNormals: boolean): void {
    Object.assign(shader.uniforms, this.uniforms, { uFade: this.fade });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
${VAT_GLSL}`)
      .replace('#include <begin_vertex>', `vec3 transformed = vatAt(ivec2(aGrid));`);
    if (withNormals) {
      shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', `
        ivec2 gc = ivec2(aGrid);
        vec3 dx = vatAt(gc + ivec2(1, 0)) - vatAt(gc - ivec2(1, 0));
        vec3 dz = vatAt(gc + ivec2(0, 1)) - vatAt(gc - ivec2(0, 1));
        vec3 objectNormal = normalize(cross(dz, dx));
        #ifdef USE_TANGENT
          vec3 objectTangent = vec3(tangent.xyz);
        #endif`);
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uFade;`);
    // Na cor, o pano some com transparência suave; no mapa de sombra, por pontilhado (invisível ali).
    shader.fragmentShader = withNormals
      ? shader.fragmentShader.replace('#include <opaque_fragment>', `diffuseColor.a *= uFade;\n#include <opaque_fragment>`)
      : shader.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) > uFade) discard;`);
  }

  setFrame(frame: number): void {
    this.uniforms.uFrame.value = Math.max(0, Math.min(this.frames - 1, frame));
  }

  /** Toca a retirada. Perto do fim, o pano (já fora do piano) se desfaz. */
  remove(duration: number): Promise<void> {
    const proxy = { f: 0 };
    return new Promise((resolve) => {
      gsap.to(proxy, {
        f: this.frames - 1, duration, ease: 'none',
        onUpdate: () => {
          this.setFrame(proxy.f);
          const t = proxy.f / (this.frames - 1);
          this.fade.value = t < 0.8 ? 1 : Math.max(0, 1 - (t - 0.8) / 0.2);
        },
        onComplete: () => { this.mesh.visible = false; resolve(); },
      });
    });
  }

  /** Versão calma: o pano se desfaz parado, sem a física. */
  dissolve(duration: number): Promise<void> {
    return new Promise((resolve) => {
      gsap.to(this.fade, { value: 0, duration, ease: 'power1.out', onComplete: () => { this.mesh.visible = false; resolve(); } });
    });
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    const mat = this.mesh.material as MeshPhysicalMaterial;
    mat.normalMap?.dispose();
    mat.dispose();
    this.mesh.customDepthMaterial?.dispose();
    this.texture.dispose();
  }
}

// A partitura aberta na estante: duas páginas desenhadas em Canvas 2D, com os incipits gravados
// em LilyPond. A página da direita é o menu; o realce e a "escrita" das opções acontecem no shader.
import {
  CanvasTexture, Color, Group, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Raycaster, SRGBColorSpace,
  Vector2, Vector4, type Camera, type WebGLProgramParametersWithUniforms, type WebGLRenderer,
} from 'three';
import { asset } from '../app/env';
import { menu, sceneConfig, type MenuEntry, type SectionId } from '../app/config';
import type { Piano } from '../scene/piano';

const PAPER = '#efe7d6';
const INK = '#241c15';
const SECOND_INK = '#7a5424';
const DISPLAY = '"Bodoni Moda Variable", serif';
const UI = '"Jost Variable", sans-serif';

interface PageCanvas { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D; mm: (v: number) => number; }

function makePage(scale: number): PageCanvas {
  const { width, height, pxPerMm } = menu.page;
  const k = pxPerMm * scale;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * k);
  canvas.height = Math.round(height * k);
  const g = canvas.getContext('2d')!;
  return { canvas, g, mm: (v: number) => v * k };
}

/** Papel: base marfim, fibras e um leve amarelado nas bordas. */
function paper({ canvas, g }: PageCanvas): void {
  const w = canvas.width, h = canvas.height;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, w, h);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < w * h * 0.0016; i++) {
    const x = rnd() * w, y = rnd() * h, len = 2 + rnd() * 9, a = rnd() * Math.PI;
    g.strokeStyle = rnd() > 0.5 ? 'rgba(120, 96, 64, 0.05)' : 'rgba(255, 252, 244, 0.08)';
    g.lineWidth = 0.6 + rnd();
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
  }
  const edge = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  edge.addColorStop(0, 'rgba(160, 120, 70, 0)');
  edge.addColorStop(1, 'rgba(150, 112, 62, 0.16)');
  g.fillStyle = edge;
  g.fillRect(0, 0, w, h);
}

/** Texto com espaçamento entre letras desenhado à mão (canvas antigos não têm letterSpacing). */
function tracked(g: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number, align: 'left' | 'center' | 'right'): void {
  const widths = [...text].map((ch) => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1);
  let cx = align === 'left' ? x : align === 'center' ? x - total / 2 : x - total;
  const prev = g.textAlign;
  g.textAlign = 'left';
  [...text].forEach((ch, i) => { g.fillText(ch, cx, y); cx += widths[i] + spacing; });
  g.textAlign = prev;
}

function rule(g: CanvasRenderingContext2D, x0: number, x1: number, y: number, weight: number): void {
  g.fillRect(x0, y - weight / 2, x1 - x0, weight);
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  await img.decode();
  return img;
}

function drawTitlePage(p: PageCanvas): void {
  const { g, mm, canvas } = p;
  paper(p);
  const cx = canvas.width / 2;
  g.fillStyle = INK;
  g.textBaseline = 'alphabetic';
  rule(g, mm(22), mm(188), mm(22), mm(0.8));
  rule(g, mm(22), mm(188), mm(24.4), mm(0.22));

  g.font = `500 ${mm(3.3)}px ${UI}`;
  tracked(g, 'CRICIÚMA · SANTA CATARINA', cx, mm(42), mm(1.1), 'center');

  g.font = `500 ${mm(31)}px ${DISPLAY}`;
  g.textAlign = 'center';
  g.fillText('Diogo', cx, mm(92));
  g.font = `italic 400 ${mm(15)}px ${DISPLAY}`;
  g.fillText('Pianista', cx, mm(112));

  g.fillStyle = SECOND_INK;
  rule(g, cx - mm(28), cx - mm(3), mm(124), mm(0.3));
  rule(g, cx + mm(3), cx + mm(28), mm(124), mm(0.3));
  g.save();
  g.translate(cx, mm(124));
  g.rotate(Math.PI / 4);
  g.fillRect(-mm(1.1), -mm(1.1), mm(2.2), mm(2.2));
  g.restore();

  g.fillStyle = INK;
  g.font = `400 ${mm(5.6)}px ${DISPLAY}`;
  g.fillText('Aulas de piano e teoria musical', cx, mm(143));
  g.fillText('Música para casamentos e eventos', cx, mm(152));

  g.font = `italic 400 ${mm(6.4)}px ${DISPLAY}`;
  g.fillText('“Põe tua alma nisso, toque da maneira', cx, mm(204));
  g.fillText('que sentes a música.”', cx, mm(213.5));
  g.fillStyle = SECOND_INK;
  g.font = `500 ${mm(3.1)}px ${UI}`;
  tracked(g, 'FRÉDÉRIC CHOPIN', cx, mm(224), mm(1), 'center');

  g.fillStyle = INK;
  rule(g, mm(22), mm(188), mm(266), mm(0.22));
  rule(g, mm(22), mm(188), mm(268.4), mm(0.8));
  g.font = `500 ${mm(3.1)}px ${UI}`;
  tracked(g, 'WHATSAPP (48) 99218-3310  ·  @DIOGOPIANO__', cx, mm(279), mm(0.7), 'center');
}

/**
 * Página do menu. Em telas em pé (celular), a página ocupa a largura toda e ainda assim fica pequena:
 * a versão "grande" aumenta títulos e rótulos e estreita os incipits, sem mudar as áreas de toque.
 */
function drawMenuPage(p: PageCanvas, incipits: Map<string, HTMLImageElement>, large: boolean): void {
  const { g, mm, canvas } = p;
  paper(p);
  const L = (menu as typeof menu & { layout: { textColumn: number; incipitX: number; incipitWidth: number; padding: number } }).layout;
  const type = large
    ? { numeral: 9.6, title: 13.5, titleBase: 10.5, label: 6.2, track: 0.55, labelBase: 21, labelStep: 7.8, column: 98, incipitX: 100, incipitWidth: 78, caption: false }
    : { numeral: 8.2, title: 11.5, titleBase: 9, label: 4.3, track: 0.7, labelBase: 18.5, labelStep: 6.2, column: L.textColumn, incipitX: L.incipitX, incipitWidth: L.incipitWidth, caption: true };
  const cx = canvas.width / 2;
  g.fillStyle = INK;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'center';
  g.font = `italic 400 ${mm(6.2)}px ${DISPLAY}`;
  g.fillText('Programa', cx, mm(21));
  rule(g, cx - mm(10), cx + mm(10), mm(25), mm(0.25));

  menu.entries.forEach((e: MenuEntry, i: number) => {
    const [x, y, w, h] = e.box;
    const pad = L.padding;
    g.textAlign = 'left';
    g.fillStyle = SECOND_INK;
    g.font = `italic 500 ${mm(type.numeral)}px ${DISPLAY}`;
    g.fillText(e.numeral, mm(x), mm(y + pad + type.titleBase));
    const numW = g.measureText(e.numeral).width;
    g.fillStyle = INK;
    g.font = `500 ${mm(type.title)}px ${DISPLAY}`;
    g.fillText(e.title, mm(x) + numW + mm(2.4), mm(y + pad + type.titleBase));
    g.font = `500 ${mm(type.label)}px ${UI}`;
    const words = e.label.toUpperCase().split(' ');
    let line = '';
    let ly = y + pad + type.labelBase;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (g.measureText(test).width + test.length * mm(type.track) > mm(type.column) && line) {
        tracked(g, line, mm(x), mm(ly), mm(type.track), 'left');
        line = word;
        ly += type.labelStep;
      } else line = test;
    }
    tracked(g, line, mm(x), mm(ly), mm(type.track), 'left');

    if (type.caption) {
      g.font = `italic 400 ${mm(3.7)}px ${DISPLAY}`;
      g.fillStyle = 'rgba(36, 28, 21, 0.72)';
      g.fillText(e.caption, mm(x), mm(y + h - pad));
    }

    const img = incipits.get(e.incipit);
    if (img) {
      const maxW = mm(Math.min(type.incipitWidth, w - type.incipitX));
      const maxH = mm(h - pad * 2);
      const ratio = img.naturalWidth / img.naturalHeight;
      let dw = maxW, dh = maxW / ratio;
      if (dh > maxH) { dh = maxH; dw = maxH * ratio; }
      g.drawImage(img, mm(x + type.incipitX), mm(y) + (mm(h) - dh) / 2, dw, dh);
    }

    if (i < menu.entries.length - 1) {
      g.fillStyle = 'rgba(36, 28, 21, 0.35)';
      rule(g, mm(x), mm(x + w), mm(y + h + 2), mm(0.2));
    }
  });

  g.textAlign = 'center';
  g.fillStyle = 'rgba(36, 28, 21, 0.7)';
  g.font = `500 ${mm(large ? 3.6 : 2.9)}px ${UI}`;
  tracked(g, 'TOQUE UM MOVIMENTO PARA ABRIR', cx, mm(285), mm(0.8), 'center');
}

function pageGeometry(bow: number): PlaneGeometry {
  const { pageWidth, pageHeight } = sceneConfig.score;
  const geo = new PlaneGeometry(pageWidth, pageHeight, 24, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / pageWidth + 0.5;
    pos.setZ(i, Math.sin(Math.PI * u) * bow);
  }
  geo.computeVertexNormals();
  return geo;
}

export class Score {
  readonly group = new Group();
  readonly menuPage: Mesh;
  readonly titlePage: Mesh;
  private uniforms = {
    uHoverBox: { value: new Vector4(0, 0, 0, 0) },
    uHover: { value: 0 },
    uPulse: { value: 0 },
    uReveal: { value: 0 },
    uPaper: { value: new Color(PAPER) },
    uHoverInk: { value: new Color('#7a4f1c') },
  };
  private raycaster = new Raycaster();
  private ndc = new Vector2();
  private large = false;

  private constructor(menuPage: Mesh, titlePage: Mesh, private menuCanvas: PageCanvas, private incipits: Map<string, HTMLImageElement>) {
    this.menuPage = menuPage;
    this.titlePage = titlePage;
    this.group.add(menuPage, titlePage);
  }

  /** Troca a página do menu para a versão de letras grandes (telas em pé) e de volta. */
  setLargeType(large: boolean): void {
    if (large === this.large) return;
    this.large = large;
    drawMenuPage(this.menuCanvas, this.incipits, large);
    const map = (this.menuPage.material as MeshStandardMaterial).map;
    if (map) map.needsUpdate = true;
  }

  static async create(piano: Piano, renderer: WebGLRenderer, texScale: number, large: boolean): Promise<Score> {
    await Promise.all([
      document.fonts.load(`500 40px ${DISPLAY}`),
      document.fonts.load(`italic 400 40px ${DISPLAY}`),
      document.fonts.load(`500 40px ${UI}`),
    ]);
    const incipits = new Map<string, HTMLImageElement>();
    await Promise.all(menu.entries.map(async (e) => incipits.set(e.incipit, await loadImage(asset(e.incipit)))));

    const right = makePage(texScale);
    drawMenuPage(right, incipits, large);
    const left = makePage(texScale);
    drawTitlePage(left);

    const aniso = renderer.capabilities.getMaxAnisotropy();
    const texture = (p: PageCanvas) => {
      const t = new CanvasTexture(p.canvas);
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = Math.min(8, aniso);
      return t;
    };

    const geo = pageGeometry(sceneConfig.score.bow);
    const menuMat = new MeshStandardMaterial({ map: texture(right), roughness: 0.9, metalness: 0, envMapIntensity: 0.35 });
    const titleMat = new MeshStandardMaterial({ map: texture(left), roughness: 0.9, metalness: 0, envMapIntensity: 0.35 });
    const score = new Score(new Mesh(geo, menuMat), new Mesh(geo, titleMat), right, incipits);
    score.large = large;
    score.patch(menuMat, true);
    score.patch(titleMat, false);
    score.place(piano);
    score.menuPage.receiveShadow = score.titlePage.receiveShadow = true;
    score.menuPage.castShadow = score.titlePage.castShadow = true;
    return score;
  }

  /** Realce de luz no movimento sob o ponteiro e a escrita das opções na chegada. */
  private patch(mat: MeshStandardMaterial, interactive: boolean): void {
    mat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform vec4 uHoverBox; uniform float uHover; uniform float uPulse; uniform float uReveal;
          uniform vec3 uPaper; uniform vec3 uHoverInk;
          float scoreHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          {
            vec2 uvp = vMapUv;
            float paperLum = dot(uPaper, vec3(0.2126, 0.7152, 0.0722));
            float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
            float ink = 1.0 - smoothstep(0.2, 0.85, lum / paperLum);
            ${interactive ? `
            float sweep = uvp.x * 0.85 + (1.0 - uvp.y) * 0.3 + (scoreHash(floor(uvp * 900.0)) - 0.5) * 0.012;
            float shown = smoothstep(sweep - 0.05, sweep, uReveal * 1.2);
            diffuseColor.rgb = mix(uPaper, diffuseColor.rgb, shown);
            vec2 c = (uHoverBox.xy + uHoverBox.zw) * 0.5;
            vec2 hs = (uHoverBox.zw - uHoverBox.xy) * 0.5;
            vec2 d = abs(uvp - c) - hs;
            float dist = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
            float glow = 1.0 - smoothstep(-0.02, 0.035, dist);
            diffuseColor.rgb = mix(diffuseColor.rgb, uHoverInk, ink * shown * glow * uHover * 0.9);
            diffuseColor.rgb *= 1.0 + glow * (uHover * 0.07 + uPulse * 0.16);` : ''}
          }`);
    };
    mat.customProgramCacheKey = () => (interactive ? 'score-menu' : 'score-title');
  }

  private place(piano: Piano): void {
    const { pageWidth, pageHeight, gutter, standOffset } = sceneConfig.score;
    const face = piano.standFace;
    const x = face.up.clone().cross(face.normal).normalize();
    const basis = new Matrix4().makeBasis(x, face.up, face.normal);
    const center = face.center.clone().addScaledVector(face.up, 0.025 + pageHeight / 2).addScaledVector(face.normal, standOffset);
    for (const [mesh, side] of [[this.menuPage, 1], [this.titlePage, -1]] as const) {
      mesh.position.copy(center).addScaledVector(x, side * (pageWidth / 2 + gutter / 2));
      mesh.quaternion.setFromRotationMatrix(basis);
    }
  }

  /** Converte um ponto da tela num movimento do menu (ou null). */
  pick(clientX: number, clientY: number, camera: Camera, width: number, height: number): SectionId | null {
    this.ndc.set((clientX / width) * 2 - 1, -(clientY / height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, camera);
    const hit = this.raycaster.intersectObject(this.menuPage, false)[0];
    if (!hit?.uv) return null;
    const xmm = hit.uv.x * menu.page.width;
    const ymm = (1 - hit.uv.y) * menu.page.height;
    const entry = menu.entries.find((e) => xmm >= e.box[0] && xmm <= e.box[0] + e.box[2] && ymm >= e.box[1] && ymm <= e.box[1] + e.box[3]);
    return entry?.id ?? null;
  }

  setHoverBox(id: SectionId | null): void {
    const e = menu.entries.find((m) => m.id === id);
    if (!e) return;
    const { width, height } = menu.page;
    const [x, y, w, h] = e.box;
    this.uniforms.uHoverBox.value.set(x / width, 1 - (y + h) / height, (x + w) / width, 1 - y / height);
  }

  get hover() { return this.uniforms.uHover; }
  get pulse() { return this.uniforms.uPulse; }
  get reveal() { return this.uniforms.uReveal; }
}

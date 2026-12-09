// Renderer, câmera, pós-processamento e laço de desenho (um único laço, o do GSAP).
import {
  ACESFilmicToneMapping, Color, FogExp2, HalfFloatType, NoToneMapping, PCFShadowMap,
  PerspectiveCamera, Scene, SRGBColorSpace, Timer, WebGLRenderer,
} from 'three';
import {
  BlendFunction, BloomEffect, EffectComposer, EffectPass, NoiseEffect, RenderPass,
  ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from 'postprocessing';
import { gsap } from 'gsap';
import { sceneConfig, type QualityProfile } from '../app/config';

export type Ticker = (dt: number, elapsed: number) => void;

export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(30, 1, 0.05, 80);
  private composer: EffectComposer | null = null;
  private tickers = new Set<Ticker>();
  private timer = new Timer();
  private resizeHandlers = new Set<(w: number, h: number) => void>();
  private onFrame: ((dtMs: number) => void) | null = null;
  width = 1;
  height = 1;

  constructor(readonly canvas: HTMLCanvasElement, public quality: QualityProfile) {
    this.renderer = new WebGLRenderer({
      canvas, antialias: !quality.post, alpha: false, powerPreference: 'high-performance', stencil: false,
    });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.shadowMap.enabled = quality.shadowMapSize > 0;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.toneMappingExposure = sceneConfig.exposure;
    const fog = sceneConfig.fog;
    this.scene.background = new Color(fog.color);
    this.scene.fog = new FogExp2(fog.color, fog.density);
    this.applyQuality(quality);
    this.resize();
    window.addEventListener('resize', () => this.resize(), { passive: true });
    this.timer.connect(document);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) gsap.ticker.sleep(); else gsap.ticker.wake();
    });
  }

  applyQuality(quality: QualityProfile): void {
    this.quality = quality;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.dprMax));
    this.composer?.dispose();
    this.composer = null;
    if (quality.post) {
      this.renderer.toneMapping = NoToneMapping;
      const composer = new EffectComposer(this.renderer, {
        frameBufferType: HalfFloatType,
        multisampling: Math.min(4, this.renderer.capabilities.maxSamples),
      });
      composer.addPass(new RenderPass(this.scene, this.camera));
      const effects = [];
      if (quality.bloom) {
        effects.push(new BloomEffect({ luminanceThreshold: 0.92, luminanceSmoothing: 0.25, intensity: 0.32, mipmapBlur: true, radius: 0.72 }));
      }
      effects.push(new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }));
      effects.push(new VignetteEffect({ offset: 0.32, darkness: 0.62 }));
      const grain = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: true });
      grain.blendMode.opacity.value = 0.045;
      effects.push(grain);
      composer.addPass(new EffectPass(this.camera, ...effects));
      this.composer = composer;
    } else {
      this.renderer.toneMapping = ACESFilmicToneMapping;
    }
    this.resize();
  }

  onResize(fn: (w: number, h: number) => void): void { this.resizeHandlers.add(fn); }
  add(fn: Ticker): () => void { this.tickers.add(fn); return () => this.tickers.delete(fn); }
  setFrameObserver(fn: (dtMs: number) => void): void { this.onFrame = fn; }

  get aspect(): number { return this.width / this.height; }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.resizeHandlers.forEach((fn) => fn(w, h));
  }

  start(): void {
    gsap.ticker.lagSmoothing(500, 33);
    gsap.ticker.add(this.frame);
  }

  private frame = (): void => {
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 1 / 15);
    const elapsed = this.timer.getElapsed();
    this.onFrame?.(dt * 1000);
    this.tickers.forEach((fn) => fn(dt, elapsed));
    this.renderNow(dt);
  };

  renderNow(dt = 0): void {
    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
  }
}

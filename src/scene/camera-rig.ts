// Câmera: poses de configuração, transições com arco, respiração e um leve paralaxe do ponteiro.
import { MathUtils, Vector2, Vector3, type PerspectiveCamera } from 'three';
import { gsap } from 'gsap';
import type { Pose, Vec3 } from '../app/config';

export interface LivePose { position: Vector3; target: Vector3; fov: number; shift: number; shiftY: number; }

const toV = (a: Vec3) => new Vector3(a[0], a[1], a[2]);
export const poseToLive = (p: Pose): LivePose => ({ position: toV(p.position), target: toV(p.target), fov: p.fov, shift: p.shift, shiftY: p.shiftY ?? 0 });

export class CameraRig {
  readonly live: LivePose = { position: new Vector3(0, 2, 6), target: new Vector3(), fov: 30, shift: 0, shiftY: 0 };
  breathAmplitude = 0;
  breathPeriod = 7.5;
  parallaxStrength = 0;
  private parallax = new Vector2();
  private parallaxGoal = new Vector2();
  private tween: gsap.core.Tween | null = null;
  // Velocidade da pose (unidades por segundo), medida quadro a quadro: uma viagem que interrompe outra
  // sai com ela, em vez de parar e arrancar de novo.
  private readonly velocity = { position: new Vector3(), target: new Vector3() };
  private readonly previous = { position: new Vector3(), target: new Vector3(), valid: false };
  private right = new Vector3();
  private up = new Vector3();
  private forward = new Vector3();
  private viewW = 1;
  private viewH = 1;

  constructor(private camera: PerspectiveCamera) {}

  set(p: LivePose): void {
    this.kill();
    this.live.position.copy(p.position);
    this.live.target.copy(p.target);
    this.live.fov = p.fov;
    this.live.shift = p.shift;
    this.live.shiftY = p.shiftY;
    this.previous.valid = false;
    this.velocity.position.set(0, 0, 0);
    this.velocity.target.set(0, 0, 0);
  }

  kill(): void { this.tween?.kill(); this.tween = null; }

  /**
   * Leva a câmera até uma pose. O caminho faz um arco para cima (não atravessa o piano)
   * e o alvo chega um pouco antes da posição, como um operador de grua.
   */
  moveTo(p: LivePose, duration: number, ease = 'power2.inOut', lift = 0.18): Promise<void> {
    // Interrompendo outra viagem, a curva sai na direção e na velocidade que a câmera já tem e desacelera
    // até a pose. Com power2.out (derivada 2 no início), o ponto de controle fica a v·duração/4.
    const carry = this.tween !== null && this.velocity.position.lengthSq() > 1e-6;
    this.kill();
    const from: LivePose = { position: this.live.position.clone(), target: this.live.target.clone(), fov: this.live.fov, shift: this.live.shift, shiftY: this.live.shiftY };
    const distance = from.position.distanceTo(p.position);
    let control: Vector3;
    let targetControl: Vector3 | null = null;
    if (carry) {
      control = from.position.clone().addScaledVector(this.velocity.position, duration / 4);
      targetControl = from.target.clone().addScaledVector(this.velocity.target, duration / 4);
    } else {
      control = from.position.clone().lerp(p.position, 0.5);
      control.y += distance * lift;
    }
    const proxy = { t: 0 };
    return new Promise((resolve) => {
      if (duration <= 0) { this.set(p); resolve(); return; }
      this.tween = gsap.to(proxy, {
        t: 1, duration, ease: carry ? 'power2.out' : ease,
        onUpdate: () => {
          const t = proxy.t;
          const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
          this.live.position.set(
            a * from.position.x + b * control.x + c * p.position.x,
            a * from.position.y + b * control.y + c * p.position.y,
            a * from.position.z + b * control.z + c * p.position.z,
          );
          if (targetControl) {
            // o mesmo arco por cima do piano, com inclinação zero no começo para não quebrar a velocidade
            this.live.position.y += 0.5 * distance * lift * Math.sin(Math.PI * t) ** 2;
            this.live.target.set(
              a * from.target.x + b * targetControl.x + c * p.target.x,
              a * from.target.y + b * targetControl.y + c * p.target.y,
              a * from.target.z + b * targetControl.z + c * p.target.z,
            );
          } else {
            const tt = Math.min(1, t * 1.12);
            this.live.target.lerpVectors(from.target, p.target, tt);
          }
          this.live.fov = MathUtils.lerp(from.fov, p.fov, t);
          this.live.shift = MathUtils.lerp(from.shift, p.shift, t);
          this.live.shiftY = MathUtils.lerp(from.shiftY, p.shiftY, t);
        },
        onComplete: () => { this.tween = null; resolve(); },
        onInterrupt: () => resolve(),
      });
    });
  }

  /** Ponteiro em coordenadas normalizadas (-1 a 1). */
  setPointer(x: number, y: number): void { this.parallaxGoal.set(x, y); }

  /** Tamanho da tela em pixels CSS, para o deslocamento de lente. */
  setViewport(width: number, height: number): void { this.viewW = width; this.viewH = height; }

  update(dt: number, elapsed: number): void {
    if (dt > 0) {
      if (this.previous.valid) {
        this.velocity.position.subVectors(this.live.position, this.previous.position).divideScalar(dt);
        this.velocity.target.subVectors(this.live.target, this.previous.target).divideScalar(dt);
      }
      this.previous.position.copy(this.live.position);
      this.previous.target.copy(this.live.target);
      this.previous.valid = true;
    }
    this.parallax.lerp(this.parallaxGoal, 1 - Math.exp(-dt * 2.5));
    const cam = this.camera;
    cam.position.copy(this.live.position);
    this.forward.subVectors(this.live.target, this.live.position).normalize();
    this.right.crossVectors(this.forward, cam.up).normalize();
    this.up.crossVectors(this.right, this.forward).normalize();
    const w = (elapsed / this.breathPeriod) * Math.PI * 2;
    const breathX = Math.sin(w) * this.breathAmplitude;
    const breathY = Math.sin(w * 0.5 + 1.3) * this.breathAmplitude * 0.6;
    cam.position
      .addScaledVector(this.right, breathX + this.parallax.x * this.parallaxStrength)
      .addScaledVector(this.up, breathY + this.parallax.y * this.parallaxStrength * 0.6);
    cam.lookAt(this.live.target);
    cam.fov = this.live.fov;
    // Desloca o enquadramento (o alvo vai para a esquerda/direita ou para cima) sem girar a câmera:
    // assim o assunto fica na parte da tela que os painéis não cobrem.
    const vw = this.viewW, vh = this.viewH;
    cam.setViewOffset(vw, vh, -this.live.shift * vw * 0.5, this.live.shiftY * vh * 0.5, vw, vh);
    cam.updateProjectionMatrix();
  }
}

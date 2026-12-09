// Configuração tipada: poses, tempos, menu e cena vivem em config/*.json.
import posesJson from '../../config/camera-poses.json';
import timingsJson from '../../config/timings.json';
import menuJson from '../../config/menu.json';
import sceneJson from '../../config/scene.json';

export type Vec3 = [number, number, number];

export interface Pose {
  position: Vec3;
  target: Vec3;
  fov: number;
  /** Posição horizontal do alvo na tela, de -1 (esquerda) a 1 (direita). */
  shift: number;
}

export interface ResponsivePose {
  landscape: Pose;
  portrait: Pose;
}

export type PoseName = 'intro' | 'menu' | 'sobre' | 'aulas' | 'eventos' | 'contato';

export interface MenuEntry {
  id: SectionId;
  numeral: string;
  title: string;
  label: string;
  incipit: string;
  caption: string;
  /** x, y, largura, altura em mm, origem no canto superior esquerdo da página. */
  box: [number, number, number, number];
}

export type SectionId = 'sobre' | 'aulas' | 'eventos' | 'contato';

export interface QualityProfile {
  dprMax: number;
  shadowMapSize: number;
  post: boolean;
  bloom: boolean;
  interior: boolean;
  particles: number;
  pageTexScale: number;
}

export type QualityTier = 'high' | 'medium' | 'low';

export const poses = posesJson as unknown as Record<PoseName, ResponsivePose> & {
  reveal: { center: Vec3; fov: number; portraitFov: number };
  materialization: { center: Vec3; height: number; yaw: number; depthJitter: number };
};

export const timings = timingsJson;
export const menu = menuJson as unknown as {
  page: { width: number; height: number; pxPerMm: number };
  entries: MenuEntry[];
};
export const sceneConfig = sceneJson as unknown as typeof sceneJson & {
  quality: Record<QualityTier, QualityProfile>;
};

export function poseFor(name: PoseName, aspect: number): Pose {
  const p = poses[name];
  return aspect < 0.85 ? p.portrait : p.landscape;
}

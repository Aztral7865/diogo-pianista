// Ferramentas de ajuste (carregadas só com ?debug=...). Nada disto entra no fluxo normal do site.
//   ?debug=calib  Calibração do "Sobre mim": foto original sobreposta, posição e escala do recorte, pose da câmera.
//   ?debug=cam    Câmera livre por pose: ajusta posição, alvo, fov e deslocamento e exporta o JSON.
import GUI from 'lil-gui';
import { poses, poseFor, type PoseName, type Vec3 } from '../app/config';
import { asset } from '../app/env';
import type { StateMachine } from '../app/state';
import type { Materialization } from '../materialization/materialize';
import { poseToLive, type CameraRig } from '../scene/camera-rig';
import type { Piano } from '../scene/piano';
import type { Stage } from '../scene/stage';

interface DebugContext { stage: Stage; rig: CameraRig; materialization: Materialization; piano: Piano; machine: StateMachine; }

function exportJson(name: string, data: unknown): void {
  const text = JSON.stringify(data, null, 2);
  void navigator.clipboard?.writeText(text).catch(() => undefined);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

function overlayPhoto(): { el: HTMLImageElement; state: { opacity: number; visible: boolean } } {
  const el = document.createElement('img');
  el.src = asset('img/diogo-estudio-1600.webp');
  el.alt = '';
  Object.assign(el.style, {
    position: 'fixed', inset: '0', width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none',
    zIndex: '4', opacity: '0.45', mixBlendMode: 'normal',
  });
  document.body.append(el);
  el.style.display = 'none';
  return { el, state: { opacity: 0.45, visible: false } };
}

function poseFolder(gui: GUI, ctx: DebugContext, name: PoseName) {
  const orientation = ctx.stage.aspect < 0.85 ? 'portrait' : 'landscape';
  const p = poses[name][orientation];
  const live = { px: p.position[0], py: p.position[1], pz: p.position[2], tx: p.target[0], ty: p.target[1], tz: p.target[2], fov: p.fov, shift: p.shift };
  const apply = () => {
    p.position = [live.px, live.py, live.pz];
    p.target = [live.tx, live.ty, live.tz];
    p.fov = live.fov;
    p.shift = live.shift;
    ctx.rig.set(poseToLive(poseFor(name, ctx.stage.aspect)));
  };
  const f = gui.addFolder(`Câmera: ${name} (${orientation})`);
  f.add(live, 'px', -8, 8, 0.01).name('posição x').onChange(apply);
  f.add(live, 'py', 0, 6, 0.01).name('posição y').onChange(apply);
  f.add(live, 'pz', -8, 8, 0.01).name('posição z').onChange(apply);
  f.add(live, 'tx', -3, 3, 0.005).name('alvo x').onChange(apply);
  f.add(live, 'ty', 0, 2.5, 0.005).name('alvo y').onChange(apply);
  f.add(live, 'tz', -3, 3, 0.005).name('alvo z').onChange(apply);
  f.add(live, 'fov', 12, 70, 0.1).onChange(apply);
  f.add(live, 'shift', -0.8, 0.8, 0.01).name('deslocamento').onChange(apply);
  apply();
  return f;
}

export function startDebug(mode: string, ctx: DebugContext): void {
  const gui = new GUI({ title: mode === 'calib' ? 'Calibração: Sobre mim' : 'Câmera' });

  if (mode === 'calib') {
    const m = poses.materialization;
    const live = { x: m.center[0], y: m.center[1], z: m.center[2], height: m.height, yaw: m.yaw };
    const apply = () => {
      m.center = [live.x, live.y, live.z] as Vec3;
      m.height = live.height;
      m.yaw = live.yaw;
      ctx.materialization.syncFromConfig();
    };
    void ctx.machine.go('sobre').then(() => ctx.materialization.faceTowards(poseToLive(poseFor('sobre', ctx.stage.aspect)).position));
    const photo = overlayPhoto();
    const fp = gui.addFolder('Foto original sobreposta');
    fp.add(photo.state, 'visible').name('mostrar').onChange((v: boolean) => { photo.el.style.display = v ? '' : 'none'; });
    fp.add(photo.state, 'opacity', 0, 1, 0.01).name('opacidade').onChange((v: number) => { photo.el.style.opacity = String(v); });
    const fm = gui.addFolder('Recorte do Diogo');
    fm.add(live, 'x', -2, 2, 0.005).onChange(apply);
    fm.add(live, 'y', 0.4, 1.8, 0.005).name('y (centro)').onChange(apply);
    fm.add(live, 'z', -1, 3.5, 0.005).onChange(apply);
    fm.add(live, 'height', 0.9, 2.0, 0.005).name('altura').onChange(apply);
    fm.add(live, 'yaw', -45, 45, 0.5).name('giro (ajuste)').onChange(apply);
    poseFolder(gui, ctx, 'sobre');
    gui.add({ exportar: () => exportJson('camera-poses.json', poses) }, 'exportar').name('Exportar camera-poses.json');
    return;
  }

  const state = { pose: 'menu' as PoseName };
  let folder = poseFolder(gui, ctx, state.pose);
  gui.add(state, 'pose', ['intro', 'menu', 'sobre', 'aulas', 'eventos', 'contato']).name('pose').onChange((name: PoseName) => {
    folder.destroy();
    folder = poseFolder(gui, ctx, name);
  });
  gui.add({ exportar: () => exportJson('camera-poses.json', poses) }, 'exportar').name('Exportar camera-poses.json');
  gui.add({ lid: 0 }, 'lid', 0, 1, 0.01).name('tampa').onChange((v: number) => ctx.piano.setLid(v));
}

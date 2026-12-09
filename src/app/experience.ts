// Orquestra a experiência 3D: carregamento, máquina de estados, câmera, menu e seções.
import { MathUtils, PointLight, SRGBColorSpace, Texture, Vector3 } from 'three';
import { gsap } from 'gsap';
import { Stage } from '../scene/stage';
import { buildReflectionEnvironment, Studio } from '../scene/environment';
import { Piano, KEY_COUNT } from '../scene/piano';
import { Cloth, decodeVat } from '../scene/cloth';
import { CameraRig, poseToLive, type LivePose } from '../scene/camera-rig';
import { Score } from '../menu/score';
import { Materialization, type MaterializeMode } from '../materialization/materialize';
import { fetchWithProgress, LoaderView, Progress } from './loading';
import { detectTier, FrameBudget, lowerTier, profileOf } from './quality';
import { menu, poseFor, poses, PORTRAIT_BELOW, timings, type PoseName, type SectionId, type Vec3 } from './config';
import { StateMachine, isSection, type StateName } from './state';
import { announce, asset, debugMode, isCoarsePointer, params, reducedMotion, root } from './env';
import { closePanels, initPanels, openPanel, setInert } from '../ui/panels';

const SECTION_TITLES: Record<SectionId, string> = {
  sobre: 'Prelúdio, sobre mim', aulas: 'Estudos, aulas de piano e teoria', eventos: 'Noturno, casamentos e eventos', contato: 'Coda, contato',
};

async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

export async function startExperience(): Promise<void> {
  const canvas = document.getElementById('palco') as HTMLCanvasElement;
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) throw new Error('WebGL2 indisponível');
  let tier = detectTier(probe);
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  const quality = profileOf(tier);
  root.dataset.quality = tier;

  const stage = new Stage(canvas, quality);
  stage.scene.environment = buildReflectionEnvironment(stage.renderer);
  stage.scene.environmentIntensity = 0.9;
  const studio = new Studio(stage.scene, quality);
  const rig = new CameraRig(stage.camera);
  const view = new LoaderView();
  const progress = new Progress((f) => view.set(f));
  const pianoProgress = progress.track('piano', 64);
  const clothProgress = progress.track('pano', 22);
  const restProgress = progress.track('resto', 14);

  const [pianoBuffer, clothBuffer, cutoutImage] = await Promise.all([
    fetchWithProgress(asset('models/piano.glb'), pianoProgress),
    fetchWithProgress(asset('cloth/pano.vat'), clothProgress),
    loadImage(asset('img/diogo-estudio-recorte.webp')),
    document.fonts.ready,
  ]);

  const piano = new Piano(quality);
  await piano.load(pianoBuffer);
  stage.scene.add(piano.root);
  restProgress(0.35);

  const score = await Score.create(piano, stage.renderer, quality.pageTexScale, stage.aspect < PORTRAIT_BELOW);
  stage.scene.add(score.group);
  restProgress(0.6);

  const vat = await decodeVat(clothBuffer);
  const cloth = new Cloth(vat.header, vat.positions);
  stage.scene.add(cloth.mesh);
  restProgress(0.8);

  const cutoutTexture = new Texture(cutoutImage);
  cutoutTexture.colorSpace = SRGBColorSpace;
  cutoutTexture.needsUpdate = true;
  const mode: MaterializeMode = params.get('sobre') === 'feixe' ? 'feixe' : 'particulas';
  const materialization = new Materialization(cutoutTexture, cutoutImage, quality.particles, mode);
  stage.scene.add(materialization.group);

  const interiorLight = new PointLight(0xffc887, 0, 3.2, 2);
  interiorLight.position.set(0.1, 1.05, -0.3);
  stage.scene.add(interiorLight);

  // ---------- teclas ----------
  const keyTweens = new Map<number, gsap.core.Tween>();
  let keysDirty = false;
  const pressKey = (i: number, down: boolean, slow = false) => {
    if (i < 0 || i >= KEY_COUNT) return;
    keyTweens.get(i)?.kill();
    const proxy = { v: piano.keyState[i] };
    keyTweens.set(i, gsap.to(proxy, {
      v: down ? 1 : 0,
      duration: down ? timings.keyPress * (slow ? 2 : 1) : timings.keyRelease,
      ease: down ? 'power2.out' : 'power2.inOut',
      onUpdate: () => { piano.keyState[i] = proxy.v; keysDirty = true; },
    }));
  };
  let arpeggio: gsap.core.Timeline | null = null;
  const playArpeggio = () => {
    if (reducedMotion()) return;
    arpeggio?.kill();
    const notes = [27, 31, 34, 39, 43, 46, 51, 46, 43, 39, 34, 31];
    arpeggio = gsap.timeline({ repeat: -1, repeatDelay: 1.1 });
    notes.forEach((k, n) => {
      arpeggio!.call(() => pressKey(k, true, true), [], n * 0.2);
      arpeggio!.call(() => pressKey(k, false), [], n * 0.2 + 0.42);
    });
  };
  const stopArpeggio = () => {
    arpeggio?.kill();
    arpeggio = null;
    for (let i = 0; i < KEY_COUNT; i++) if (piano.keyState[i] > 0) pressKey(i, false);
  };

  // ---------- poses ----------
  const pose = (name: PoseName): LivePose => poseToLive(poseFor(name, stage.aspect));
  const keysCenter = () => piano.parts.Keys.getWorldPosition(new Vector3());

  const veil = document.querySelector<HTMLElement>('.stage-veil')!;
  // Corte com véu (movimento reduzido). Se um pedido novo chegar no meio, este corte não troca mais
  // a pose, e o véu do corte seguinte continua de onde este parou (overwrite).
  const cutTo = async (p: LivePose, signal?: AbortSignal, during?: () => void) => {
    await gsap.to(veil, { opacity: 1, duration: 0.22, ease: 'power1.in', overwrite: true });
    if (!signal?.aborted) { rig.set(p); during?.(); }
    await gsap.to(veil, { opacity: 0, duration: timings.reducedMotionFade, ease: 'power1.out', overwrite: true });
  };
  /** Espera uma etapa da transição, mas solta na hora em que ela é abandonada por um pedido novo. */
  const step = (work: PromiseLike<unknown>, signal: AbortSignal): Promise<void> => new Promise((resolve) => {
    if (signal.aborted) { resolve(); return; }
    signal.addEventListener('abort', () => resolve(), { once: true });
    Promise.resolve(work).then(() => resolve(), () => resolve());
  });
  const wait = (seconds: number) => new Promise<void>((resolve) => { gsap.delayedCall(seconds, resolve); });

  // ---------- revelação: pano, 360° em velocidade constante e chegada à estante ----------
  let revealTween: gsap.core.Tween | null = null;
  let finishReveal: (() => void) | null = null;
  const skipButton = document.querySelector<HTMLButtonElement>('[data-action="skip-reveal"]')!;

  const revealToMenu = (): Promise<void> => new Promise((resolve) => {
    const start = pose('intro');
    const end = pose('menu');
    const center = new Vector3().fromArray(poses.reveal.center as Vec3);
    const rel0 = start.position.clone().sub(center);
    const relM = end.position.clone().sub(center);
    const yaw0 = Math.atan2(rel0.x, rel0.z) * MathUtils.RAD2DEG;
    const yawM = Math.atan2(relM.x, relM.z) * MathUtils.RAD2DEG;
    const delta = (((yawM - yaw0) % 360) + 360) % 360 || 360;
    const R0 = Math.hypot(rel0.x, rel0.z), RM = Math.hypot(relM.x, relM.z);
    const w = timings.orbitDegreesPerSecond, ramp = timings.orbitRampIn, approach = timings.approach;
    const orbitEnd = ramp + (360 - (w * ramp) / 2) / w;
    const total = orbitEnd + approach;
    const k = Math.max(1.2, (w * approach) / delta);
    let wrote = false;
    const proxy = { t: 0 };
    finishReveal = () => {
      revealTween?.kill();
      rig.set(end);
      score.reveal.value = 1;
      cloth.mesh.visible = false;
      finishReveal = null;
      resolve();
    };
    revealTween = gsap.to(proxy, {
      t: total, duration: total, ease: 'none',
      onUpdate: () => {
        const t = proxy.t;
        let yaw: number, s = 0;
        if (t < ramp) yaw = yaw0 + (w * t * t) / (2 * ramp);
        else if (t < orbitEnd) yaw = yaw0 + (w * ramp) / 2 + w * (t - ramp);
        else {
          const tau = (t - orbitEnd) / approach;
          yaw = yaw0 + 360 + delta - delta * Math.pow(1 - tau, k);
          s = tau * tau * tau * (tau * (tau * 6 - 15) + 10);
          if (!wrote && tau > 0.5) { wrote = true; gsap.to(score.reveal, { value: 1, duration: 1.3, ease: 'power1.inOut' }); }
        }
        const r = MathUtils.lerp(R0, RM, s);
        const y = MathUtils.lerp(start.position.y, end.position.y, s);
        const a = yaw * MathUtils.DEG2RAD;
        rig.live.position.set(center.x + Math.sin(a) * r, y, center.z + Math.cos(a) * r);
        rig.live.target.lerpVectors(start.target, end.target, s);
        rig.live.fov = MathUtils.lerp(start.fov, end.fov, s);
        rig.live.shift = MathUtils.lerp(start.shift, end.shift, s);
        rig.live.shiftY = MathUtils.lerp(start.shiftY, end.shiftY, s);
      },
      onComplete: () => { finishReveal = null; resolve(); },
    });
  });

  // ---------- menu ----------
  let hovered: SectionId | null = null;
  const hint = document.querySelector<HTMLElement>('[data-hint-focus]');
  const hintDefault = hint?.textContent ?? '';
  const setHover = (id: SectionId | null) => {
    if (id === hovered) return;
    hovered = id;
    const entry = menu.entries.find((e) => e.id === id);
    if (entry) {
      score.setHoverBox(entry.id);
      gsap.to(score.hover, { value: 1, duration: 0.28, ease: 'power2.out', overwrite: true });
    } else {
      gsap.to(score.hover, { value: 0, duration: 0.35, ease: 'power2.out', overwrite: true });
    }
    if (hint) hint.textContent = entry ? `${entry.numeral} ${entry.title} · ${entry.label}` : hintDefault;
    canvas.style.cursor = entry ? 'pointer' : '';
  };

  // ---------- seções ----------
  let lid = { v: 0 };
  const enterSection = async (id: SectionId, calm: boolean) => {
    if (id === 'sobre') {
      materialization.faceTowards(pose('sobre').position);
      const done = materialization.play(timings.materialize, stage.renderer.getPixelRatio(), keysCenter(), calm);
      // o painel entra quando a foto começa a se formar; as partículas terminam ao lado dele
      await Promise.race([done, wait(timings.sobrePanelAt)]);
    }
    if (id === 'aulas') playArpeggio();
  };
  const exitSection = async (id: SectionId, calm: boolean) => {
    if (id === 'sobre') await materialization.vanish(calm ? 0.2 : 0.7);
    if (id === 'aulas') stopArpeggio();
    if (id === 'eventos') {
      gsap.to(interiorLight, { intensity: 0, duration: 0.6, overwrite: 'auto' });
      await gsap.to(lid, { v: 0, duration: calm ? 0.01 : timings.lidOpen * 0.8, ease: 'power2.inOut', overwrite: 'auto', onUpdate: () => piano.setLid(lid.v) });
    }
    if (id === 'contato') gsap.to(studio, { beamStrength: 0.05, duration: 1, overwrite: 'auto' });
  };
  const sectionCameraExtras = (id: SectionId, calm: boolean) => {
    if (id === 'eventos' && piano.interiorEnabled) {
      gsap.to(lid, { v: 1, duration: calm ? 0.01 : timings.lidOpen, ease: 'power2.inOut', overwrite: 'auto', onUpdate: () => piano.setLid(lid.v) });
      gsap.to(interiorLight, { intensity: 6, duration: 1.6, delay: calm ? 0 : 0.6, overwrite: 'auto' });
    }
    if (id === 'contato') gsap.to(studio, { beamStrength: 0.08, duration: 1.4, overwrite: 'auto' });
  };

  // A tela mudou de tamanho durante uma viagem (o celular girou): a pose de chegada foi calculada para
  // o tamanho antigo, então a câmera se reenquadra quando a viagem termina.
  let poseStale = false;
  const settlePose = (name: PoseName) => {
    if (!poseStale) return;
    poseStale = false;
    void rig.moveTo(pose(name), timings.resettle, 'power2.out', 0);
  };

  const transition = async (from: StateName, to: StateName, signal: AbortSignal): Promise<void> => {
    const calm = reducedMotion();
    if (to === 'intro') {
      rig.set(pose('intro'));
      rig.breathAmplitude = calm ? 0 : timings.introBreathAmplitude;
      rig.breathPeriod = timings.introBreathPeriod;
      setInert('.intro', false);
      return;
    }
    if (to === 'reveal') {
      setInert('.intro', true);
      gsap.to(rig, { breathAmplitude: 0, duration: 0.8 });
      skipButton.hidden = false;
      if (calm) {
        await cloth.dissolve(timings.reducedMotionFade);
        await cutTo(pose('menu'), undefined, () => { score.reveal.value = 1; });
      } else {
        cloth.remove(timings.clothRemove);
        await revealToMenu();
      }
      skipButton.hidden = true;
      cloth.dispose();
      return;
    }
    // Daqui em diante um pedido novo pode abandonar a transição no meio (signal): cada espera passa por
    // step() e, depois dela, a transição sai sem abrir painel, mover o foco nem anunciar nada.
    if (to === 'menu') {
      setHover(null);
      if (from === 'loading' || from === 'intro') {
        setInert('.intro', true);
        cloth.dispose();
        rig.set(pose('menu'));
        score.reveal.value = 1;
      }
      if (isSection(from)) {
        await step(closePanels(), signal);
        if (signal.aborted) return;
        const exit = exitSection(from, calm);
        await step(calm ? cutTo(pose('menu'), signal) : rig.moveTo(pose('menu'), timings.menuReturn, 'power2.inOut', 0.12), signal);
        await step(exit, signal);
        if (signal.aborted) return;
        document.querySelector<HTMLElement>(`.score-nav a[data-nav="${from}"]`)?.focus({ preventScroll: true });
      }
      rig.breathAmplitude = calm ? 0 : 0.004;
      rig.parallaxStrength = calm || isCoarsePointer() ? 0 : 0.012;
      settlePose('menu');
      announce('Partitura. Escolha um movimento.');
      history.replaceState(history.state, '', '#partitura');
      return;
    }
    if (isSection(to)) {
      setHover(null);
      rig.parallaxStrength = 0;
      rig.breathAmplitude = 0;
      let exit: Promise<void> = Promise.resolve();
      if (isSection(from)) {
        await step(closePanels(), signal);
        if (signal.aborted) return;
        exit = exitSection(from, calm); // a seção anterior se desfaz enquanto a câmera viaja
      }
      if (from === 'menu' && !calm) {
        score.setHoverBox(to);
        await step(gsap.timeline().to(score.pulse, { value: 1, duration: 0.12, ease: 'power2.out' }).to(score.pulse, { value: 0, duration: 0.3, ease: 'power2.in' }).then(), signal);
        if (signal.aborted) return;
      }
      sectionCameraExtras(to, calm);
      await step(calm ? cutTo(pose(to), signal) : rig.moveTo(pose(to), timings.sectionMove, 'power2.inOut', to === 'contato' ? 0.08 : 0.2), signal);
      await step(exit, signal);
      if (signal.aborted) return;
      await step(enterSection(to, calm), signal);
      if (signal.aborted) return;
      openPanel(to);
      settlePose(to);
      announce(SECTION_TITLES[to]);
      // o endereço acompanha a seção (sem criar histórico): dá para copiar e mandar o link do Contato
      history.replaceState(history.state, '', `#${to}`);
    }
  };

  const machine = new StateMachine(transition);

  // Histórico: abrir uma seção pela partitura cria uma entrada, para o voltar do navegador (o gesto de
  // voltar do celular) fechar a seção em vez de sair do site. Fechar pela interface volta essa entrada,
  // sem empilhar outra. Quem chega por um link direto (#contato) não ganha entrada: voltar sai do site.
  const SECTION_ENTRY = { secao: true };
  const isSectionEntry = () => (history.state as { secao?: boolean } | null)?.secao === true;
  const navigate = (to: StateName) => {
    if (isSection(to) && machine.current === 'menu') history.pushState(SECTION_ENTRY, '', `#${to}`);
    else if (to === 'menu' && isSection(machine.current) && isSectionEntry()) history.back();
    void machine.go(to);
  };
  window.addEventListener('popstate', () => {
    if (machine.current === 'loading' || machine.current === 'intro' || machine.current === 'reveal') return;
    const id = location.hash.slice(1);
    void machine.go(isSection(id) ? id : 'menu');
  });
  initPanels();
  setInert('.intro', true);

  // ---------- entrada do usuário ----------
  let down: { x: number; y: number; id: number } | null = null;
  canvas.addEventListener('pointermove', (e) => {
    const nx = (e.clientX / stage.width) * 2 - 1, ny = -(e.clientY / stage.height) * 2 + 1;
    rig.setPointer(nx, ny);
    if (!isCoarsePointer()) studio.aimKey(new Vector3(nx * 0.35, 0, -ny * 0.25));
    if (machine.current !== 'menu' || machine.isBusy || e.pointerType === 'touch') return;
    setHover(score.pick(e.clientX, e.clientY, stage.camera, stage.width, stage.height));
  });
  canvas.addEventListener('pointerleave', () => { if (machine.current === 'menu') setHover(null); });
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || down.id !== e.pointerId) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved > 12 || machine.current !== 'menu') return;
    const id = score.pick(e.clientX, e.clientY, stage.camera, stage.width, stage.height);
    if (id) navigate(id);
  });

  document.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-nav], [data-action]');
    if (!target) return;
    const nav = target.dataset.nav;
    const action = target.dataset.action;
    if (action === 'reveal') { void machine.go('reveal').then(() => machine.go('menu')); return; }
    if (action === 'skip-reveal') { finishReveal?.(); return; }
    if (nav === 'menu' || (nav && isSection(nav))) {
      e.preventDefault();
      if (machine.current === 'intro' || machine.current === 'reveal' || machine.current === 'loading') return;
      navigate(nav as StateName);
    }
  });
  // "Pular para o conteúdo": no 3D o conteúdo é a partitura. Da abertura, corta direto para ela
  // (sem o pano e sem a volta) e leva o foco ao primeiro movimento.
  document.querySelector<HTMLAnchorElement>('.skip-link')?.addEventListener('click', async (e) => {
    e.preventDefault();
    if (machine.current === 'intro' && !machine.isBusy) {
      await gsap.to(veil, { opacity: 1, duration: 0.22, ease: 'power1.in' });
      await machine.go('menu');
      gsap.to(veil, { opacity: 0, duration: timings.reducedMotionFade, ease: 'power1.out' });
    } else if (machine.current === 'reveal') {
      finishReveal?.();
      await new Promise<void>((resolve) => {
        const settled = () => (machine.current === 'menu' && !machine.isBusy ? resolve() : requestAnimationFrame(settled));
        settled();
      });
    }
    if (machine.current === 'menu') document.querySelector<HTMLElement>('.score-nav a')?.focus({ preventScroll: true });
    else if (isSection(machine.current)) document.querySelector<HTMLElement>('.panel.is-open .panel__title')?.focus({ preventScroll: true });
  });

  document.querySelectorAll<HTMLAnchorElement>('.score-nav a').forEach((a) => {
    a.addEventListener('focus', () => { if (machine.current === 'menu') setHover(a.dataset.nav as SectionId); });
    a.addEventListener('blur', () => { if (machine.current === 'menu') setHover(null); });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isSection(machine.current)) navigate('menu');
  });

  // ---------- laço ----------
  const budget = new FrameBudget(42, () => {
    if (tier === 'low') return;
    tier = lowerTier(tier);
    root.dataset.quality = tier;
    stage.applyQuality(profileOf(tier));
  });
  stage.setFrameObserver((dt) => { if (machine.current === 'menu' || machine.current === 'intro') budget.push(dt); });
  stage.add((dt, elapsed) => {
    rig.update(dt, elapsed);
    studio.update(elapsed, stage.renderer.getPixelRatio());
    if (keysDirty) { piano.syncKeys(); keysDirty = false; }
  });
  rig.setViewport(stage.width, stage.height);
  stage.onResize((w, h) => {
    rig.setViewport(w, h);
    score.setLargeType(stage.aspect < PORTRAIT_BELOW);
    if (machine.isBusy) { poseStale = true; return; }
    const s = machine.current;
    if (s === 'intro' || s === 'menu' || isSection(s)) rig.set(pose(s === 'intro' ? 'intro' : s === 'menu' ? 'menu' : s));
  });

  // ---------- primeiro quadro e saída do carregamento ----------
  rig.set(pose('intro'));
  rig.update(0, 0);
  // Compila também o que só aparece depois (o interior do Noturno, a foto e as partículas do Prelúdio):
  // sem isso, cada um compilaria no primeiro uso e a viagem até a seção travaria no meio.
  piano.revealInteriorForCompile(true);
  materialization.prepareForCompile(stage.renderer.getPixelRatio(), keysCenter());
  await stage.renderer.compileAsync(stage.scene, stage.camera);
  stage.renderNow(); // atrás da tela de carregamento: sobe à placa de vídeo a geometria e as texturas dessas peças
  piano.revealInteriorForCompile(false);
  materialization.endCompile();
  stage.renderNow();
  restProgress(1);
  stage.start();
  await new Promise((r) => window.setTimeout(r, timings.loaderMinVisible * 1000));

  if (debugMode === 'calib' || debugMode === 'cam') {
    const { startDebug } = await import('../debug/debug');
    await machine.go('menu');
    startDebug(debugMode, { stage, rig, materialization, piano, machine });
    return;
  }
  // Links diretos: #partitura abre o menu; #sobre, #aulas, #eventos e #contato abrem a seção.
  const deepLink = location.hash.replace('#', '');
  if (deepLink === 'partitura' || isSection(deepLink)) {
    await machine.go('menu');
    if (isSection(deepLink)) await machine.go(deepLink);
  } else {
    await machine.go('intro');
  }
}

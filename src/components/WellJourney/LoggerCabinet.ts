import * as THREE from 'three';

export type LoggerCabinetHandle = {
  group: THREE.Group;
  /** Salidas de los prensaestopas inferiores, en coordenadas locales del gabinete. */
  glandPoints: THREE.Vector3[];
  antennaTip: THREE.Object3D;
  size: { width: number; height: number; depth: number };
  setSignalPulse: (active: boolean, pulse01: number) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
};

function paintedMetal(color: string, roughness = 0.38, metalness = 0.35) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity: 1.35,
  });
}

function polycarbonate(color: string, opacity = 0.88) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.12,
    metalness: 0.02,
    transmission: 0.12,
    thickness: 0.05,
    transparent: true,
    opacity,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.2,
  });
}

function rubber(color = '#121212') {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.94, metalness: 0.04 });
}

function makeBrushedPanel(size = 128, base: [number, number, number] = [32, 52, 98]) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const streak = (Math.sin(y * 0.7) * 0.5 + 0.5) * 22 + (Math.random() * 12 - 6);
      const grit = Math.random() * 8;
      data[i] = Math.min(255, base[0] + streak + grit);
      data[i + 1] = Math.min(255, base[1] + streak * 0.85 + grit * 0.5);
      data[i + 2] = Math.min(255, base[2] + streak * 0.55);
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeLabelPlateTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Aluminio anodizado
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#f2f4f8');
  g.addColorStop(1, '#d5dbe6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#203562';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 236);

  ctx.fillStyle = '#203562';
  ctx.font = '800 34px Lato, Arial, sans-serif';
  ctx.fillText('SMART HYDRO', 28, 54);

  ctx.fillStyle = '#CCCF07';
  ctx.fillRect(28, 66, 128, 5);

  ctx.fillStyle = '#16264A';
  ctx.font = '700 20px Roboto, Arial, sans-serif';
  ctx.fillText('DATALOGGER IP67 · 4G/LTE', 28, 102);

  ctx.font = '500 18px Roboto, Arial, sans-serif';
  ctx.fillStyle = '#3a4a68';
  ctx.fillText('Telemetría de caudal, nivel y acumulado', 28, 142);
  ctx.fillText('smarthydro.cl  ·  MEE Res. 1.238 DGA', 28, 176);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeDoorLogoTexture(logoImage: HTMLImageElement | null) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 256);

  if (logoImage && logoImage.width > 0) {
    const pad = 20;
    const maxW = 512 - pad * 2;
    const maxH = 256 - pad * 2;
    const scale = Math.min(maxW / logoImage.width, maxH / logoImage.height);
    const w = logoImage.width * scale;
    const h = logoImage.height * scale;
    ctx.drawImage(logoImage, (512 - w) / 2, (256 - h) / 2, w, h);
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 58px Lato, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SmartHydro', 256, 138);
    ctx.fillStyle = '#CCCF07';
    ctx.fillRect(168, 158, 176, 7);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function loadLogoImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function roundedBox(w: number, h: number, d: number, r: number, segs = 4) {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rr = Math.min(r, hw, hh);
  shape.moveTo(-hw + rr, -hh);
  shape.lineTo(hw - rr, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + rr);
  shape.lineTo(hw, hh - rr);
  shape.quadraticCurveTo(hw, hh, hw - rr, hh);
  shape.lineTo(-hw + rr, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - rr);
  shape.lineTo(-hw, -hh + rr);
  shape.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: segs,
    curveSegments: segs + 2,
  });
  geo.translate(0, 0, -d / 2);
  return geo;
}

/**
 * Gabinete industrial IP67 SmartHydro — datalogger de superficie premium.
 */
export function createLoggerCabinet(opts?: {
  quality?: 'high' | 'low';
  logoUrl?: string;
}): LoggerCabinetHandle {
  const hi = (opts?.quality ?? 'high') === 'high';
  const logoUrl = opts?.logoUrl ?? '/brand/logo-blanco.png';
  const segs = hi ? 28 : 12;

  const group = new THREE.Group();
  group.name = 'SmartHydroLogger';

  const bodyTex = makeBrushedPanel(hi ? 160 : 64, [196, 201, 208]);
  bodyTex.repeat.set(1.4, 2.1);

  const depth = 0.46;
  const width = 0.82;
  const height = 1.12;

  // ——— Chasis con biselado ———
  const chassisMat = paintedMetal('#dfe2e6', 0.46, 0.1);
  chassisMat.map = bodyTex;
  chassisMat.roughnessMap = bodyTex;
  const chassis = new THREE.Mesh(roundedBox(width, height, depth, 0.04, hi ? 5 : 2), chassisMat);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Labio / flange frontal (IP gasket seat)
  const flange = new THREE.Mesh(
    roundedBox(width + 0.04, height + 0.04, 0.035, 0.045, 3),
    paintedMetal('#c9cdd4', 0.44, 0.12),
  );
  flange.position.z = depth / 2 - 0.01;
  group.add(flange);

  const gasket = new THREE.Mesh(
    roundedBox(width - 0.02, height - 0.02, 0.02, 0.03, 2),
    rubber('#0a0a0a'),
  );
  gasket.position.z = depth / 2 + 0.008;
  group.add(gasket);

  // ——— Puerta ———
  const doorGroup = new THREE.Group();
  doorGroup.position.set(0, 0, depth / 2 + 0.028);

  const doorMat = new THREE.MeshPhysicalMaterial({
    color: '#e3e6ea',
    roughness: 0.4,
    metalness: 0.06,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
    envMapIntensity: 1.1,
  });
  const door = new THREE.Mesh(roundedBox(width - 0.08, height - 0.1, 0.05, 0.035, hi ? 4 : 2), doorMat);
  door.castShadow = true;
  doorGroup.add(door);

  // Receso de ventana técnica
  const windowFrame = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.26, 0.24, 0.018),
    paintedMetal('#1d2430', 0.45, 0.3),
  );
  windowFrame.position.set(0, 0.3, 0.03);
  doorGroup.add(windowFrame);

  const windowPane = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.3, 0.2, 0.012),
    polycarbonate('#1c2e52', 0.55),
  );
  windowPane.position.set(0, 0.3, 0.04);
  doorGroup.add(windowPane);

  // Placa logo oficial (relieve + impresión blanca)
  const logoBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.26, 0.01),
    paintedMetal('#203562', 0.42, 0.25),
  );
  logoBack.position.set(0, 0.02, 0.03);
  doorGroup.add(logoBack);

  const logoTex = makeDoorLogoTexture(null);
  const logoMat = new THREE.MeshStandardMaterial({
    map: logoTex,
    transparent: true,
    roughness: 0.22,
    metalness: 0.05,
    emissive: '#ffffff',
    emissiveIntensity: 0.12,
    depthWrite: false,
  });
  const logoPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.23), logoMat);
  logoPlate.position.set(0, 0.02, 0.038);
  doorGroup.add(logoPlate);

  void loadLogoImage(logoUrl).then((img) => {
    if (!img) return;
    const next = makeDoorLogoTexture(img);
    logoMat.map?.dispose();
    logoMat.map = next;
    logoMat.needsUpdate = true;
  });

  // Placa técnica grabada
  const labelTex = makeLabelPlateTexture();
  const labelBacking = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.26, 0.012),
    paintedMetal('#c5cedd', 0.4, 0.55),
  );
  labelBacking.position.set(0, -0.3, 0.028);
  doorGroup.add(labelBacking);
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.24),
    new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.48,
      metalness: 0.2,
    }),
  );
  label.position.set(0, -0.3, 0.036);
  doorGroup.add(label);

  // Bisagras industriales (3)
  for (const hy of [-0.4, 0, 0.4]) {
    const hinge = new THREE.Group();
    hinge.position.set(-width / 2 + 0.015, hy, 0.01);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.12, segs),
      paintedMetal('#9aa3b5', 0.28, 0.88),
    );
    barrel.rotation.z = Math.PI / 2;
    const leafA = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.018), paintedMetal('#6a7488', 0.38, 0.7));
    leafA.position.set(0.04, 0, -0.01);
    const leafB = leafA.clone();
    leafB.position.set(0.04, 0, 0.02);
    hinge.add(barrel, leafA, leafB);
    doorGroup.add(hinge);
  }

  // Pestillo / latch con manilla
  const latch = new THREE.Group();
  latch.position.set(width / 2 - 0.09, 0.02, 0.045);
  const latchPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.18, 0.03),
    paintedMetal('#b8c2d4', 0.3, 0.78),
  );
  const latchBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.1, 0.05),
    paintedMetal('#CCCF07', 0.32, 0.72),
  );
  latchBody.position.set(0.01, 0.02, 0.03);
  const latchHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.07, 10),
    paintedMetal('#e8eef8', 0.25, 0.85),
  );
  latchHandle.rotation.z = Math.PI / 2;
  latchHandle.position.set(0.02, -0.02, 0.05);
  const lockEye = new THREE.Mesh(
    new THREE.TorusGeometry(0.018, 0.005, 8, 16),
    paintedMetal('#8a93a5', 0.35, 0.8),
  );
  lockEye.position.set(0.02, -0.06, 0.04);
  latch.add(latchPad, latchBody, latchHandle, lockEye);
  doorGroup.add(latch);

  // Tornillos hexagonales en esquinas
  for (const [sx, sy] of [
    [-0.33, 0.45],
    [0.33, 0.45],
    [-0.33, -0.45],
    [0.33, -0.45],
  ] as const) {
    const screw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.012, 6),
      paintedMetal('#d0d8e4', 0.28, 0.9),
    );
    screw.rotation.x = Math.PI / 2;
    screw.position.set(sx, sy, 0.035);
    doorGroup.add(screw);
  }

  group.add(doorGroup);

  // ——— Prensaestopas + cables ———
  const glandMat = paintedMetal('#3a4254', 0.42, 0.58);
  const cableRoots: THREE.Vector3[] = [];
  for (let i = 0; i < 4; i++) {
    const gx = -0.26 + i * 0.17;
    const gland = new THREE.Group();
    gland.position.set(gx, -height / 2 - 0.01, 0.06);
    const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.035, 6), glandMat);
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.045, 0.04, segs),
      paintedMetal('#5a6578', 0.4, 0.65),
    );
    collar.position.y = -0.03;
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.06, segs), rubber('#101010'));
    boot.position.y = -0.075;
    gland.add(hex, collar, boot);
    group.add(gland);
    cableRoots.push(new THREE.Vector3(gx, -height / 2 - 0.12, 0.06));
  }

  // ——— LEDs de estado ———
  const ledDefs = [
    { id: 'power', color: '#3ddc84', x: -0.22, label: 'PWR' },
    { id: 'signal', color: '#5eb8e0', x: 0, label: 'SIG' },
    { id: 'tx', color: '#CCCF07', x: 0.22, label: 'TX' },
  ] as const;
  const leds: { mat: THREE.MeshStandardMaterial; lens: THREE.MeshPhysicalMaterial; id: string }[] = [];
  const ledRow = new THREE.Group();
  ledRow.position.set(0, 0.42, depth / 2 + 0.05);

  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.1, 0.028),
    paintedMetal('#0a1220', 0.5, 0.4),
  );
  ledRow.add(bezel);

  for (const def of ledDefs) {
    const housing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.02, 14),
      paintedMetal('#2a3348', 0.4, 0.5),
    );
    housing.rotation.x = Math.PI / 2;
    housing.position.set(def.x, 0, 0.01);
    ledRow.add(housing);

    const mat = new THREE.MeshStandardMaterial({
      color: def.color,
      emissive: def.color,
      emissiveIntensity: 0.7,
      roughness: 0.2,
      metalness: 0.05,
    });
    const diode = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 12), mat);
    diode.rotation.x = Math.PI / 2;
    diode.position.set(def.x, 0, 0.018);
    ledRow.add(diode);

    const lensMat = new THREE.MeshPhysicalMaterial({
      color: def.color,
      emissive: def.color,
      emissiveIntensity: 0.45,
      roughness: 0.08,
      transmission: 0.45,
      transparent: true,
      opacity: 0.8,
      thickness: 0.02,
    });
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 12), lensMat);
    lens.position.set(def.x, 0, 0.028);
    ledRow.add(lens);
    leds.push({ mat, lens: lensMat, id: def.id });
  }
  group.add(ledRow);

  const ledLabelCanvas = document.createElement('canvas');
  ledLabelCanvas.width = 256;
  ledLabelCanvas.height = 32;
  const lctx = ledLabelCanvas.getContext('2d')!;
  lctx.fillStyle = '#2a3550';
  lctx.font = '700 16px Roboto, sans-serif';
  lctx.fillText('PWR        SIG        TX', 22, 22);
  const ledLabelTex = new THREE.CanvasTexture(ledLabelCanvas);
  ledLabelTex.colorSpace = THREE.SRGBColorSpace;
  const ledLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.52, 0.05),
    new THREE.MeshBasicMaterial({ map: ledLabelTex, transparent: true }),
  );
  ledLabel.position.set(0, 0.34, depth / 2 + 0.05);
  group.add(ledLabel);

  // ——— Antena 4G/LTE (whip + N-connector) ———
  const antenna = new THREE.Group();
  antenna.position.set(0.3, height / 2 + 0.01, -0.06);
  antenna.rotation.z = -0.18;

  const nConn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.05, 0.055, segs),
    paintedMetal('#4a5568', 0.35, 0.7),
  );
  const nNut = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.028, 6),
    paintedMetal('#9aa3b5', 0.3, 0.85),
  );
  nNut.position.y = 0.038;
  const whipLower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.02, 0.28, 12),
    paintedMetal('#1c1c1c', 0.5, 0.4),
  );
  whipLower.position.y = 0.2;
  const whipJoint = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 10, 10),
    paintedMetal('#5a6578', 0.35, 0.7),
  );
  whipJoint.position.y = 0.35;
  const whipUpper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.016, 0.48, 10),
    paintedMetal('#111', 0.55, 0.3),
  );
  whipUpper.position.y = 0.58;
  const antTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.018, 10, 10),
    new THREE.MeshStandardMaterial({
      color: '#CCCF07',
      emissive: '#CCCF07',
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.4,
    }),
  );
  antTip.position.y = 0.84;
  antenna.add(nConn, nNut, whipLower, whipJoint, whipUpper, antTip);
  group.add(antenna);

  // Rejillas de ventilación traseras
  if (hi) {
    for (let i = 0; i < 6; i++) {
      const slot = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.014, 0.01),
        paintedMetal('#0e1628', 0.7, 0.2),
      );
      slot.position.set(0, -0.38 + i * 0.028, -depth / 2 - 0.008);
      group.add(slot);
    }
  }

  // IP67 badge lateral
  const ipBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.08),
    new THREE.MeshStandardMaterial({
      color: '#CCCF07',
      emissive: '#CCCF07',
      emissiveIntensity: 0.15,
      roughness: 0.4,
      metalness: 0.3,
    }),
  );
  ipBadge.position.set(width / 2 + 0.001, 0.35, 0);
  ipBadge.rotation.y = Math.PI / 2;
  group.add(ipBadge);

  let signalActive = false;
  let pulse01 = 0;

  const setSignalPulse = (active: boolean, p: number) => {
    signalActive = active;
    pulse01 = p;
  };

  const update = (elapsed: number) => {
    const power = leds.find((l) => l.id === 'power');
    if (power) {
      const v = 0.9 + Math.sin(elapsed * 1.4) * 0.12;
      power.mat.emissiveIntensity = v;
      power.lens.emissiveIntensity = v * 0.55;
    }

    const sig = leds.find((l) => l.id === 'signal');
    if (sig) {
      const blink = signalActive
        ? 0.5 + 0.5 * Math.sin(elapsed * 10 + pulse01 * Math.PI * 2)
        : 0.35 + 0.35 * Math.sin(elapsed * 2.1);
      sig.mat.emissiveIntensity = 0.45 + blink * 1.5;
      sig.lens.emissiveIntensity = 0.3 + blink * 0.9;
    }

    const tx = leds.find((l) => l.id === 'tx');
    if (tx) {
      const packet =
        signalActive && (pulse01 % 0.2 < 0.08 || Math.sin(elapsed * 14) > 0.7) ? 2.6 : 0.22;
      const idle = !signalActive ? 0.18 + (Math.sin(elapsed * 3.6) > 0.88 ? 1.8 : 0) : packet;
      tx.mat.emissiveIntensity = idle;
      tx.lens.emissiveIntensity = idle * 0.55;
    }

    const tipMat = antTip.material as THREE.MeshStandardMaterial;
    tipMat.emissiveIntensity = signalActive ? 0.7 + Math.sin(elapsed * 8) * 0.55 : 0.4;
  };

  const dispose = () => {
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) {
        const std = mat as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.dispose();
      }
    });
  };

  return {
    group,
    glandPoints: cableRoots,
    antennaTip: antTip,
    size: { width, height, depth },
    setSignalPulse,
    update,
    dispose,
  };
}

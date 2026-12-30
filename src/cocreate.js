import * as THREE from 'three';

function matPBR(color, roughness = 0.5, metalness = 0.0, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  return m;
}

function addBox(group, w, h, d, x, y, z, mat) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function addCyl(group, rt, rb, h, x, y, z, mat, segs = 16) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

export function createCampusItem(kind) {
  const g = new THREE.Group();
  const darkMetal = matPBR(0x262b33, 0.34, 0.72);
  const stainless = matPBR(0xd2d7dd, 0.22, 0.92);
  const timber = matPBR(0x8e5c34, 0.48, 0.04);
  const granite = matPBR(0x9ca1a6, 0.52, 0.05);
  const tealGlass = matPBR(0x2c7d78, 0.14, 0.2, { transparent: true, opacity: 0.88 });
  const hkuGreen = matPBR(0x1f5b46, 0.55, 0.08);
  const whiteCanvas = matPBR(0xf3f4f6, 0.65, 0.0);

  if (kind === 'timber_bench') {
    g.userData.ccLabel = 'Timber Bench';
    addBox(g, 2.0, 0.08, 0.52, 0, 0.44, 0, timber);
    addBox(g, 0.12, 0.40, 0.44, -0.78, 0.20, 0, darkMetal);
    addBox(g, 0.12, 0.40, 0.44, 0.78, 0.20, 0, darkMetal);
    addBox(g, 2.0, 0.34, 0.06, 0, 0.72, -0.23, timber);
    addBox(g, 0.06, 0.34, 0.06, -0.78, 0.56, -0.22, darkMetal);
    addBox(g, 0.06, 0.34, 0.06, 0.78, 0.56, -0.22, darkMetal);
  } else if (kind === 'granite_bench') {
    g.userData.ccLabel = 'Granite Bench';
    addBox(g, 2.15, 0.42, 0.64, 0, 0.21, 0, granite);
    addBox(g, 2.02, 0.05, 0.54, 0, 0.445, 0, tealGlass);
  } else if (kind === 'expo_booth') {
    g.userData.ccLabel = 'Expo Booth';
    // 4 steel posts
    for (const px of [-1.25, 1.25]) {
      for (const pz of [-0.95, 0.95]) {
        addCyl(g, 0.035, 0.035, 2.45, px, 1.225, pz, stainless, 12);
      }
    }
    // Canopy fascia + roof
    addBox(g, 2.7, 0.26, 2.1, 0, 2.48, 0, hkuGreen);
    addBox(g, 2.55, 0.06, 1.95, 0, 2.60, 0, whiteCanvas);
    // Display counter table
    addBox(g, 2.2, 0.88, 0.62, 0, 0.44, 0.55, whiteCanvas);
    addBox(g, 2.26, 0.06, 0.68, 0, 0.90, 0.55, timber);
    // Back poster board
    addBox(g, 2.35, 1.65, 0.06, 0, 1.15, -0.88, whiteCanvas);
  } else if (kind === 'poster_easel') {
    g.userData.ccLabel = 'Poster Easel';
    addBox(g, 1.05, 1.48, 0.04, 0, 1.18, 0, darkMetal);
    addBox(g, 0.96, 1.38, 0.05, 0, 1.18, 0.015, whiteCanvas);
    addBox(g, 0.04, 1.25, 0.04, -0.36, 0.62, 0.0, stainless);
    addBox(g, 0.04, 1.25, 0.04, 0.36, 0.62, 0.0, stainless);
    addBox(g, 0.82, 0.04, 0.38, 0, 0.02, 0.0, darkMetal);
  } else if (kind === 'cafe_table') {
    g.userData.ccLabel = 'Café Table';
    addCyl(g, 0.48, 0.48, 0.04, 0, 0.74, 0, whiteCanvas, 24);
    addCyl(g, 0.04, 0.04, 0.72, 0, 0.36, 0, stainless, 14);
    addCyl(g, 0.28, 0.28, 0.035, 0, 0.017, 0, darkMetal, 20);
    for (const sx of [-0.72, 0.72]) {
      addBox(g, 0.42, 0.05, 0.42, sx, 0.44, 0, timber);
      addCyl(g, 0.03, 0.03, 0.43, sx, 0.215, 0, stainless, 10);
      addBox(g, 0.05, 0.38, 0.40, sx + (sx > 0 ? 0.19 : -0.19), 0.64, 0, timber);
    }
  } else {
    g.userData.ccLabel = 'Potted Palm';
    const pot = matPBR(0x9a5036, 0.68, 0.02);
    const soil = matPBR(0x2a1f16, 0.95, 0.0);
    const leaf = matPBR(0x3a7a36, 0.48, 0.0, { side: THREE.DoubleSide });
    addCyl(g, 0.36, 0.26, 0.56, 0, 0.28, 0, pot, 18);
    addCyl(g, 0.32, 0.32, 0.04, 0, 0.55, 0, soil, 16);
    addCyl(g, 0.055, 0.08, 0.85, 0, 0.94, 0, matPBR(0x4b3b2c, 0.85, 0.0), 10);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 1.05, 1, 3), leaf);
      frond.position.set(Math.cos(a) * 0.34, 1.46 + (i % 2) * 0.14, Math.sin(a) * 0.34);
      frond.rotation.order = 'YXZ';
      frond.rotation.y = -a + Math.PI * 0.5;
      frond.rotation.x = 0.85 + (i % 3) * 0.15;
      frond.castShadow = true;
      g.add(frond);
    }
  }
  return g;
}

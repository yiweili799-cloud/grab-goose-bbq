import * as THREE from 'three';

// Grill playfield dimensions in world units (items spawn and stay inside this box!)
export const GRILL_BOUNDS = {
  width: 5.5,
  depth: 4.55,
  centerZ: 0.72,
  floorY: 0.0,
  wallHeight: 2.8,
};

export function buildBbqScene(scene, textures) {
  const animRefs = {
    emberMaterial: null,
    emberLight: null,
    fanGroup: null,
    fanHitMesh: null,
    sparks: [],
  };

  // Warm outdoor twilight-friendly daylight matching the bright realistic look of the video
  scene.background = new THREE.Color(0x9a9890);

  const hemi = new THREE.HemisphereLight(0xfffaf0, 0x7c6a58, 1.05);
  hemi.position.set(0, 12, 0);
  scene.add(hemi);

  const mainLight = new THREE.DirectionalLight(0xfff2dc, 1.75);
  mainLight.position.set(4.5, 13.5, 5.2);
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.set(2048, 2048);
  mainLight.shadow.camera.near = 2;
  mainLight.shadow.camera.far = 26;
  mainLight.shadow.camera.left = -6.5;
  mainLight.shadow.camera.right = 6.5;
  mainLight.shadow.camera.top = 7.5;
  mainLight.shadow.camera.bottom = -7.5;
  mainLight.shadow.bias = -0.0005;
  mainLight.shadow.normalBias = 0.02;
  scene.add(mainLight);

  // Subtle rim highlight from back-left so oily food gleams
  const rimLight = new THREE.DirectionalLight(0xffdfb0, 0.65);
  rimLight.position.set(-5.5, 6.5, -5.0);
  scene.add(rimLight);

  // Glowing warm orange bounce from charcoal under the wire grate
  const emberLight = new THREE.PointLight(0xff6a1a, 2.2, 8.5, 1.6);
  emberLight.position.set(0, -0.15, GRILL_BOUNDS.centerZ);
  scene.add(emberLight);
  animRefs.emberLight = emberLight;

  // 1. Outdoor street paver floor
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.floorTiles,
    roughness: 0.92,
    metalness: 0.02,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 34), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.65;
  floor.receiveShadow = true;
  scene.add(floor);

  // 2. White/cream prep table behind the grill (upper area matching video)
  const tableMat = new THREE.MeshStandardMaterial({
    map: textures.tableSurface,
    roughness: 0.68,
    metalness: 0.05,
  });
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.18, 3.6), tableMat);
  tableTop.position.set(0, -0.58, -3.55);
  tableTop.receiveShadow = true;
  tableTop.castShadow = true;
  scene.add(tableTop);

  // Table legs / frame silhouette underneath
  const legMat = new THREE.MeshStandardMaterial({ color: 0x625d56, roughness: 0.7 });
  [[-2.4, -2.1], [2.4, -2.1], [-2.4, -4.9], [2.4, -4.9]].forEach(([x, z]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 8), legMat);
    leg.position.set(x, -1.15, z);
    scene.add(leg);
  });

  // 3. Iconic woven palm-leaf fan (大蒲扇) on the upper-left table
  const fanGroup = new THREE.Group();
  fanGroup.position.set(-0.92, -0.34, -3.35);
  fanGroup.rotation.y = 0.24;

  const fanShape = new THREE.Shape();
  fanShape.moveTo(0, 0.92);
  fanShape.bezierCurveTo(-1.1, 0.85, -1.48, -0.1, -1.0, -0.82);
  fanShape.quadraticCurveTo(-0.4, -1.2, 0, -1.15);
  fanShape.quadraticCurveTo(0.4, -1.2, 1.0, -0.82);
  fanShape.bezierCurveTo(1.48, -0.1, 1.1, 0.85, 0, 0.92);

  const fanGeo = new THREE.ExtrudeGeometry(fanShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  // Normalize UVs onto 0..1
  const posAttr = fanGeo.attributes.position;
  const uvAttr = fanGeo.attributes.uv;
  for (let i = 0; i < posAttr.count; i++) {
    const u = (posAttr.getX(i) + 1.5) / 3.0;
    const v = 1 - (posAttr.getY(i) + 1.2) / 2.2;
    uvAttr.setXY(i, u, v);
  }
  const fanMat = new THREE.MeshStandardMaterial({
    map: textures.palmFan,
    bumpMap: textures.palmFanBump,
    bumpScale: 0.035,
    roughness: 0.86,
  });
  const fanBlade = new THREE.Mesh(fanGeo, fanMat);
  fanBlade.rotation.x = Math.PI / 2;
  fanBlade.scale.set(0.95, 0.95, 1);
  fanBlade.castShadow = true;
  fanBlade.receiveShadow = true;
  fanGroup.add(fanBlade);

  // Palm fan handle sticking toward bottom-right
  const fanHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 1.65, 10),
    new THREE.MeshStandardMaterial({ color: 0x8a6b38, roughness: 0.82 })
  );
  fanHandle.rotation.x = Math.PI / 2;
  fanHandle.position.set(0, 0.02, 1.35);
  fanHandle.castShadow = true;
  fanGroup.add(fanHandle);

  // Rim binding on the fan
  const fanTrimGeo = new THREE.EdgesGeometry(fanGeo, 35);
  const fanTrim = new THREE.LineSegments(fanTrimGeo, new THREE.LineBasicMaterial({ color: 0x6f4e22 }));
  fanTrim.rotation.x = Math.PI / 2;
  fanTrim.scale.set(0.95, 0.95, 1);
  fanGroup.add(fanTrim);

  scene.add(fanGroup);
  animRefs.fanGroup = fanGroup;
  animRefs.fanHitMesh = fanBlade;

  // 4. Chili oil sauce box + basting brush on upper-right table (exact video detail!)
  const sauceBoxGroup = new THREE.Group();
  sauceBoxGroup.position.set(1.62, -0.26, -4.18);

  const woodMat = new THREE.MeshStandardMaterial({ map: textures.wood, roughness: 0.72 });
  const sauceOuter = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.56, 1.24), woodMat);
  sauceOuter.castShadow = true;
  sauceOuter.receiveShadow = true;
  sauceBoxGroup.add(sauceOuter);

  const ceramicRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.50, 0.52, 24),
    new THREE.MeshStandardMaterial({ color: 0xdfd3c0, roughness: 0.4 })
  );
  ceramicRim.position.y = 0.06;
  ceramicRim.castShadow = true;
  sauceBoxGroup.add(ceramicRim);

  const chiliPool = new THREE.Mesh(
    new THREE.CircleGeometry(0.49, 24),
    new THREE.MeshPhysicalMaterial({
      map: textures.chiliSauce,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    })
  );
  chiliPool.rotation.x = -Math.PI / 2;
  chiliPool.position.y = 0.33;
  sauceBoxGroup.add(chiliPool);

  // Wooden basting brush resting diagonally inside the sauce bowl
  const brushHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.95, 10), woodMat);
  brushHandle.position.set(-0.22, 0.42, 0.14);
  brushHandle.rotation.z = 1.15;
  brushHandle.rotation.y = 0.42;
  brushHandle.castShadow = true;
  sauceBoxGroup.add(brushHandle);

  const brushHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.08, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x7b230c, roughness: 0.85 })
  );
  brushHead.position.set(0.18, 0.34, 0.01);
  brushHead.rotation.y = 0.42;
  sauceBoxGroup.add(brushHead);
  scene.add(sauceBoxGroup);

  // 5. Seasoning jars (孜然罐 + 辣椒面瓶) sitting below the sauce box on the right
  const jar1 = new THREE.Group();
  jar1.position.set(0.84, -0.18, -3.28);
  const jar1Body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.38, 0.64, 20),
    new THREE.MeshStandardMaterial({ color: 0x9b6d54, roughness: 0.55 })
  );
  jar1Body.castShadow = true;
  jar1.add(jar1Body);
  const jar1Cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.30, 0.18, 18),
    new THREE.MeshStandardMaterial({ color: 0xc9b498, roughness: 0.48 })
  );
  jar1Cap.position.y = 0.36;
  jar1.add(jar1Cap);
  const jar1Inner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16),
    new THREE.MeshStandardMaterial({ color: 0x5c3622, roughness: 0.85 })
  );
  jar1Inner.position.y = 0.44;
  jar1.add(jar1Inner);
  scene.add(jar1);

  const jar2 = new THREE.Group();
  jar2.position.set(1.56, -0.15, -2.58);
  const jar2Body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.36, 0.72, 20),
    new THREE.MeshPhysicalMaterial({ color: 0xd9d2c8, roughness: 0.25, clearcoat: 0.8 })
  );
  jar2Body.castShadow = true;
  jar2.add(jar2Body);
  const jar2Cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.22, 18),
    new THREE.MeshStandardMaterial({ color: 0x9a3022, roughness: 0.42 })
  );
  jar2Cap.position.y = 0.42;
  jar2.add(jar2Cap);
  const spiceSpoon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.48, 8),
    new THREE.MeshStandardMaterial({ color: 0xe6e0d6, roughness: 0.4 })
  );
  spiceSpoon.position.set(0.06, 0.56, 0);
  spiceSpoon.rotation.z = -0.5;
  jar2.add(spiceSpoon);
  scene.add(jar2);

  // 6. Stainless steel BBQ grill box (centerpiece matching the video!)
  const grillGroup = new THREE.Group();
  grillGroup.position.set(0, 0, GRILL_BOUNDS.centerZ);

  const steelMat = new THREE.MeshStandardMaterial({
    map: textures.steel,
    roughness: 0.32,
    metalness: 0.78,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x3b3d42,
    roughness: 0.65,
    metalness: 0.55,
  });

  const W = GRILL_BOUNDS.width;
  const D = GRILL_BOUNDS.depth;
  const boxDepth = 1.05;
  const rimThick = 0.22;

  // Inner dark charcoal chamber
  const emberMat = new THREE.MeshStandardMaterial({
    map: textures.charcoal,
    emissive: new THREE.Color(0xff5212),
    emissiveMap: textures.charcoal,
    emissiveIntensity: 1.15,
    roughness: 0.95,
  });
  animRefs.emberMaterial = emberMat;
  const charcoalBed = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.1, D + 0.1), emberMat);
  charcoalBed.rotation.x = -Math.PI / 2;
  charcoalBed.position.y = -0.44;
  charcoalBed.receiveShadow = true;
  grillGroup.add(charcoalBed);

  // Outer stainless steel body wall (below the grate)
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(W + rimThick * 2.2, boxDepth, rimThick), steelMat);
  frontWall.position.set(0, -boxDepth * 0.5 + 0.08, D * 0.5 + rimThick * 0.5);
  frontWall.castShadow = true;
  frontWall.receiveShadow = true;
  grillGroup.add(frontWall);

  // Iconic lower stainless grill skirt / lip visible below the grate in the video
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, 0.72, 0.16), darkSteelMat);
  skirt.position.set(0, -0.82, D * 0.5 + 0.16);
  grillGroup.add(skirt);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W + rimThick * 2.2, boxDepth, rimThick), steelMat);
  backWall.position.set(0, -boxDepth * 0.5 + 0.08, -D * 0.5 - rimThick * 0.5);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  grillGroup.add(backWall);

  [-1, 1].forEach((side) => {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(rimThick, boxDepth, D + rimThick * 2), steelMat);
    sideWall.position.set(side * (W * 0.5 + rimThick * 0.5), -boxDepth * 0.5 + 0.08, 0);
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    grillGroup.add(sideWall);

    // Side metal loop handle
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 8, 18, Math.PI), steelMat);
    handle.rotation.y = side * (Math.PI / 2);
    handle.rotation.x = Math.PI * 0.35;
    handle.position.set(side * (W * 0.5 + rimThick + 0.14), -0.02, 0);
    grillGroup.add(handle);
  });

  // Back top curved steel hood flange (subtle lip behind food)
  const flange = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.12, 0.36), steelMat);
  flange.position.set(0, 0.12, -D * 0.5 - 0.18);
  flange.receiveShadow = true;
  grillGroup.add(flange);

  // Grill legs going down to street floor
  [[-W * 0.45, -D * 0.42], [W * 0.45, -D * 0.42], [-W * 0.45, D * 0.42], [W * 0.45, D * 0.42]].forEach(([x, z]) => {
    const gLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.4, 0.18), darkSteelMat);
    gLeg.position.set(x, -1.12, z);
    grillGroup.add(gLeg);
  });

  // 7. Crisp shiny silver wire grate grid directly under the food pile (exact match!)
  const wireMat = new THREE.MeshStandardMaterial({
    color: 0xe6eaf0,
    roughness: 0.25,
    metalness: 0.85,
  });
  const wireGroup = new THREE.Group();
  wireGroup.position.y = -0.04;

  // Longitudinal wires
  const vCount = 19;
  for (let i = 0; i <= vCount; i++) {
    const x = -W * 0.5 + (i / vCount) * W;
    const isOuter = i === 0 || i === vCount;
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(isOuter ? 0.045 : 0.022, isOuter ? 0.045 : 0.022, D + 0.04, 8), wireMat);
    wire.rotation.x = Math.PI / 2;
    wire.position.set(x, isOuter ? 0.02 : 0, 0);
    wire.receiveShadow = true;
    wireGroup.add(wire);
  }
  // Cross wires
  const hCount = 15;
  for (let i = 0; i <= hCount; i++) {
    const z = -D * 0.5 + (i / hCount) * D;
    const isOuter = i === 0 || i === hCount;
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(isOuter ? 0.045 : 0.022, isOuter ? 0.045 : 0.022, W + 0.04, 8), wireMat);
    wire.rotation.z = Math.PI / 2;
    wire.position.set(0, isOuter ? 0.03 : 0.015, z);
    wire.receiveShadow = true;
    wireGroup.add(wire);
  }
  grillGroup.add(wireGroup);

  // Subtle floating charcoal embers / warm sparks
  const sparkGeo = new THREE.SphereGeometry(0.032, 6, 6);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffaa33, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 12; i++) {
    const s = new THREE.Mesh(sparkGeo, sparkMat.clone());
    s.position.set(
      (Math.random() - 0.5) * (W - 0.4),
      -0.35 + Math.random() * 1.4,
      (Math.random() - 0.5) * (D - 0.4)
    );
    s.userData = {
      speed: 0.35 + Math.random() * 0.55,
      drift: Math.random() * Math.PI * 2,
      baseY: -0.35,
    };
    grillGroup.add(s);
    animRefs.sparks.push(s);
  }

  scene.add(grillGroup);

  // Subtle invisible shelf platform above the grill for the "移出" (remove-out) temporary staging area
  const stagingMat = new THREE.MeshStandardMaterial({
    color: 0xf4ebd6,
    roughness: 0.72,
    metalness: 0.05,
    transparent: true,
    opacity: 0.0,
  });
  const stagingTray = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.08, 1.0), stagingMat);
  stagingTray.position.set(0, 0.02, -2.02);
  scene.add(stagingTray);

  return animRefs;
}

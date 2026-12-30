import * as THREE from 'three';

export const ITEM_TYPES = [
  { id: 'goose', label: '大白鹅', scale: 1.08, radius: 0.56, halfExtents: [0.52, 0.44, 0.46], weight: 1.1 },
  { id: 'chicken', label: '烤全鸡', scale: 0.88, radius: 0.64, halfExtents: [0.66, 0.38, 0.50], weight: 1.5 },
  { id: 'corn', label: '烤玉米', scale: 0.94, radius: 0.52, halfExtents: [0.68, 0.28, 0.28], weight: 1.0 },
  { id: 'rib', label: '烤排骨', scale: 0.86, radius: 0.56, halfExtents: [0.64, 0.24, 0.36], weight: 1.25 },
  { id: 'lobster', label: '小龙虾', scale: 0.98, radius: 0.56, halfExtents: [0.66, 0.24, 0.38], weight: 0.9 },
  { id: 'sausage', label: '烤香肠', scale: 0.94, radius: 0.44, halfExtents: [0.60, 0.21, 0.21], weight: 0.85 },
  { id: 'skewer', label: '羊肉串', scale: 0.96, radius: 0.46, halfExtents: [0.76, 0.16, 0.18], weight: 0.75 },
  { id: 'garlic', label: '烤大蒜', scale: 0.86, radius: 0.40, halfExtents: [0.38, 0.34, 0.38], weight: 0.9 },
  { id: 'mushroom', label: '烤香菇', scale: 0.92, radius: 0.42, halfExtents: [0.42, 0.30, 0.42], weight: 0.8 },
  { id: 'drumstick', label: '大鸡腿', scale: 0.90, radius: 0.46, halfExtents: [0.60, 0.26, 0.28], weight: 1.0 },
  { id: 'fish', label: '烤秋刀鱼', scale: 0.94, radius: 0.50, halfExtents: [0.76, 0.16, 0.22], weight: 0.8 },
  { id: 'pepper', label: '红辣椒', scale: 0.95, radius: 0.40, halfExtents: [0.58, 0.17, 0.19], weight: 0.65 },
];

export const ITEM_MAP = Object.fromEntries(ITEM_TYPES.map((t) => [t.id, t]));

export function createMaterials(tex) {
  return {
    roastChicken: new THREE.MeshPhysicalMaterial({
      map: tex.roastChicken,
      bumpMap: tex.roastChickenBump,
      bumpScale: 0.055,
      roughness: 0.46,
      metalness: 0.01,
      clearcoat: 0.42,
      clearcoatRoughness: 0.36,
    }),
    bone: new THREE.MeshStandardMaterial({
      color: 0xf4ead8,
      roughness: 0.65,
      metalness: 0.0,
    }),
    corn: new THREE.MeshPhysicalMaterial({
      map: tex.corn,
      bumpMap: tex.cornBump,
      bumpScale: 0.06,
      roughness: 0.44,
      metalness: 0.01,
      clearcoat: 0.32,
      clearcoatRoughness: 0.4,
    }),
    cornStem: new THREE.MeshStandardMaterial({
      color: 0x9b8c3b,
      roughness: 0.88,
    }),
    rib: new THREE.MeshPhysicalMaterial({
      map: tex.rib,
      bumpMap: tex.ribBump,
      bumpScale: 0.065,
      roughness: 0.44,
      metalness: 0.02,
      clearcoat: 0.48,
      clearcoatRoughness: 0.32,
    }),
    lobster: new THREE.MeshPhysicalMaterial({
      map: tex.lobster,
      roughness: 0.34,
      metalness: 0.04,
      clearcoat: 0.65,
      clearcoatRoughness: 0.25,
    }),
    sausage: new THREE.MeshPhysicalMaterial({
      map: tex.sausage,
      roughness: 0.36,
      metalness: 0.01,
      clearcoat: 0.52,
      clearcoatRoughness: 0.28,
    }),
    skewerStick: new THREE.MeshStandardMaterial({
      color: 0xd9b884,
      roughness: 0.86,
    }),
    skewerMeat: new THREE.MeshPhysicalMaterial({
      map: tex.skewerMeat,
      bumpMap: tex.roastChickenBump,
      bumpScale: 0.05,
      roughness: 0.52,
      clearcoat: 0.28,
      clearcoatRoughness: 0.42,
    }),
    garlic: new THREE.MeshPhysicalMaterial({
      map: tex.garlic,
      roughness: 0.5,
      clearcoat: 0.22,
      clearcoatRoughness: 0.45,
    }),
    garlicStem: new THREE.MeshStandardMaterial({
      color: 0x9d7340,
      roughness: 0.88,
    }),
    mushroomCap: new THREE.MeshPhysicalMaterial({
      color: 0x4b2612,
      bumpMap: tex.roastChickenBump,
      bumpScale: 0.035,
      roughness: 0.54,
      clearcoat: 0.24,
      clearcoatRoughness: 0.42,
    }),
    mushroomCut: new THREE.MeshStandardMaterial({
      color: 0xf0d9b5,
      roughness: 0.72,
    }),
    mushroomStem: new THREE.MeshStandardMaterial({
      color: 0xe6d3b3,
      roughness: 0.75,
    }),
    fish: new THREE.MeshPhysicalMaterial({
      map: tex.fish,
      roughness: 0.4,
      metalness: 0.26,
      clearcoat: 0.38,
      clearcoatRoughness: 0.34,
    }),
    pepper: new THREE.MeshPhysicalMaterial({
      color: 0xdc2214,
      roughness: 0.26,
      metalness: 0.01,
      clearcoat: 0.78,
      clearcoatRoughness: 0.18,
    }),
    pepperStem: new THREE.MeshStandardMaterial({
      color: 0x458024,
      roughness: 0.65,
    }),
    gooseWhite: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      emissive: 0x383226,
      emissiveIntensity: 0.22,
      roughness: 0.5,
      clearcoat: 0.18,
      clearcoatRoughness: 0.5,
    }),
    gooseBeak: new THREE.MeshStandardMaterial({
      color: 0xff6b1a,
      emissive: 0x4a1600,
      emissiveIntensity: 0.15,
      roughness: 0.38,
    }),
    gooseFoot: new THREE.MeshStandardMaterial({
      color: 0xff8a24,
      roughness: 0.48,
    }),
    eyeBlack: new THREE.MeshStandardMaterial({
      color: 0x161212,
      roughness: 0.18,
    }),
  };
}

function enableShadows(group) {
  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}

export function buildItemMesh(typeId, mats) {
  const g = new THREE.Group();
  g.name = `item_${typeId}`;

  switch (typeId) {
    case 'goose': {
      // Iconic white goose matching the reference video's surprise match item!
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14), mats.gooseWhite);
      body.scale.set(1.22, 0.86, 0.92);
      body.position.set(0.08, -0.06, 0);
      g.add(body);

      // Tail feathers
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 10), mats.gooseWhite);
      tail.rotation.z = -Math.PI * 0.38;
      tail.position.set(0.46, 0.08, 0);
      g.add(tail);

      // Folded wings
      [-1, 1].forEach((side) => {
        const wing = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), mats.gooseWhite);
        wing.scale.set(1.18, 0.46, 0.48);
        wing.position.set(0.06, 0.02, side * 0.28);
        wing.rotation.y = side * -0.18;
        g.add(wing);
      });

      // S-curved neck + head
      const neckCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.22, -0.04, 0),
        new THREE.Vector3(-0.34, 0.20, 0),
        new THREE.Vector3(-0.24, 0.46, 0),
        new THREE.Vector3(-0.30, 0.60, 0),
      ]);
      const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 12, 0.125, 10, false), mats.gooseWhite);
      g.add(neck);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), mats.gooseWhite);
      head.position.set(-0.32, 0.61, 0);
      head.scale.set(1.15, 0.98, 0.92);
      g.add(head);

      // Bright orange-red goose beak (slightly open honking!)
      const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.24, 8), mats.gooseBeak);
      upperBeak.rotation.z = Math.PI * 0.56;
      upperBeak.scale.set(0.75, 1, 1.15);
      upperBeak.position.set(-0.52, 0.63, 0);
      g.add(upperBeak);

      const lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 8), mats.gooseBeak);
      lowerBeak.rotation.z = Math.PI * 0.36;
      lowerBeak.position.set(-0.48, 0.55, 0);
      g.add(lowerBeak);

      // Tiny glossy eyes
      [-1, 1].forEach((side) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), mats.eyeBlack);
        eye.position.set(-0.38, 0.65, side * 0.12);
        g.add(eye);
      });

      // Cute orange webbed feet tucked below
      [-1, 1].forEach((side) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.18, 8), mats.gooseFoot);
        leg.position.set(0.05, -0.34, side * 0.15);
        g.add(leg);
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.045, 0.15), mats.gooseFoot);
        foot.position.set(-0.02, -0.42, side * 0.16);
        g.add(foot);
      });
      // Center goose visually
      g.children.forEach((c) => (c.position.y -= 0.06));
      break;
    }

    case 'chicken': {
      // Plump glossy golden-red roast whole chicken matching the video centerpiece
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.50, 20, 16), mats.roastChicken);
      body.scale.set(1.36, 0.80, 1.02);
      g.add(body);

      // Breast mound
      const breast = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), mats.roastChicken);
      breast.scale.set(1.2, 0.72, 0.86);
      breast.position.set(-0.14, 0.14, 0);
      g.add(breast);

      // Two meaty roasted drumsticks on the right/rear side
      [-1, 1].forEach((side) => {
        const leg = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), mats.roastChicken);
        leg.scale.set(1.35, 0.78, 0.76);
        leg.position.set(0.26, -0.02, side * 0.42);
        leg.rotation.y = side * -0.25;
        g.add(leg);

        const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.28, 8), mats.bone);
        bone.rotation.z = Math.PI * 0.45;
        bone.position.set(0.62, -0.04, side * 0.46);
        g.add(bone);

        const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), mats.bone);
        knuckle.position.set(0.75, -0.05, side * 0.48);
        g.add(knuckle);

        // Folded roasted wing
        const wing = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), mats.roastChicken);
        wing.scale.set(1.25, 0.48, 0.52);
        wing.position.set(-0.22, -0.05, side * 0.44);
        wing.rotation.y = side * 0.3;
        g.add(wing);
      });

      // Neck stub
      const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.16, 10), mats.roastChicken);
      stub.rotation.z = Math.PI * 0.5;
      stub.position.set(-0.68, -0.04, 0);
      g.add(stub);
      break;
    }

    case 'corn': {
      // Golden charred corn on the cob
      const cobGeo = new THREE.CapsuleGeometry(0.23, 0.96, 10, 20);
      const cob = new THREE.Mesh(cobGeo, mats.corn);
      cob.rotation.z = Math.PI * 0.5;
      g.add(cob);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 0.22, 10), mats.cornStem);
      stem.rotation.z = Math.PI * 0.5;
      stem.position.set(-0.74, 0, 0);
      g.add(stem);
      break;
    }

    case 'rib': {
      // Big savory diagonal-scored BBQ rib / sweet potato slab (super prominent in the video)
      const slab = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.86, 8, 16), mats.rib);
      slab.rotation.z = Math.PI * 0.5;
      slab.scale.set(0.88, 1.0, 1.38);
      g.add(slab);

      const lump = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mats.rib);
      lump.scale.set(1.5, 0.65, 1.05);
      lump.position.set(0.12, 0.06, 0.08);
      g.add(lump);
      break;
    }

    case 'lobster': {
      // Bright glossy red spicy crayfish / lobster
      const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), mats.lobster);
      thorax.scale.set(1.45, 0.8, 0.92);
      thorax.position.set(-0.18, 0.02, 0);
      g.add(thorax);

      // Segmented curved tail
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Mesh(new THREE.SphereGeometry(0.18 - i * 0.022, 12, 10), mats.lobster);
        seg.scale.set(0.95, 0.7, 1.05 - i * 0.08);
        seg.position.set(0.12 + i * 0.14, 0.01 - i * 0.015, 0);
        g.add(seg);
      }

      // Tail fan
      [-0.1, 0, 0.1].forEach((zOff) => {
        const fin = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), mats.lobster);
        fin.scale.set(1.3, 0.25, 0.7);
        fin.position.set(0.68, -0.04, zOff);
        fin.rotation.y = zOff * 2.5;
        g.add(fin);
      });

      // Two big front claws
      [-1, 1].forEach((side) => {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 8), mats.lobster);
        arm.rotation.z = Math.PI * 0.45;
        arm.rotation.y = side * -0.45;
        arm.position.set(-0.36, 0.0, side * 0.24);
        g.add(arm);

        const claw = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), mats.lobster);
        claw.scale.set(1.5, 0.65, 0.85);
        claw.position.set(-0.56, 0.02, side * 0.32);
        claw.rotation.y = side * 0.2;
        g.add(claw);

        // Antennae
        const antCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.46, 0.06, side * 0.06),
          new THREE.Vector3(-0.68, 0.12, side * 0.18),
          new THREE.Vector3(-0.82, 0.05, side * 0.34),
        ]);
        const ant = new THREE.Mesh(new THREE.TubeGeometry(antCurve, 8, 0.016, 6, false), mats.lobster);
        g.add(ant);

        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), mats.eyeBlack);
        eye.position.set(-0.46, 0.09, side * 0.09);
        g.add(eye);
      });
      break;
    }

    case 'sausage': {
      // Glossy red-orange scored hotdog sausage
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.94, 8, 16), mats.sausage);
      body.rotation.z = Math.PI * 0.5;
      g.add(body);

      [-1, 1].forEach((side) => {
        const knot = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.1, 8), mats.sausage);
        knot.rotation.z = side * Math.PI * 0.5;
        knot.position.set(side * 0.66, 0, 0);
        g.add(knot);
      });
      break;
    }

    case 'skewer': {
      // Bamboo skewer with 4 charred cumin meat chunks
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.016, 1.72, 8), mats.skewerStick);
      stick.rotation.z = Math.PI * 0.5;
      g.add(stick);

      const offsets = [-0.46, -0.17, 0.12, 0.41];
      offsets.forEach((x, idx) => {
        const chunk = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.21, 0.25), mats.skewerMeat);
        chunk.position.set(x, 0, 0);
        chunk.rotation.set(idx * 0.35, idx * 0.45, idx * 0.18);
        chunk.scale.set(0.95 + (idx % 2) * 0.12, 0.9, 1.0 + ((idx + 1) % 2) * 0.14);
        g.add(chunk);
      });
      break;
    }

    case 'garlic': {
      // Plump roasted garlic bulb with golden skin
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 14), mats.garlic);
      bulb.scale.set(1.06, 0.86, 1.06);
      bulb.position.y = -0.04;
      g.add(bulb);

      // Subtle clove bumps around equator
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const clove = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), mats.garlic);
        clove.scale.set(0.9, 1.15, 0.9);
        clove.position.set(Math.cos(a) * 0.22, -0.05, Math.sin(a) * 0.22);
        g.add(clove);
      }

      const stem = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.32, 10), mats.garlicStem);
      stem.position.y = 0.34;
      g.add(stem);
      break;
    }

    case 'mushroom': {
      // Shiitake mushroom with crisp 3D cross-star score on top (always readable!)
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.41, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), mats.mushroomCap);
      cap.scale.set(1.05, 0.72, 1.05);
      cap.position.y = -0.02;
      g.add(cap);

      // Iconic white star cross-cut strips hugging the cap dome
      for (let i = 0; i < 3; i++) {
        const cut = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), mats.mushroomCut);
        cut.scale.set(1.08, 0.16, 0.20);
        cut.position.y = 0.245;
        cut.rotation.y = (i * Math.PI) / 3;
        g.add(cut);
      }

      const underside = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.32, 0.08, 16), mats.mushroomStem);
      underside.position.y = -0.05;
      g.add(underside);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.32, 10), mats.mushroomStem);
      stem.position.y = -0.22;
      g.add(stem);
      break;
    }

    case 'drumstick': {
      // Plump glazed BBQ chicken drumstick with exposed bone
      const meat = new THREE.Mesh(new THREE.SphereGeometry(0.30, 16, 12), mats.roastChicken);
      meat.scale.set(1.38, 0.88, 0.92);
      meat.position.set(-0.22, 0, 0);
      g.add(meat);

      const taper = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.08, 0.36, 10), mats.roastChicken);
      taper.rotation.z = Math.PI * 0.5;
      taper.position.set(0.18, 0, 0);
      g.add(taper);

      const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.34, 8), mats.bone);
      bone.rotation.z = Math.PI * 0.5;
      bone.position.set(0.48, 0, 0);
      g.add(bone);

      [-0.04, 0.04].forEach((zOff) => {
        const k = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), mats.bone);
        k.position.set(0.64, 0, zOff);
        g.add(k);
      });
      break;
    }

    case 'fish': {
      // Grilled slender saury / mackerel fish
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), mats.fish);
      body.scale.set(2.9, 0.55, 0.85);
      g.add(body);

      // Tail fin V shape
      [-1, 1].forEach((side) => {
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.32, 6), mats.fish);
        fin.rotation.z = Math.PI * 0.5;
        fin.rotation.y = side * 0.45;
        fin.scale.set(0.35, 1, 1);
        fin.position.set(0.74, 0, side * 0.11);
        g.add(fin);
      });

      // Eye
      [-1, 1].forEach((side) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), mats.eyeBlack);
        eye.position.set(-0.48, 0.04, side * 0.12);
        g.add(eye);
      });
      break;
    }

    case 'pepper': {
      // Shiny bright red chili pepper with green curved stem
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.42, 0.06, 0.04),
        new THREE.Vector3(-0.1, 0.0, -0.02),
        new THREE.Vector3(0.28, 0.04, -0.08),
        new THREE.Vector3(0.58, 0.12, -0.14),
      ]);
      const geo = new THREE.TubeGeometry(curve, 16, 0.13, 10, false);
      // Taper tube towards tip
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const t = Math.max(0, Math.min(1, (x + 0.42) / 1.0));
        const taper = 1.0 - t * 0.78;
        const p = curve.getPoint(t);
        pos.setY(i, p.y + (pos.getY(i) - p.y) * taper);
        pos.setZ(i, p.z + (pos.getZ(i) - p.z) * taper);
      }
      geo.computeVertexNormals();
      const body = new THREE.Mesh(geo, mats.pepper);
      g.add(body);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mats.pepper);
      cap.position.set(-0.42, 0.06, 0.04);
      g.add(cap);

      const stemCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.48, 0.08, 0.04),
        new THREE.Vector3(-0.62, 0.16, 0.08),
        new THREE.Vector3(-0.72, 0.18, 0.14),
      ]);
      const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 6, 0.03, 6, false), mats.pepperStem);
      g.add(stem);
      break;
    }

    default: {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.6), mats.roastChicken);
      g.add(box);
    }
  }

  enableShadows(g);
  return g;
}

// Render crisp 3D thumbnails of each BBQ item for the bottom 7-slot tray so they match the 3D scene 100%!
export function generateItemIcons(mats) {
  const icons = {};
  const size = 160;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
  camera.position.set(0, 2.25, 1.9);
  camera.lookAt(0, 0, 0);

  const amb = new THREE.HemisphereLight(0xfff7ea, 0x8d6e53, 1.15);
  scene.add(amb);

  const key = new THREE.DirectionalLight(0xffffff, 1.9);
  key.position.set(2.5, 5, 3.2);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xffdfb8, 0.9);
  rim.position.set(-2.5, 2.5, -2.5);
  scene.add(rim);

  for (const item of ITEM_TYPES) {
    const holder = new THREE.Group();
    const mesh = buildItemMesh(item.id, mats);

    // Friendly iconic orientation per item so slot icons pop like the video
    if (item.id === 'goose') {
      camera.position.set(0, 0.65, 2.55);
      camera.lookAt(-0.04, 0.08, 0);
      mesh.rotation.set(0.08, -0.55, 0);
    } else if (item.id === 'chicken') {
      camera.position.set(0, 2.45, 1.85);
      camera.lookAt(0, 0, 0);
      mesh.rotation.set(0.18, 0.35, -0.25);
    } else if (item.id === 'corn' || item.id === 'sausage' || item.id === 'skewer' || item.id === 'fish' || item.id === 'pepper') {
      camera.position.set(0, 2.4, 1.55);
      camera.lookAt(0, 0, 0);
      mesh.rotation.set(0.15, 0.1, -0.78);
    } else if (item.id === 'lobster') {
      camera.position.set(0, 2.45, 1.45);
      camera.lookAt(0, 0, 0);
      mesh.rotation.set(0.15, 0, -0.68);
    } else if (item.id === 'mushroom' || item.id === 'garlic') {
      camera.position.set(0, 1.8, 1.8);
      camera.lookAt(0, -0.02, 0);
      mesh.rotation.set(0.28, 0.4, 0);
    } else {
      camera.position.set(0, 2.35, 1.75);
      camera.lookAt(0, 0, 0);
      mesh.rotation.set(0.18, 0.3, -0.35);
    }

    // Auto fit bounding box so every icon fills the slot evenly
    holder.add(mesh);
    const box = new THREE.Box3().setFromObject(holder);
    const sizeVec = new THREE.Vector3();
    box.getSize(sizeVec);
    const center = new THREE.Vector3();
    box.getCenter(center);
    mesh.position.sub(center);
    const maxDim = Math.max(sizeVec.x, sizeVec.y, sizeVec.z);
    const fitScale = 1.05 / (maxDim || 1);
    holder.scale.setScalar(fitScale);

    scene.add(holder);
    renderer.render(scene, camera);
    icons[item.id] = renderer.domElement.toDataURL('image/png');
    scene.remove(holder);
  }

  renderer.dispose();
  return icons;
}

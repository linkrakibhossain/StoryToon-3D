import * as THREE from 'three';
import type { EnvironmentId, TimeOfDay, WeatherType } from '../types/studio';
import { getGroundTexture } from './textures';

export interface BuiltEnvironment {
  id: EnvironmentId;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  group: THREE.Group;
  skyColor: string;
  fogColor: string;
  clouds: THREE.Group;
  rainMesh: THREE.InstancedMesh | null;
  starsMesh: THREE.InstancedMesh | null;
  moonMesh: THREE.Group | null;
  dispose: () => void;
}

export function buildEnvironment(
  id: EnvironmentId,
  timeOfDay: TimeOfDay = 'day',
  weather: WeatherType = 'clear'
): BuiltEnvironment {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const group = new THREE.Group();
  group.name = `env-${id}-${timeOfDay}-${weather}`;

  // Sky & Fog Palette based on TimeOfDay and Weather
  let skyColor = '#7DD3FC';
  let fogColor = '#BAE6FD';

  if (timeOfDay === 'night') {
    skyColor = '#0B122B';
    fogColor = '#141E3E';
  } else if (timeOfDay === 'sunset') {
    skyColor = '#FB923C';
    fogColor = '#FDBA74';
  } else if (weather === 'rainy') {
    skyColor = '#64748B';
    fogColor = '#94A3B8';
  } else if (weather === 'cloudy') {
    skyColor = '#93C5FD';
    fogColor = '#CBD5E1';
  }

  const isIndoor =
    id === 'living_room' ||
    id === 'kitchen' ||
    id === 'bedroom' ||
    id === 'school';

  // Shared materials
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#784B2A', roughness: 0.88 }));
  const pineMat = trackMat(new THREE.MeshStandardMaterial({ color: '#2F855A', roughness: 0.8 }));
  const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: '#48BB78', roughness: 0.78 }));
  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.85 }));
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: '#9C6644', roughness: 0.82 }));
  const litWinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FEF08A',
      emissive: '#F59E0B',
      emissiveIntensity: timeOfDay === 'night' ? 0.95 : 0.25,
      roughness: 0.3,
    })
  );

  // Extended outdoor ground (or indoor floor base)
  const grassTex = getGroundTexture('grass').clone();
  grassTex.needsUpdate = true;
  grassTex.repeat.set(16, 16);
  const grassMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: grassTex,
      color: id === 'beach' ? '#FDE68A' : '#FFFFFF',
      roughness: 0.92,
    })
  );

  const ground = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(48, 48)), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  if (!isIndoor) {
    const hillMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: id === 'mountain' ? '#64748B' : id === 'beach' ? '#FCD34D' : '#3E8E41',
        roughness: 0.9,
      })
    );
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const dist = 22 + (i % 3) * 4;
      const hill = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(5.5 + (i % 2) * 2.5, 14, 10)),
        hillMat
      );
      hill.position.set(Math.cos(angle) * dist, -1.6, Math.sin(angle) * dist);
      hill.scale.set(1.6, id === 'mountain' ? 1.25 : 0.55, 1.4);
      hill.receiveShadow = true;
      group.add(hill);
    }
  }

  const addCartoonTree = (x: number, z: number, scale = 1, pine = false) => {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);

    const trunk = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 1.6, 10)),
      trunkMat
    );
    trunk.position.y = 0.8;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    if (pine) {
      for (let tier = 0; tier < 3; tier++) {
        const cone = new THREE.Mesh(
          trackGeo(new THREE.ConeGeometry(1.15 - tier * 0.25, 1.35, 12)),
          pineMat
        );
        cone.position.y = 1.7 + tier * 0.78;
        cone.castShadow = true;
        cone.receiveShadow = true;
        tree.add(cone);
      }
    } else {
      for (const [px, py, pz, r] of [
        [0, 2.1, 0, 0.95],
        [-0.55, 1.85, 0.25, 0.65],
        [0.58, 1.9, -0.2, 0.68],
        [0.1, 2.55, 0.15, 0.62],
      ]) {
        const puff = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(r, 12, 10)), leafMat);
        puff.position.set(px, py, pz);
        puff.castShadow = true;
        puff.receiveShadow = true;
        tree.add(puff);
      }
    }
    group.add(tree);
  };

  const addFlowerCluster = (x: number, z: number, petalColor: string) => {
    const cluster = new THREE.Group();
    cluster.position.set(x, 0, z);
    const petalMat = trackMat(new THREE.MeshStandardMaterial({ color: petalColor, roughness: 0.6 }));
    const centerMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.5 }));
    for (let i = 0; i < 3; i++) {
      const ox = (i - 1) * 0.12;
      const oz = ((i % 2) - 0.5) * 0.12;
      const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.02, 0.24, 6)), leafMat);
      stem.position.set(ox, 0.12, oz);
      const bloom = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 8, 8)), petalMat);
      bloom.scale.set(1.2, 0.55, 1.2);
      bloom.position.set(ox, 0.25, oz);
      const core = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.03, 6, 6)), centerMat);
      core.position.set(ox, 0.27, oz);
      cluster.add(stem, bloom, core);
    }
    group.add(cluster);
  };

  const addCottage = (x: number, z: number, rotY: number, wallColor: string, roofColor: string, scale = 1) => {
    const house = new THREE.Group();
    house.position.set(x, 0, z);
    house.rotation.y = rotY;
    house.scale.setScalar(scale);

    const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.78 }));
    const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.68 }));

    const basePlinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.22, 2.8)), stoneMat);
    basePlinth.position.y = 0.11;
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 2.2, 2.6)), wallMat);
    body.position.y = 1.32;
    body.castShadow = true;
    body.receiveShadow = true;
    const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.55, 1.5, 4)), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 3.15;
    roof.castShadow = true;
    const door = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 1.25, 0.12)), woodMat);
    door.position.set(0, 0.85, 1.32);
    house.add(basePlinth, body, roof, door);

    for (const wx of [-0.92, 0.92]) {
      const pane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.45, 0.12)), litWinMat);
      pane.position.set(wx, 1.45, 1.32);
      house.add(pane);
    }
    group.add(house);
  };

  const buildIndoorRoom = (
    floorColor: string,
    wallColor: string,
    windowSkyColor: string
  ) => {
    const floorMat = trackMat(new THREE.MeshStandardMaterial({ color: floorColor, roughness: 0.75 }));
    const floor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10, 0.08, 8)), floorMat);
    floor.position.set(0, 0.04, 0);
    floor.receiveShadow = true;
    group.add(floor);

    const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.85 }));
    // Left and right panels framing an open window view to the sky/moon!
    const leftWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 4.4, 0.2)), wallMat);
    leftWall.position.set(-3.2, 2.2, -3.5);
    const rightWall = leftWall.clone();
    rightWall.position.x = 3.2;
    const topWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 1.3, 0.2)), wallMat);
    topWall.position.set(0, 3.75, -3.5);
    const bottomWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 1.15, 0.2)), wallMat);
    bottomWall.position.set(0, 0.575, -3.5);
    const winFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.9, 0.08, 0.26)), woodMat);
    winFrame.position.set(0, 1.16, -3.48);

    const skyBackdrop = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2.6, 1.9)),
      trackMat(new THREE.MeshBasicMaterial({ color: windowSkyColor }))
    );
    skyBackdrop.position.set(0, 2.15, -3.7);
    group.add(leftWall, rightWall, topWall, bottomWall, winFrame, skyBackdrop);
  };

  // Build specific environment props
  switch (id) {
    case 'village': {
      const cobbleTex = getGroundTexture('cobble').clone();
      cobbleTex.needsUpdate = true;
      cobbleTex.repeat.set(5, 5);
      const sq = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(5.5, 32)),
        trackMat(new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.9 }))
      );
      sq.rotation.x = -Math.PI / 2;
      sq.position.y = 0.02;
      sq.receiveShadow = true;
      group.add(sq);
      addCottage(-4.6, -4.5, 0.42, '#FEF3C7', '#DC2626', 1.0);
      addCottage(0.2, -6.2, 0, '#E0F2FE', '#2563EB', 0.95);
      addCottage(4.8, -4.3, -0.45, '#FCE7F3', '#EA580C', 1.0);
      addCartoonTree(-6.5, -1.2, 1.05, false);
      addCartoonTree(6.5, -1.0, 1.1, false);
      addFlowerCluster(2.8, -2.0, '#F59E0B');
      break;
    }

    case 'farm': {
      // Agricultural soil beds + rows of green & golden crops + red barn
      const soilMat = trackMat(new THREE.MeshStandardMaterial({ color: '#784B2A', roughness: 0.95 }));
      const cropMat = trackMat(new THREE.MeshStandardMaterial({ color: '#65A30D', roughness: 0.8 }));
      const wheatMat = trackMat(new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.8 }));
      for (const rowZ of [-2.4, -1.6, 1.6, 2.4]) {
        const bed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 0.08, 0.55)), soilMat);
        bed.position.set(0, 0.04, rowZ);
        bed.receiveShadow = true;
        group.add(bed);
        for (let cx = -3.1; cx <= 3.1; cx += 0.62) {
          const plant = new THREE.Mesh(
            trackGeo(new THREE.ConeGeometry(0.18, 0.55, 8)),
            rowZ < 0 ? cropMat : wheatMat
          );
          plant.position.set(cx, 0.34, rowZ);
          plant.castShadow = true;
          group.add(plant);
        }
      }
      // Red barn in back
      addCottage(-3.8, -5.2, 0.25, '#DC2626', '#7F1D1D', 1.25);
      // Wooden fence
      for (let fx = -5; fx <= 5; fx += 1.1) {
        const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.75, 0.12)), woodMat);
        post.position.set(fx, 0.375, -3.5);
        group.add(post);
      }
      const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5, 0.08, 0.08)), woodMat);
      rail.position.set(0, 0.58, -3.5);
      group.add(rail);
      addCartoonTree(5.2, -4.4, 1.1, false);
      break;
    }

    case 'garden': {
      const cobbleTex = getGroundTexture('cobble').clone();
      cobbleTex.needsUpdate = true;
      cobbleTex.repeat.set(4, 4);
      const plaza = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(4.6, 36)),
        trackMat(new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.88 }))
      );
      plaza.rotation.x = -Math.PI / 2;
      plaza.position.y = 0.02;
      plaza.receiveShadow = true;
      group.add(plaza);

      // Fountain
      const basin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.4, 1.5, 0.45, 22)), stoneMat);
      basin.position.set(0, 0.225, -4.4);
      const water = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(1.28, 1.28, 0.36, 22)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.15 }))
      );
      water.position.set(0, 0.26, -4.4);
      group.add(basin, water);

      addCartoonTree(-5.4, -4.5, 1.0, false);
      addCartoonTree(5.4, -4.5, 1.05, false);
      const colors = ['#F43F5E', '#A855F7', '#FB923C', '#EC4899', '#38BDF8'];
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        addFlowerCluster(Math.cos(ang) * 4.8, Math.sin(ang) * 4.8, colors[i % colors.length]);
      }
      break;
    }

    case 'forest': {
      const clearing = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(4.2, 32)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#B48A5A', roughness: 0.95 }))
      );
      clearing.rotation.x = -Math.PI / 2;
      clearing.position.y = 0.02;
      clearing.receiveShadow = true;
      group.add(clearing);

      for (const [tx, tz, sc, pine] of [
        [-5.2, -3.5, 1.15, true],
        [-3.4, -5.2, 1.0, false],
        [0.4, -6.0, 1.25, true],
        [3.8, -5.0, 1.1, false],
        [5.5, -3.2, 1.2, true],
        [-6.5, 0.8, 1.05, false],
        [6.4, 1.2, 1.0, true],
      ] as Array<[number, number, number, boolean]>) {
        addCartoonTree(tx, tz, sc, pine);
      }
      addFlowerCluster(-2.5, 1.8, '#F472B6');
      addFlowerCluster(2.7, 1.6, '#FB923C');
      break;
    }

    case 'living_room': {
      buildIndoorRoom('#C28E5C', '#FEF3C7', skyColor);
      // Patterned rug
      const rug = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(4.2, 0.02, 2.8)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.9 }))
      );
      rug.position.set(0, 0.09, 0.2);
      rug.receiveShadow = true;
      // Cozy sofa
      const sofaMat = trackMat(new THREE.MeshStandardMaterial({ color: '#0F766E', roughness: 0.8 }));
      const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.42, 0.9)), sofaMat);
      seat.position.set(0, 0.29, -2.3);
      seat.castShadow = true;
      const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.65, 0.24)), sofaMat);
      back.position.set(0, 0.65, -2.65);
      // Warm standing lamp
      const lampPost = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.08, 1.6, 8)), woodMat);
      lampPost.position.set(2.5, 0.85, -2.4);
      const shade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 0.35, 12)), litWinMat);
      shade.position.set(2.5, 1.7, -2.4);
      group.add(rug, seat, back, lampPost, shade);
      break;
    }

    case 'kitchen': {
      buildIndoorRoom('#E2E8F0', '#FFEDD5', skyColor);
      const counterMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.5 }));
      const counter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.9, 0.85)), counterMat);
      counter.position.set(-2.3, 0.49, -2.7);
      counter.castShadow = true;
      const fridge = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.95, 2.1, 0.85)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.35, metalness: 0.25 }))
      );
      fridge.position.set(2.6, 1.09, -2.7);
      fridge.castShadow = true;
      group.add(counter, fridge);
      break;
    }

    case 'bedroom': {
      buildIndoorRoom('#B48A5A', '#EDE9FE', skyColor);
      // Bed with pillow & blanket
      const bedFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 0.35, 1.8)), woodMat);
      bedFrame.position.set(-2.0, 0.25, -2.1);
      const blanket = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.15, 0.2, 1.65)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#6366F1', roughness: 0.85 }))
      );
      blanket.position.set(-2.0, 0.48, -2.1);
      const pillow = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.65, 0.16, 0.45)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.8 }))
      );
      pillow.position.set(-2.65, 0.62, -2.1);
      const nightstand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.55, 0.55)), woodMat);
      nightstand.position.set(-0.4, 0.35, -2.5);
      const lamp = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 12, 10)), litWinMat);
      lamp.position.set(-0.4, 0.78, -2.5);
      group.add(bedFrame, blanket, pillow, nightstand, lamp);
      break;
    }

    case 'city': {
      const roadTex = getGroundTexture('road').clone();
      roadTex.needsUpdate = true;
      roadTex.repeat.set(1, 14);
      const roadMesh = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(4.8, 64)),
        trackMat(new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88 }))
      );
      roadMesh.rotation.x = -Math.PI / 2;
      roadMesh.rotation.z = Math.PI / 2;
      roadMesh.position.set(0, 0.025, 0.3);
      roadMesh.receiveShadow = true;
      group.add(roadMesh);

      const buildingColors = ['#60A5FA', '#F472B6', '#FBBF24', '#34D399', '#A78BFA'];
      for (let i = 0; i < 6; i++) {
        const bx = -7.5 + i * 3.0;
        const bh = 3.6 + (i % 3) * 1.6;
        const bldg = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.3, bh, 2.4)),
          trackMat(new THREE.MeshStandardMaterial({ color: buildingColors[i % buildingColors.length], roughness: 0.7 }))
        );
        bldg.position.set(bx, bh / 2, -4.8);
        bldg.castShadow = true;
        bldg.receiveShadow = true;
        group.add(bldg);
        for (let wy = 1.0; wy < bh - 0.5; wy += 0.9) {
          const w = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.38, 2.44)), litWinMat);
          w.position.set(bx, wy, -4.8);
          group.add(w);
        }
      }
      // Streetlamps
      for (const lx of [-3.5, 3.5]) {
        const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.07, 2.8, 8)), stoneMat);
        pole.position.set(lx, 1.4, -2.5);
        const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 10, 10)), litWinMat);
        bulb.position.set(lx, 2.85, -2.5);
        group.add(pole, bulb);
      }
      break;
    }

    case 'shop': {
      const cobbleTex = getGroundTexture('cobble').clone();
      cobbleTex.needsUpdate = true;
      cobbleTex.repeat.set(5, 5);
      const lane = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(5.5, 32)),
        trackMat(new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.9 }))
      );
      lane.rotation.x = -Math.PI / 2;
      lane.position.y = 0.02;
      lane.receiveShadow = true;
      group.add(lane);

      for (const [sx, awningColor] of [
        [-3.0, '#EF4444'],
        [3.0, '#0EA5E9'],
      ] as Array<[number, string]>) {
        const stall = new THREE.Group();
        stall.position.set(sx, 0, -2.7);
        const table = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.8, 0.9)), woodMat);
        table.position.y = 0.4;
        table.castShadow = true;
        const awning = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.3, 0.14, 1.2)),
          trackMat(new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.6 }))
        );
        awning.position.set(0, 1.85, 0.1);
        awning.rotation.x = 0.2;
        for (const px of [-0.95, 0.95]) {
          const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 1.85, 8)), woodMat);
          post.position.set(px, 0.925, -0.35);
          stall.add(post);
        }
        stall.add(table, awning);
        group.add(stall);
      }
      addCottage(0, -5.6, 0, '#FEF3C7', '#EA580C', 1.15);
      break;
    }

    case 'school': {
      buildIndoorRoom('#D9B98B', '#FEF9C3', skyColor);
      const board = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(3.4, 1.5, 0.1)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#14532D', roughness: 0.7 }))
      );
      board.position.set(0, 2.0, -3.35);
      group.add(board);
      for (const dx of [-1.6, 1.6]) {
        const desk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.65, 0.65)), woodMat);
        desk.position.set(dx, 0.36, -1.8);
        desk.castShadow = true;
        group.add(desk);
      }
      break;
    }

    case 'park': {
      addCartoonTree(-5.2, -3.5, 1.1, false);
      addCartoonTree(5.2, -3.5, 1.15, false);
      // Colorful Playground Slide
      const slide = new THREE.Group();
      slide.position.set(-2.9, 0, -2.5);
      slide.rotation.y = 0.4;
      const chute = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.6, 0.08, 1.9)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.35 }))
      );
      chute.position.set(0, 0.78, 0.4);
      chute.rotation.x = 0.58;
      chute.castShadow = true;
      const ladder = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 1.35, 0.1)), stoneMat);
      ladder.position.set(0, 0.675, -0.45);
      slide.add(chute, ladder);
      group.add(slide);
      // Swing frame
      const swing = new THREE.Group();
      swing.position.set(2.8, 0, -2.6);
      swing.rotation.y = -0.35;
      const topBar = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.5 }))
      );
      topBar.rotation.z = Math.PI / 2;
      topBar.position.y = 1.9;
      for (const sx of [-0.95, 0.95]) {
        const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 8)), stoneMat);
        leg.position.set(sx, 0.95, 0);
        swing.add(leg);
      }
      swing.add(topBar);
      group.add(swing);
      addFlowerCluster(-1.8, 1.8, '#EC4899');
      addFlowerCluster(1.8, 1.8, '#38BDF8');
      break;
    }

    case 'mountain': {
      const rockMat = trackMat(new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.88 }));
      const snowMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.6 }));
      for (const [mx, mz, mr, mh] of [
        [-5.2, -8.5, 3.8, 7.2],
        [0.4, -10.0, 4.6, 9.0],
        [5.8, -8.2, 3.6, 6.8],
      ]) {
        const peak = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(mr, mh, 7)), rockMat);
        peak.position.set(mx, mh / 2 - 0.5, mz);
        peak.castShadow = true;
        const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(mr * 0.42, mh * 0.36, 7)), snowMat);
        cap.position.set(mx, mh * 0.82 - 0.5, mz);
        group.add(peak, cap);
      }
      addCartoonTree(-4.2, -3.2, 1.1, true);
      addCartoonTree(4.3, -3.0, 1.0, true);
      break;
    }

    case 'river': {
      const riverMat = trackMat(
        new THREE.MeshStandardMaterial({ color: '#0EA5E9', roughness: 0.15, metalness: 0.15 })
      );
      const river = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(48, 4.4)), riverMat);
      river.rotation.x = -Math.PI / 2;
      river.position.set(0, 0.03, -2.8);
      group.add(river);
      // Wooden dock
      const dock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.14, 1.9)), woodMat);
      dock.position.set(0, 0.12, -0.8);
      dock.receiveShadow = true;
      group.add(dock);
      addCartoonTree(-5.2, -5.8, 1.1, false);
      addCartoonTree(5.2, -5.8, 1.0, true);
      break;
    }

    case 'beach': {
      const ocean = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(48, 22)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.18 }))
      );
      ocean.rotation.x = -Math.PI / 2;
      ocean.position.set(0, 0.025, -13);
      group.add(ocean);

      // Palm trees
      for (const [px, pz] of [
        [-4.2, -3.2],
        [4.5, -3.4],
      ]) {
        const palm = new THREE.Group();
        palm.position.set(px, 0, pz);
        const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 2.8, 8)), woodMat);
        trunk.position.y = 1.4;
        trunk.rotation.z = px < 0 ? -0.14 : 0.14;
        palm.add(trunk);
        for (let f = 0; f < 5; f++) {
          const frond = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 1.35, 6)), leafMat);
          frond.position.set(px < 0 ? 0.2 : -0.2, 2.8, 0);
          frond.rotation.z = Math.PI / 2.4;
          frond.rotation.y = (f / 5) * Math.PI * 2;
          palm.add(frond);
        }
        group.add(palm);
      }
      break;
    }
  }

  // Clouds (for clear/cloudy/sunset/rainy outdoor scenes)
  const clouds = new THREE.Group();
  const cloudMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: weather === 'rainy' ? '#94A3B8' : timeOfDay === 'night' ? '#334155' : '#FFFFFF',
      roughness: 0.9,
    })
  );
  const cloudCount = weather === 'cloudy' || weather === 'rainy' ? 9 : 5;
  for (let i = 0; i < cloudCount; i++) {
    const cloud = new THREE.Group();
    cloud.position.set(-16 + i * 4.5, 7.2 + (i % 3) * 1.1, -12 - (i % 2) * 3.5);
    for (const [cx, cy, r] of [
      [-0.6, 0, 0.55],
      [0, 0.25, 0.72],
      [0.65, 0.05, 0.5],
    ]) {
      const puff = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(r, 10, 8)), cloudMat);
      puff.position.set(cx, cy, 0);
      puff.scale.set(1.25, 0.85, 0.9);
      cloud.add(puff);
    }
    clouds.add(cloud);
  }
  group.add(clouds);

  // Nighttime Moon & Twinkling Stars
  let moonMesh: THREE.Group | null = null;
  let starsMesh: THREE.InstancedMesh | null = null;
  if (timeOfDay === 'night') {
    moonMesh = new THREE.Group();
    moonMesh.position.set(2.2, 4.9, -11.5);
    const moonMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#FEF9C3' })
    );
    const haloMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#FDE68A', transparent: true, opacity: 0.25 })
    );
    const orb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.95, 20, 16)), moonMat);
    const halo = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.35, 16, 12)), haloMat);
    moonMesh.add(orb, halo);
    group.add(moonMesh);

    const starCount = 65;
    starsMesh = new THREE.InstancedMesh(
      trackGeo(new THREE.OctahedronGeometry(0.08, 0)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#F8FAFC' })),
      starCount
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < starCount; i++) {
      const sx = ((Math.sin(i * 19.3) * 43758.5) % 1) * 26;
      const sy = 3.2 + Math.abs((Math.cos(i * 41.7) * 9182.1) % 1) * 7.5;
      const sz = -10 - Math.abs((Math.sin(i * 7.1) * 1234.5) % 1) * 8;
      dummy.position.set(sx, sy, sz);
      dummy.scale.setScalar(0.6 + (i % 3) * 0.45);
      dummy.updateMatrix();
      starsMesh.setMatrixAt(i, dummy.matrix);
    }
    starsMesh.instanceMatrix.needsUpdate = true;
    starsMesh.computeBoundingSphere();
    group.add(starsMesh);
  }

  // Animated 3D Rain Streaks when weather === 'rainy'
  let rainMesh: THREE.InstancedMesh | null = null;
  if (weather === 'rainy' && !isIndoor) {
    const dropCount = 140;
    rainMesh = new THREE.InstancedMesh(
      trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 4)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#BAE6FD', transparent: true, opacity: 0.55 })),
      dropCount
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < dropCount; i++) {
      const rx = ((Math.sin(i * 23.1) * 9123.7) % 1) * 8;
      const ry = Math.abs((Math.cos(i * 11.7) * 4312.3) % 1) * 8;
      const rz = ((Math.sin(i * 53.9) * 3192.1) % 1) * 6;
      dummy.position.set(rx, ry, rz);
      dummy.updateMatrix();
      rainMesh.setMatrixAt(i, dummy.matrix);
    }
    rainMesh.instanceMatrix.needsUpdate = true;
    rainMesh.frustumCulled = false;
    group.add(rainMesh);
  }

  const dispose = () => {
    grassTex.dispose();
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    id,
    timeOfDay,
    weather,
    group,
    skyColor,
    fogColor,
    clouds,
    rainMesh,
    starsMesh,
    moonMesh,
    dispose,
  };
}

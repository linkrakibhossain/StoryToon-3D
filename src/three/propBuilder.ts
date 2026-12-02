import * as THREE from 'three';
import type { StoryPropId } from '../types/studio';

export interface BuiltStoryProps {
  group: THREE.Group;
  dispose: () => void;
}

export function buildStoryProps(propIds: StoryPropId[]): BuiltStoryProps {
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
  group.name = 'story-props';

  const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: '#9C6644', roughness: 0.8 }));
  const metalMat = trackMat(new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.35, metalness: 0.7 }));
  const tireMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.85 }));
  const glassMat = trackMat(new THREE.MeshStandardMaterial({ color: '#BAE6FD', roughness: 0.15, metalness: 0.1 }));

  const addWheel = (parent: THREE.Group, x: number, y: number, z: number, r: number) => {
    const wheel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(r, r, 0.22, 16)), tireMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, y, z);
    wheel.castShadow = true;
    const hub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.24, 12)), metalMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(x, y, z);
    parent.add(wheel, hub);
  };

  for (const id of propIds) {
    if (id === 'car') {
      const car = new THREE.Group();
      car.position.set(-2.35, 0, -1.2);
      car.rotation.y = 0.45;
      const paint = trackMat(new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.35, metalness: 0.2 }));
      const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.55, 2.7)), paint);
      chassis.position.y = 0.55;
      chassis.castShadow = true;
      const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 0.52, 1.45)), paint);
      cabin.position.set(0, 1.05, -0.1);
      cabin.castShadow = true;
      const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 0.38, 1.5)), glassMat);
      windshield.position.set(0, 1.04, -0.1);
      const lightMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FEF08A', emissive: '#FACC15', emissiveIntensity: 0.6 }));
      for (const lx of [-0.48, 0.48]) {
        const hl = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 10, 8)), lightMat);
        hl.position.set(lx, 0.58, 1.35);
        car.add(hl);
      }
      addWheel(car, -0.78, 0.3, 0.82, 0.3);
      addWheel(car, 0.78, 0.3, 0.82, 0.3);
      addWheel(car, -0.78, 0.3, -0.82, 0.3);
      addWheel(car, 0.78, 0.3, -0.82, 0.3);
      car.add(chassis, cabin, windshield);
      group.add(car);
    } else if (id === 'tractor') {
      const tractor = new THREE.Group();
      tractor.position.set(2.6, 0, -1.5);
      tractor.rotation.y = -0.5;
      const tMat = trackMat(new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.45 }));
      const hood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.65, 1.35)), tMat);
      hood.position.set(0, 0.72, 0.45);
      hood.castShadow = true;
      const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.05, 0.95, 0.95)), tMat);
      cab.position.set(0, 1.15, -0.45);
      cab.castShadow = true;
      const exhaust = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 8)), metalMat);
      exhaust.position.set(0.32, 1.3, 0.85);
      addWheel(tractor, -0.62, 0.46, -0.45, 0.46);
      addWheel(tractor, 0.62, 0.46, -0.45, 0.46);
      addWheel(tractor, -0.55, 0.28, 0.75, 0.28);
      addWheel(tractor, 0.55, 0.28, 0.75, 0.28);
      tractor.add(hood, cab, exhaust);
      group.add(tractor);
    } else if (id === 'saplings') {
      const soilMat = trackMat(new THREE.MeshStandardMaterial({ color: '#6B4423', roughness: 0.95 }));
      const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: '#22C55E', roughness: 0.75 }));
      for (const sx of [-1.5, 0, 1.5]) {
        const mound = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 12, 8)), soilMat);
        mound.scale.set(1.2, 0.35, 1.2);
        mound.position.set(sx, 0.05, 0.72);
        const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.045, 0.52, 8)), woodMat);
        stem.position.set(sx, 0.28, 0.72);
        const crown = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.2, 10, 10)), leafMat);
        crown.position.set(sx, 0.56, 0.72);
        crown.castShadow = true;
        group.add(mound, stem, crown);
      }
    } else if (id === 'watering_can') {
      const can = new THREE.Group();
      can.position.set(-0.45, 0, 0.68);
      const canMat = trackMat(new THREE.MeshStandardMaterial({ color: '#0EA5E9', roughness: 0.4, metalness: 0.3 }));
      const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.26, 14)), canMat);
      body.position.y = 0.13;
      body.castShadow = true;
      const spout = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.04, 0.24, 8)), canMat);
      spout.position.set(0.16, 0.18, 0);
      spout.rotation.z = -0.8;
      can.add(body, spout);
      group.add(can);
    } else if (id === 'shovel') {
      const shovel = new THREE.Group();
      shovel.position.set(0.55, 0, 0.72);
      shovel.rotation.z = 0.22;
      const handle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 8)), woodMat);
      handle.position.y = 0.48;
      const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.22, 0.03)), metalMat);
      blade.position.y = 0.1;
      shovel.add(handle, blade);
      group.add(shovel);
    } else if (id === 'cooking_pot') {
      const pot = new THREE.Group();
      pot.position.set(0, 0.74, -0.95);
      const potMat = trackMat(new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.35, metalness: 0.4 }));
      const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.2, 0.24, 16)), potMat);
      base.position.y = 0.12;
      const lid = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.23, 0.08, 16)), metalMat);
      lid.position.y = 0.28;
      pot.add(base, lid);
      group.add(pot);
    } else if (id === 'dining_table') {
      const table = new THREE.Group();
      table.position.set(0, 0, -0.95);
      const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.08, 0.85)), woodMat);
      top.position.y = 0.7;
      top.castShadow = true;
      top.receiveShadow = true;
      table.add(top);
      for (const [lx, lz] of [
        [-0.65, -0.34],
        [0.65, -0.34],
        [-0.65, 0.34],
        [0.65, 0.34],
      ]) {
        const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 8)), woodMat);
        leg.position.set(lx, 0.35, lz);
        table.add(leg);
      }
      // Cartoon fruit bowl / plates
      const plateMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.3 }));
      for (const px of [-0.42, 0.42]) {
        const plate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.11, 0.03, 14)), plateMat);
        plate.position.set(px, 0.755, 0.08);
        table.add(plate);
      }
      group.add(table);
    } else if (id === 'books_desk') {
      const desk = new THREE.Group();
      desk.position.set(0, 0, 0.65);
      const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 0.06, 0.55)), woodMat);
      top.position.y = 0.58;
      for (const lx of [-0.5, 0.5]) {
        const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.58, 0.45)), metalMat);
        leg.position.set(lx, 0.29, 0);
        desk.add(leg);
      }
      const coverMat = trackMat(new THREE.MeshStandardMaterial({ color: '#2563EB', roughness: 0.6 }));
      const pageMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FFFBEB', roughness: 0.8 }));
      const bookCover = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.03, 0.24)), coverMat);
      bookCover.position.set(0, 0.625, 0);
      const pages = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.29, 0.035, 0.21)), pageMat);
      pages.position.set(0, 0.64, 0);
      desk.add(top, bookCover, pages);
      group.add(desk);
    } else if (id === 'umbrella') {
      const umb = new THREE.Group();
      umb.position.set(-0.25, 1.35, 0.35);
      umb.rotation.z = 0.18;
      const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 8)), metalMat);
      pole.position.y = -0.35;
      const canopyMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.5, side: THREE.DoubleSide }));
      const canopy = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.75, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42)),
        canopyMat
      );
      canopy.position.y = 0.08;
      canopy.castShadow = true;
      umb.add(pole, canopy);
      group.add(umb);
    } else if (id === 'campfire') {
      const fire = new THREE.Group();
      fire.position.set(0, 0, 0.95);
      for (let i = 0; i < 4; i++) {
        const log = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.52, 8)), woodMat);
        log.rotation.z = Math.PI / 2;
        log.rotation.y = (i * Math.PI) / 4;
        log.position.y = 0.06;
        fire.add(log);
      }
      const flameMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FB923C',
          emissive: '#F97316',
          emissiveIntensity: 1.4,
          roughness: 0.4,
        })
      );
      const flame = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.16, 0.42, 10)), flameMat);
      flame.position.y = 0.26;
      const warmLight = new THREE.PointLight('#FB923C', 2.2, 6);
      warmLight.position.y = 0.5;
      fire.add(flame, warmLight);
      group.add(fire);
    } else if (id === 'boat') {
      const boat = new THREE.Group();
      boat.position.set(0, 0.06, -1.65);
      boat.rotation.y = Math.PI / 2;
      const hull = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.65, 0.45, 2.2, 12)), woodMat);
      hull.rotation.x = Math.PI / 2;
      hull.scale.set(1.0, 1.0, 0.55);
      hull.position.y = 0.18;
      hull.castShadow = true;
      boat.add(hull);
      group.add(boat);
    }
  }

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return { group, dispose };
}

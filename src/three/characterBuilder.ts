import * as THREE from 'three';
import type { CharacterConfig } from '../types/studio';
import {
  getContactShadowTexture,
  getFabricPatternTexture,
  getTigerFurTexture,
} from './textures';

export interface CharacterRig {
  config: CharacterConfig;
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftEyebrow: THREE.Mesh;
  rightEyebrow: THREE.Mesh;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  leftShin: THREE.Group;
  rightLeg: THREE.Group;
  rightShin: THREE.Group;
  tailBase: THREE.Group | null;
  tailMid: THREE.Group | null;
  tailTip: THREE.Group | null;
  leftEar: THREE.Group | null;
  rightEar: THREE.Group | null;
  shadowPlane: THREE.Mesh;
  basePelvisY: number;
  sleepProp: THREE.Group;
  dispose: () => void;
}

function makeMat(
  color: string | number,
  opts: Partial<THREE.MeshStandardMaterialParameters> = {}
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.68,
    metalness: 0.04,
    ...opts,
  });
}

function enableShadows(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

export function buildCharacterRig(config: CharacterConfig): CharacterRig {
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

  const root = new THREE.Group();
  root.name = `character-${config.id}`;

  // Ground contact shadow plane
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(1.15, 1.15));
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.015;
  root.add(shadowPlane);

  // Body & Fur Materials
  const isTiger = config.species === 'tiger';
  const isFox = config.species === 'fox';
  const isHuman = config.species === 'human';
  const isFemale = config.gender === 'female' || config.gender === 'child_girl';

  const bodyMat = isTiger
    ? trackMat(
        makeMat('#FFFFFF', {
          map: getTigerFurTexture(config.bodyColor, config.stripeOrAccentColor),
          roughness: 0.82,
        })
      )
    : trackMat(
        makeMat(config.bodyColor, {
          roughness: isHuman ? 0.62 : 0.8,
        })
      );

  const secondaryMat = trackMat(
    makeMat(config.secondaryColor, {
      roughness: 0.84,
    })
  );

  const accentDarkMat = trackMat(
    makeMat(config.stripeOrAccentColor, {
      roughness: 0.75,
    })
  );

  const outfitPrimaryMat = trackMat(
    makeMat(
      config.outfitStyle === 'saree' || config.outfitStyle === 'floral_dress'
        ? '#FFFFFF'
        : config.outfitPrimaryColor,
      {
        map:
          config.outfitStyle === 'saree'
            ? getFabricPatternTexture(
                config.outfitPrimaryColor,
                config.outfitSecondaryColor,
                'saree_border'
              )
            : config.outfitStyle === 'floral_dress'
              ? getFabricPatternTexture(
                  config.outfitPrimaryColor,
                  config.outfitSecondaryColor,
                  'floral'
                )
              : getFabricPatternTexture(
                  config.outfitPrimaryColor,
                  config.outfitSecondaryColor,
                  'woven'
                ),
        roughness: 0.74,
      }
    )
  );

  const outfitSecondaryMat = trackMat(
    makeMat(config.outfitSecondaryColor, { roughness: 0.78 })
  );

  const shoeMat = trackMat(makeMat('#282C34', { roughness: 0.45, metalness: 0.1 }));
  const hairMat = trackMat(makeMat(config.hairColor, { roughness: 0.68 }));

  // Scale container (adult ~1.0, child/cub ~0.72)
  const scaleGroup = new THREE.Group();
  scaleGroup.scale.setScalar(config.scale);
  root.add(scaleGroup);

  // Pelvis (center of hips at y = 0.72 in unscaled space)
  const basePelvisY = 0.72;
  const pelvis = new THREE.Group();
  pelvis.position.set(0, basePelvisY, 0);
  scaleGroup.add(pelvis);

  const pelvisMeshMat =
    isHuman ||
    config.outfitStyle === 'saree' ||
    config.outfitStyle === 'floral_dress' ||
    config.outfitStyle === 'salwar_kameez' ||
    config.outfitStyle === 'modest_tunic'
      ? outfitSecondaryMat
      : config.outfitStyle === 'festive_kurta'
        ? outfitSecondaryMat
        : bodyMat;

  const hipMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.24, 20, 16)),
    pelvisMeshMat
  );
  hipMesh.scale.set(1.06, 0.85, 0.92);
  pelvis.add(hipMesh);

  // Torso group
  const torso = new THREE.Group();
  torso.position.set(0, 0.08, 0);
  pelvis.add(torso);

  const hasClothedTorso =
    isHuman || config.outfitStyle !== 'natural_fur';

  const torsoBaseMat =
    isHuman ||
    config.outfitStyle === 'festive_kurta' ||
    config.outfitStyle === 'floral_dress' ||
    config.outfitStyle === 'saree' ||
    config.outfitStyle === 'salwar_kameez' ||
    config.outfitStyle === 'modest_tunic'
      ? outfitPrimaryMat
      : bodyMat;

  const torsoGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.23, 0.48, 20));
  const torsoMesh = new THREE.Mesh(torsoGeo, torsoBaseMat);
  torsoMesh.position.y = 0.26;
  if (isFemale && isHuman) {
    torsoMesh.scale.set(0.92, 1, 0.85);
  } else {
    torsoMesh.scale.set(1.02, 1, 0.88);
  }
  torso.add(torsoMesh);

  // Chest / shoulder cap
  const chestMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.215, 20, 16)),
    torsoBaseMat
  );
  chestMesh.position.y = 0.46;
  chestMesh.scale.set(isFemale ? 0.94 : 1.08, 0.72, 0.86);
  torso.add(chestMesh);

  // Animal belly patch
  if (!isHuman && config.outfitStyle === 'natural_fur') {
    const belly = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.17, 16, 14)),
      secondaryMat
    );
    belly.position.set(0, 0.25, 0.11);
    belly.scale.set(0.88, 1.35, 0.55);
    torso.add(belly);
  }

  // Outfit details!
  if (config.outfitStyle === 'adventurer_vest') {
    const vestLeft = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.42, 0.36)),
      outfitPrimaryMat
    );
    vestLeft.position.set(-0.12, 0.27, 0.01);
    torso.add(vestLeft);
    const vestRight = vestLeft.clone();
    vestRight.position.x = 0.12;
    torso.add(vestRight);
    const belt = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.235, 0.235, 0.07, 20)),
      outfitSecondaryMat
    );
    belt.position.y = 0.06;
    belt.scale.set(1.03, 1, 0.9);
    torso.add(belt);
  } else if (config.outfitStyle === 'cozy_scarf') {
    const scarfRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.19, 0.055, 12, 24)),
      outfitPrimaryMat
    );
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.set(0, 0.53, 0.02);
    torso.add(scarfRing);
    const scarfTail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.09, 0.28, 0.04)),
      outfitSecondaryMat
    );
    scarfTail.position.set(0.1, 0.4, 0.19);
    scarfTail.rotation.z = -0.18;
    torso.add(scarfTail);
  } else if (config.outfitStyle === 'shirt_trousers' || config.outfitStyle === 'casual_tee') {
    if (config.outfitStyle === 'shirt_trousers') {
      const collarL = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.11, 0.06, 0.14)),
        trackMat(makeMat('#FFFFFF', { roughness: 0.6 }))
      );
      collarL.position.set(-0.07, 0.54, 0.08);
      collarL.rotation.z = -0.35;
      torso.add(collarL);
      const collarR = collarL.clone();
      collarR.position.x = 0.07;
      collarR.rotation.z = 0.35;
      torso.add(collarR);
    }
    const belt = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.228, 0.228, 0.055, 20)),
      shoeMat
    );
    belt.position.y = 0.04;
    belt.scale.set(1.03, 1, 0.9);
    torso.add(belt);
  } else if (
    config.outfitStyle === 'traditional_kurta' ||
    config.outfitStyle === 'festive_kurta'
  ) {
    // Long kurta hem + mandarin collar + gold placket
    const kurtaSkirt = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.225, 0.27, 0.34, 20)),
      outfitPrimaryMat
    );
    kurtaSkirt.position.y = -0.08;
    kurtaSkirt.scale.set(1.04, 1, 0.92);
    torso.add(kurtaSkirt);
    const collar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.12, 0.13, 0.06, 16)),
      outfitSecondaryMat
    );
    collar.position.y = 0.55;
    torso.add(collar);
    const placket = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.055, 0.24, 0.03)),
      outfitSecondaryMat
    );
    placket.position.set(0, 0.41, 0.2);
    torso.add(placket);
  } else if (config.outfitStyle === 'saree') {
    // Fitted blouse torso + draped saree skirt + diagonal pallu drape
    const skirt = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.23, 0.31, 0.62, 22)),
      outfitPrimaryMat
    );
    skirt.position.y = -0.25;
    skirt.scale.set(1.04, 1, 0.94);
    pelvis.add(skirt);

    // Diagonal pallu sash from hip to left shoulder
    const pallu = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.16, 0.62, 0.05)),
      outfitPrimaryMat
    );
    pallu.position.set(-0.02, 0.28, 0.17);
    pallu.rotation.z = 0.42;
    pallu.rotation.x = -0.14;
    torso.add(pallu);

    // Back drape of pallu
    const palluBack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.16, 0.45, 0.04)),
      outfitPrimaryMat
    );
    palluBack.position.set(-0.11, 0.34, -0.16);
    palluBack.rotation.z = -0.15;
    torso.add(palluBack);

    // Waistband border
    const waistBand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.235, 0.235, 0.05, 20)),
      outfitSecondaryMat
    );
    waistBand.position.y = 0.05;
    torso.add(waistBand);
  } else if (
    config.outfitStyle === 'salwar_kameez' ||
    config.outfitStyle === 'floral_dress' ||
    config.outfitStyle === 'modest_tunic'
  ) {
    // Flared kameez / tunic skirt
    const flare = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.22, 0.33, 0.44, 22)),
      outfitPrimaryMat
    );
    flare.position.y = -0.16;
    flare.scale.set(1.02, 1, 0.92);
    pelvis.add(flare);

    if (config.outfitStyle === 'salwar_kameez' || config.accessory === 'dupatta_shawl') {
      const dupatta = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.21, 0.045, 10, 24, Math.PI * 1.35)),
        outfitSecondaryMat
      );
      dupatta.rotation.x = Math.PI / 2.2;
      dupatta.rotation.z = -0.5;
      dupatta.position.set(0, 0.48, 0.04);
      torso.add(dupatta);
    }
  }

  // Neck + Head Group
  const head = new THREE.Group();
  head.position.set(0, 0.58, 0);
  torso.add(head);

  const neck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.085, 0.1, 0.14, 14)),
    isHuman ? bodyMat : secondaryMat
  );
  neck.position.y = 0.02;
  head.add(neck);

  // Head Shape
  const headRadius = isHuman ? 0.255 : 0.275;
  const headSphere = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(headRadius, 24, 20)),
    bodyMat
  );
  headSphere.position.y = 0.27;
  if (isFox) {
    headSphere.scale.set(1.08, 0.94, 1.02);
  } else if (isTiger) {
    headSphere.scale.set(1.12, 0.96, 1.0);
  } else {
    headSphere.scale.set(0.95, 1.05, 0.98);
  }
  head.add(headSphere);

  // Cute Animal Muzzles, Cheeks, Ears & Tails
  let leftEar: THREE.Group | null = null;
  let rightEar: THREE.Group | null = null;

  if (isTiger || isFox) {
    // Cheek ruffs
    const cheekL = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.11, 14, 12)),
      secondaryMat
    );
    cheekL.position.set(-0.22, 0.2, 0.07);
    cheekL.scale.set(0.9, 0.72, 0.7);
    head.add(cheekL);
    const cheekR = cheekL.clone();
    cheekR.position.x = 0.22;
    head.add(cheekR);

    // Snout / muzzle
    const muzzle = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(isFox ? 0.125 : 0.14, 16, 14)),
      secondaryMat
    );
    muzzle.position.set(0, 0.2, isFox ? 0.25 : 0.22);
    muzzle.scale.set(isFox ? 0.92 : 1.18, 0.8, isFox ? 1.25 : 0.95);
    head.add(muzzle);

    // Nose
    const nose = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.045, 12, 10)),
      trackMat(makeMat(isTiger ? '#F472B6' : '#1E1B18', { roughness: 0.35 }))
    );
    nose.position.set(0, 0.24, isFox ? 0.38 : 0.33);
    nose.scale.set(1.15, 0.85, 0.9);
    head.add(nose);

    // Whiskers (subtle cute lines)
    for (const side of [-1, 1]) {
      for (const tilt of [-0.14, 0.08]) {
        const whisker = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.005, 0.004, 0.16, 6)),
          accentDarkMat
        );
        whisker.rotation.z = Math.PI / 2 + side * tilt;
        whisker.position.set(side * 0.19, 0.19 + tilt * 0.1, 0.25);
        head.add(whisker);
      }
    }

    // Ears
    leftEar = new THREE.Group();
    rightEar = new THREE.Group();
    if (isTiger) {
      leftEar.position.set(-0.2, 0.49, -0.02);
      rightEar.position.set(0.2, 0.49, -0.02);
      const earGeo = trackGeo(new THREE.SphereGeometry(0.095, 14, 12));
      const innerGeo = trackGeo(new THREE.SphereGeometry(0.055, 12, 10));
      const lOuter = new THREE.Mesh(earGeo, bodyMat);
      lOuter.scale.set(1, 1, 0.55);
      const lInner = new THREE.Mesh(innerGeo, secondaryMat);
      lInner.position.set(0, 0, 0.035);
      lInner.scale.set(1, 1, 0.45);
      leftEar.add(lOuter, lInner);

      const rOuter = lOuter.clone();
      const rInner = lInner.clone();
      rightEar.add(rOuter, rInner);
    } else {
      // Pointed Fox Ears
      leftEar.position.set(-0.18, 0.48, 0);
      leftEar.rotation.z = 0.24;
      rightEar.position.set(0.18, 0.48, 0);
      rightEar.rotation.z = -0.24;
      const earConeGeo = trackGeo(new THREE.ConeGeometry(0.1, 0.24, 12));
      const innerConeGeo = trackGeo(new THREE.ConeGeometry(0.055, 0.16, 10));
      const lOuter = new THREE.Mesh(earConeGeo, bodyMat);
      lOuter.scale.set(1, 1, 0.58);
      const lInner = new THREE.Mesh(innerConeGeo, secondaryMat);
      lInner.position.set(0, -0.02, 0.03);
      lInner.scale.set(1, 1, 0.4);
      const lTip = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.045, 0.09, 10)),
        accentDarkMat
      );
      lTip.position.y = 0.085;
      lTip.scale.set(1, 1, 0.58);
      leftEar.add(lOuter, lInner, lTip);

      rightEar.add(lOuter.clone(), lInner.clone(), lTip.clone());
    }
    head.add(leftEar, rightEar);
  } else {
    // Human ears, nose, smile, hair, facial hair
    const earGeo = trackGeo(new THREE.SphereGeometry(0.055, 12, 10));
    const earL = new THREE.Mesh(earGeo, bodyMat);
    earL.position.set(-0.24, 0.26, 0);
    earL.scale.set(0.55, 1, 0.75);
    const earR = earL.clone();
    earR.position.x = 0.24;
    head.add(earL, earR);

    const hNose = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.04, 12, 10)),
      bodyMat
    );
    hNose.position.set(0, 0.24, 0.25);
    hNose.scale.set(0.85, 1.1, 1.0);
    head.add(hNose);

    // Friendly cartoon smile arc
    const smile = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.055, 0.011, 8, 16, Math.PI)),
      trackMat(makeMat('#8B3A3A', { roughness: 0.5 }))
    );
    smile.rotation.z = Math.PI;
    smile.position.set(0, 0.17, 0.235);
    head.add(smile);

    // Facial hair (male)
    if (config.facialHair === 'mustache') {
      const stacheL = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.016, 0.045, 4, 8)),
        hairMat
      );
      stacheL.rotation.z = Math.PI / 2 - 0.18;
      stacheL.position.set(-0.032, 0.205, 0.245);
      const stacheR = stacheL.clone();
      stacheR.rotation.z = -Math.PI / 2 + 0.18;
      stacheR.position.x = 0.032;
      head.add(stacheL, stacheR);
    } else if (config.facialHair === 'neat_beard') {
      const beard = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.22, 18, 14, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.5)),
        hairMat
      );
      beard.position.set(0, 0.22, 0.03);
      beard.scale.set(0.95, 0.92, 0.98);
      head.add(beard);
    }

    // Hairstyles
    const hairCap = new THREE.Mesh(
      trackGeo(
        new THREE.SphereGeometry(0.268, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56)
      ),
      hairMat
    );
    hairCap.position.set(0, 0.285, -0.01);
    hairCap.scale.set(0.98, 1.04, 1.02);
    head.add(hairCap);

    if (config.hairStyle === 'parted_classic' || config.hairStyle === 'short_neat') {
      const tuft = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.13, 14, 12)),
        hairMat
      );
      tuft.position.set(0.03, 0.49, 0.1);
      tuft.scale.set(1.4, 0.55, 0.95);
      head.add(tuft);
    } else if (config.hairStyle === 'curly_crop') {
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const curl = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.085, 10, 10)),
          hairMat
        );
        curl.position.set(Math.cos(angle) * 0.15, 0.47, Math.sin(angle) * 0.14);
        head.add(curl);
      }
    } else if (config.hairStyle === 'classic_bun') {
      const bun = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.115, 16, 14)),
        hairMat
      );
      bun.position.set(0, 0.34, -0.27);
      head.add(bun);
    } else if (config.hairStyle === 'braided') {
      const braid = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.055, 0.34, 6, 10)),
        hairMat
      );
      braid.position.set(0, 0.08, -0.23);
      braid.rotation.x = 0.18;
      head.add(braid);
    } else if (config.hairStyle === 'long_wavy' || config.hairStyle === 'bob_cut') {
      const backHair = new THREE.Mesh(
        trackGeo(
          new THREE.CylinderGeometry(
            0.25,
            config.hairStyle === 'long_wavy' ? 0.28 : 0.24,
            config.hairStyle === 'long_wavy' ? 0.44 : 0.25,
            18,
            1,
            true,
            Math.PI * 0.55,
            Math.PI * 0.9
          )
        ),
        hairMat
      );
      backHair.position.set(0, config.hairStyle === 'long_wavy' ? 0.1 : 0.18, -0.02);
      head.add(backHair);
    }
  }

  // Expressive Cartoon Eyes (sclera, iris, specular catchlight, eyelid for blinking)
  const eyeZ = isHuman ? 0.225 : 0.235;
  const eyeX = isHuman ? 0.092 : 0.105;
  const eyeY = isHuman ? 0.295 : 0.315;

  const scleraMat = trackMat(makeMat('#FFFFFF', { roughness: 0.2 }));
  const irisMat = trackMat(
    makeMat(isTiger ? '#D97706' : isFox ? '#1E293B' : '#2D1E17', {
      roughness: 0.25,
    })
  );
  const pupilMat = trackMat(makeMat('#09090B', { roughness: 0.1 }));
  const eyelidMat = trackMat(makeMat(config.bodyColor, { roughness: 0.72 }));
  const browMat = trackMat(
    makeMat(isHuman ? config.hairColor : config.stripeOrAccentColor, {
      roughness: 0.7,
    })
  );

  const buildEye = (side: -1 | 1) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * eyeX, eyeY, eyeZ);

    const sclera = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.048, 14, 12)),
      scleraMat
    );
    sclera.scale.set(0.95, 1.12, 0.55);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.032, 12, 10)),
      irisMat
    );
    iris.position.z = 0.018;
    iris.scale.set(1, 1.08, 0.45);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.019, 10, 8)),
      pupilMat
    );
    pupil.position.z = 0.027;
    pupil.scale.set(1, 1.05, 0.4);
    eyeGroup.add(pupil);

    const glint = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.008, 8, 8)),
      scleraMat
    );
    glint.position.set(0.011, 0.014, 0.033);
    eyeGroup.add(glint);

    // Blinking eyelid cap
    const eyelid = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.053, 12, 10)),
      eyelidMat
    );
    eyelid.scale.set(1.05, 0.12, 0.7);
    eyelid.position.set(0, 0.04, 0.01);
    eyeGroup.add(eyelid);

    head.add(eyeGroup);
    return eyelid;
  };

  const leftEyelid = buildEye(-1);
  const rightEyelid = buildEye(1);

  const browGeo = trackGeo(new THREE.BoxGeometry(0.075, 0.018, 0.022));
  const leftEyebrow = new THREE.Mesh(browGeo, browMat);
  leftEyebrow.position.set(-eyeX, eyeY + 0.078, eyeZ + 0.015);
  leftEyebrow.rotation.z = 0.08;
  const rightEyebrow = new THREE.Mesh(browGeo, browMat);
  rightEyebrow.position.set(eyeX, eyeY + 0.078, eyeZ + 0.015);
  rightEyebrow.rotation.z = -0.08;
  head.add(leftEyebrow, rightEyebrow);

  // Accessories (Bow, Glasses, Hat)
  if (config.accessory === 'bow') {
    const bowGroup = new THREE.Group();
    bowGroup.position.set(isHuman ? 0.16 : 0.14, 0.5, 0.08);
    bowGroup.rotation.z = -0.3;
    const bowMat = trackMat(makeMat(config.outfitPrimaryColor, { roughness: 0.45 }));
    const wingL = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.055, 0.09, 8)), bowMat);
    wingL.rotation.z = -Math.PI / 2;
    wingL.position.x = -0.045;
    const wingR = wingL.clone();
    wingR.rotation.z = Math.PI / 2;
    wingR.position.x = 0.045;
    const knot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.028, 10, 10)), bowMat);
    bowGroup.add(wingL, wingR, knot);
    head.add(bowGroup);
  } else if (config.accessory === 'glasses') {
    const frameMat = trackMat(makeMat('#1E293B', { roughness: 0.3, metalness: 0.6 }));
    const ringGeo = trackGeo(new THREE.TorusGeometry(0.058, 0.009, 8, 20));
    const lensL = new THREE.Mesh(ringGeo, frameMat);
    lensL.position.set(-eyeX, eyeY, eyeZ + 0.045);
    const lensR = new THREE.Mesh(ringGeo, frameMat);
    lensR.position.set(eyeX, eyeY, eyeZ + 0.045);
    const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.01, 0.01)), frameMat);
    bridge.position.set(0, eyeY + 0.005, eyeZ + 0.045);
    head.add(lensL, lensR, bridge);
  } else if (config.accessory === 'hat') {
    const hatMat = trackMat(makeMat(config.outfitPrimaryColor, { roughness: 0.7 }));
    const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.025, 22)), hatMat);
    brim.position.y = 0.49;
    const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.21, 0.16, 20)), hatMat);
    crown.position.y = 0.57;
    head.add(brim, crown);
  }

  // Arms (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand)
  const buildArm = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.255, 0.46, 0);
    torso.add(shoulder);

    const sleeveMat = hasClothedTorso ? outfitPrimaryMat : bodyMat;
    const upperArm = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.068, 0.16, 6, 12)),
      sleeveMat
    );
    upperArm.position.y = -0.11;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.23, 0);
    shoulder.add(elbow);

    const forearmMat =
      isHuman &&
      (config.outfitStyle === 'traditional_kurta' ||
        config.outfitStyle === 'shirt_trousers')
        ? outfitPrimaryMat
        : bodyMat;

    const forearm = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.056, 0.15, 6, 12)),
      forearmMat
    );
    forearm.position.y = -0.1;
    elbow.add(forearm);

    const hand = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.066, 12, 10)),
      isHuman ? bodyMat : secondaryMat
    );
    hand.position.y = -0.22;
    elbow.add(hand);

    return [shoulder, elbow];
  };

  const [leftArm, leftForearm] = buildArm(-1);
  const [rightArm, rightForearm] = buildArm(1);

  // Legs (Hip -> Thigh -> Knee -> Shin -> Foot/Paw)
  const buildLeg = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, -0.02, 0);
    pelvis.add(hip);

    const legMat =
      isHuman || config.outfitStyle === 'festive_kurta'
        ? outfitSecondaryMat
        : bodyMat;

    const thigh = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.082, 0.22, 6, 12)),
      legMat
    );
    thigh.position.y = -0.16;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.32, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(0.068, 0.22, 6, 12)),
      legMat
    );
    shin.position.y = -0.16;
    knee.add(shin);

    const foot = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.085, 14, 10)),
      isHuman ? shoeMat : secondaryMat
    );
    foot.scale.set(0.95, 0.58, 1.45);
    foot.position.set(0, -0.33, 0.045);
    knee.add(foot);

    return [hip, knee];
  };

  const [leftLeg, leftShin] = buildLeg(-1);
  const [rightLeg, rightShin] = buildLeg(1);

  // Tails for Tiger & Fox (3 articulated segments)
  let tailBase: THREE.Group | null = null;
  let tailMid: THREE.Group | null = null;
  let tailTip: THREE.Group | null = null;

  if (isTiger || isFox) {
    tailBase = new THREE.Group();
    tailBase.position.set(0, 0.02, -0.2);
    pelvis.add(tailBase);

    const radius = isFox ? 0.075 : 0.052;
    const seg1 = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(radius, 0.2, 6, 12)),
      bodyMat
    );
    seg1.rotation.x = -Math.PI / 2.6;
    seg1.position.set(0, 0.06, -0.12);
    tailBase.add(seg1);

    tailMid = new THREE.Group();
    tailMid.position.set(0, 0.12, -0.24);
    tailBase.add(tailMid);

    const seg2 = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(isFox ? 0.1 : 0.048, 0.22, 6, 12)),
      bodyMat
    );
    seg2.rotation.x = -Math.PI / 3.2;
    seg2.position.set(0, 0.09, -0.11);
    tailMid.add(seg2);

    tailTip = new THREE.Group();
    tailTip.position.set(0, 0.18, -0.22);
    tailMid.add(tailTip);

    const seg3 = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(isFox ? 0.11 : 0.055, 14, 12)),
      isFox ? secondaryMat : accentDarkMat
    );
    seg3.scale.set(1, 1.25, 1.15);
    seg3.position.set(0, 0.07, -0.04);
    tailTip.add(seg3);
  }

  // Cute floating Zzz prop for sleeping animation
  const sleepProp = new THREE.Group();
  sleepProp.visible = false;
  sleepProp.position.set(0.28, 1.35, 0.1);
  const zMat = trackMat(
    makeMat('#BAE6FD', {
      emissive: '#38BDF8',
      emissiveIntensity: 0.45,
      roughness: 0.3,
    })
  );
  for (let i = 0; i < 3; i++) {
    const zBlock = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08 + i * 0.025, 0.08 + i * 0.025, 0.025)),
      zMat
    );
    zBlock.position.set(i * 0.11, i * 0.15, 0);
    zBlock.rotation.z = 0.2;
    sleepProp.add(zBlock);
  }
  scaleGroup.add(sleepProp);

  enableShadows(root);
  shadowPlane.castShadow = false;
  shadowPlane.receiveShadow = false;

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    config,
    root,
    pelvis,
    torso,
    head,
    leftEyebrow,
    rightEyebrow,
    leftEyelid,
    rightEyelid,
    leftArm,
    leftForearm,
    rightArm,
    rightForearm,
    leftLeg,
    leftShin,
    rightLeg,
    rightShin,
    tailBase,
    tailMid,
    tailTip,
    leftEar,
    rightEar,
    shadowPlane,
    basePelvisY,
    sleepProp,
    dispose,
  };
}

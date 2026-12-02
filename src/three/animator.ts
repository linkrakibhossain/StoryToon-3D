import * as THREE from 'three';
import type { AnimationAction, SceneEmotion } from '../types/studio';
import type { CharacterRig } from './characterBuilder';

interface PoseTargets {
  pelvisYOffset: number;
  pelvisRotX: number;
  pelvisRotY: number;
  pelvisRotZ: number;
  torsoRotX: number;
  torsoRotY: number;
  torsoRotZ: number;
  headRotX: number;
  headRotY: number;
  headRotZ: number;
  leftArmX: number;
  leftArmZ: number;
  leftForearmX: number;
  rightArmX: number;
  rightArmZ: number;
  rightForearmX: number;
  leftLegX: number;
  leftLegZ: number;
  leftShinX: number;
  rightLegX: number;
  rightLegZ: number;
  rightShinX: number;
  tailBaseX: number;
  tailBaseY: number;
  tailMidY: number;
  browOffsetY: number;
  browTilt: number;
  worldXOffset: number;
  worldZOffset: number;
  faceAngleY: number;
}

function defaultPose(): PoseTargets {
  return {
    pelvisYOffset: 0,
    pelvisRotX: 0,
    pelvisRotY: 0,
    pelvisRotZ: 0,
    torsoRotX: 0,
    torsoRotY: 0,
    torsoRotZ: 0,
    headRotX: 0,
    headRotY: 0,
    headRotZ: 0,
    leftArmX: 0,
    leftArmZ: 0.14,
    leftForearmX: -0.15,
    rightArmX: 0,
    rightArmZ: -0.14,
    rightForearmX: -0.15,
    leftLegX: 0,
    leftLegZ: 0,
    leftShinX: 0,
    rightLegX: 0,
    rightLegZ: 0,
    rightShinX: 0,
    tailBaseX: 0,
    tailBaseY: 0,
    tailMidY: 0,
    browOffsetY: 0,
    browTilt: 0.06,
    worldXOffset: 0,
    worldZOffset: 0,
    faceAngleY: 0,
  };
}

export function applyCharacterAnimation(
  rig: CharacterRig,
  action: AnimationAction,
  time: number,
  delta: number,
  slotIndex: number,
  totalChars: number,
  baseSlotPos: THREE.Vector3,
  partnerPos: THREE.Vector3 | null,
  emotion: SceneEmotion = 'happy'
) {
  const t = time + slotIndex * 0.7;
  const pose = defaultPose();
  const dampFactor = Math.min(1, delta * 9.5);
  const s = (val: number, cur: number) => THREE.MathUtils.lerp(cur, val, dampFactor);

  rig.sleepProp.visible = action === 'sleeping';

  switch (action) {
    case 'walking': {
      const freq = 5.4;
      const stride = Math.sin(t * freq);
      const liftL = Math.max(0, Math.cos(t * freq)) * 0.45;
      const liftR = Math.max(0, -Math.cos(t * freq)) * 0.45;
      pose.pelvisYOffset = Math.abs(Math.sin(t * freq)) * 0.045;
      pose.torsoRotX = 0.06;
      pose.torsoRotY = -stride * 0.12;
      pose.headRotY = stride * 0.06;
      pose.leftLegX = stride * 0.55;
      pose.leftShinX = liftL;
      pose.rightLegX = -stride * 0.55;
      pose.rightShinX = liftR;
      pose.leftArmX = -stride * 0.52;
      pose.leftForearmX = -0.35 - Math.max(0, -stride) * 0.25;
      pose.rightArmX = stride * 0.52;
      pose.rightForearmX = -0.35 - Math.max(0, stride) * 0.25;
      pose.tailBaseY = Math.sin(t * freq) * 0.35;
      pose.tailMidY = Math.cos(t * freq) * 0.25;
      const walkAngle = t * 0.55 + slotIndex * 1.4;
      pose.worldXOffset = Math.sin(walkAngle) * 0.65;
      pose.worldZOffset = Math.cos(walkAngle) * 0.32;
      pose.faceAngleY = Math.atan2(
        Math.cos(walkAngle) * 0.65,
        -Math.sin(walkAngle) * 0.32
      );
      break;
    }

    case 'running': {
      const freq = 10.5;
      const stride = Math.sin(t * freq);
      pose.pelvisYOffset = Math.abs(Math.sin(t * freq)) * 0.095;
      pose.torsoRotX = 0.24;
      pose.torsoRotY = -stride * 0.18;
      pose.headRotX = -0.14;
      pose.leftLegX = stride * 0.92;
      pose.leftShinX = Math.max(0.15, Math.cos(t * freq) * 0.85);
      pose.rightLegX = -stride * 0.92;
      pose.rightShinX = Math.max(0.15, -Math.cos(t * freq) * 0.85);
      pose.leftArmX = -stride * 0.88;
      pose.leftForearmX = -1.05;
      pose.rightArmX = stride * 0.88;
      pose.rightForearmX = -1.05;
      pose.tailBaseX = -0.25;
      pose.tailBaseY = Math.sin(t * freq) * 0.45;
      const runAngle = t * 1.25 + slotIndex * 1.8;
      pose.worldXOffset = Math.sin(runAngle) * 0.95;
      pose.worldZOffset = Math.cos(runAngle) * 0.45;
      pose.faceAngleY = Math.atan2(
        Math.cos(runAngle) * 0.95,
        -Math.sin(runAngle) * 0.45
      );
      break;
    }

    case 'jumping': {
      const cycle = (t * 1.8) % (Math.PI * 2);
      const jumpArc = Math.max(0, Math.sin(cycle));
      const crouch = Math.max(0, -Math.sin(cycle)) * 0.5;
      pose.pelvisYOffset = jumpArc * 0.52 - crouch * 0.14;
      pose.torsoRotX = crouch * 0.28 - jumpArc * 0.1;
      pose.headRotX = -jumpArc * 0.18 + crouch * 0.12;
      pose.leftArmZ = 0.25 + jumpArc * 1.65;
      pose.rightArmZ = -0.25 - jumpArc * 1.65;
      pose.leftArmX = -jumpArc * 0.4;
      pose.rightArmX = -jumpArc * 0.4;
      pose.leftLegX = -crouch * 0.55 - jumpArc * 0.35;
      pose.leftShinX = crouch * 1.0 + jumpArc * 0.65;
      pose.rightLegX = -crouch * 0.55 - jumpArc * 0.35;
      pose.rightShinX = crouch * 1.0 + jumpArc * 0.65;
      pose.tailBaseX = jumpArc * 0.4;
      pose.browOffsetY = jumpArc * 0.015;
      break;
    }

    case 'sitting': {
      pose.pelvisYOffset = -0.34;
      pose.torsoRotX = -0.06 + Math.sin(t * 1.5) * 0.03;
      pose.headRotY = Math.sin(t * 1.1) * 0.16;
      pose.headRotX = Math.sin(t * 1.7) * 0.06;
      pose.leftLegX = -1.35;
      pose.leftShinX = 1.25;
      pose.rightLegX = -1.35;
      pose.rightShinX = 1.25;
      pose.leftArmX = -0.35;
      pose.leftForearmX = -0.45;
      pose.rightArmX = -0.35;
      pose.rightForearmX = -0.45;
      pose.tailBaseY = Math.sin(t * 2.2) * 0.35;
      break;
    }

    case 'standing': {
      pose.pelvisYOffset = Math.sin(t * 2.1) * 0.012;
      pose.torsoRotZ = Math.sin(t * 0.9) * 0.025;
      pose.headRotY = Math.sin(t * 0.7) * 0.14;
      pose.headRotX = Math.sin(t * 1.3) * 0.04;
      pose.leftArmZ = 0.12 + Math.sin(t * 1.4) * 0.03;
      pose.rightArmZ = -0.12 - Math.sin(t * 1.4) * 0.03;
      pose.tailBaseY = Math.sin(t * 2.4) * 0.25;
      break;
    }

    case 'working_farming': {
      // Rhythmic agricultural digging / tending soil & crops
      const dig = Math.sin(t * 3.1);
      const lift = Math.max(0, dig);
      pose.pelvisYOffset = -0.08 - (1 - lift) * 0.06;
      pose.torsoRotX = 0.34 + (1 - lift) * 0.22;
      pose.torsoRotY = Math.cos(t * 1.55) * 0.15;
      pose.headRotX = 0.18;
      pose.leftLegX = -0.18;
      pose.leftShinX = 0.22;
      pose.rightLegX = 0.12;
      pose.rightShinX = 0.15;
      pose.leftArmX = -0.85 - lift * 0.35;
      pose.leftForearmX = -0.65;
      pose.rightArmX = -0.95 - lift * 0.35;
      pose.rightForearmX = -0.55;
      pose.tailBaseY = Math.sin(t * 3.2) * 0.25;
      pose.worldZOffset = 0.25;
      break;
    }

    case 'planting_watering': {
      // Kneeling / leaning gently over saplings & pouring watering can
      const pour = Math.sin(t * 2.4);
      pose.pelvisYOffset = -0.22;
      pose.torsoRotX = 0.36 + pour * 0.07;
      pose.torsoRotZ = slotIndex % 2 === 0 ? -0.08 : 0.08;
      pose.headRotX = 0.26;
      pose.leftLegX = -0.78;
      pose.leftShinX = 0.95;
      pose.rightLegX = -0.55;
      pose.rightShinX = 0.72;
      pose.leftArmX = -0.75 + pour * 0.16;
      pose.leftForearmX = -0.55;
      pose.rightArmX = -0.95 - pour * 0.22;
      pose.rightArmZ = -0.22;
      pose.rightForearmX = -0.65;
      pose.tailBaseY = Math.sin(t * 2.8) * 0.24;
      pose.worldZOffset = 0.2;
      break;
    }

    case 'cooking_eating': {
      const stir = Math.sin(t * 4.2);
      const liftToMouth = Math.max(0, Math.sin(t * 2.1));
      pose.pelvisYOffset = Math.sin(t * 2.1) * 0.015;
      pose.torsoRotX = 0.1;
      pose.torsoRotY = stir * 0.08;
      pose.headRotX = 0.08 - liftToMouth * 0.08;
      pose.leftArmX = -0.62;
      pose.leftArmZ = 0.2;
      pose.leftForearmX = -0.75 + stir * 0.18;
      pose.rightArmX = -0.82 - liftToMouth * 0.25;
      pose.rightArmZ = -0.24;
      pose.rightForearmX = -0.95 - liftToMouth * 0.35;
      pose.tailBaseY = Math.sin(t * 3.0) * 0.2;
      break;
    }

    case 'travelling_driving': {
      // Seated travel/driving bounce gripping steering wheel & looking ahead
      const roadBump = Math.sin(t * 8.5) * 0.025;
      const steer = Math.sin(t * 1.9) * 0.16;
      pose.pelvisYOffset = -0.26 + roadBump;
      pose.torsoRotX = -0.05;
      pose.torsoRotZ = steer * 0.35;
      pose.headRotY = steer * 0.45 + Math.sin(t * 0.9) * 0.12;
      pose.leftLegX = -1.25;
      pose.leftShinX = 1.1;
      pose.rightLegX = -1.25;
      pose.rightShinX = 1.1;
      pose.leftArmX = -0.95 + steer * 0.25;
      pose.leftArmZ = 0.18;
      pose.leftForearmX = -0.75;
      pose.rightArmX = -0.95 - steer * 0.25;
      pose.rightArmZ = -0.18;
      pose.rightForearmX = -0.75;
      pose.faceAngleY = 0.35;
      break;
    }

    case 'looking_sky':
    case 'looking_moon': {
      // Head clearly tilted upward toward sky/moon; one hand raised pointing gently upward
      const sway = Math.sin(t * 1.4);
      const isMoon = action === 'looking_moon';
      pose.pelvisYOffset = Math.sin(t * 1.6) * 0.01;
      pose.torsoRotX = -0.14;
      pose.headRotX = isMoon ? -0.62 + sway * 0.04 : -0.52 + sway * 0.05;
      pose.headRotY = (slotIndex % 2 === 0 ? 0.12 : -0.12) + Math.sin(t * 0.8) * 0.12;
      pose.browOffsetY = 0.016;
      if (slotIndex % 2 === 0) {
        pose.rightArmX = -2.05 + sway * 0.08;
        pose.rightArmZ = -0.32;
        pose.rightForearmX = -0.25;
        pose.leftArmZ = 0.18;
        pose.leftForearmX = -0.25;
      } else {
        pose.leftArmX = -1.75 + sway * 0.08;
        pose.leftArmZ = 0.28;
        pose.leftForearmX = -0.35;
        pose.rightArmZ = -0.18;
        pose.rightForearmX = -0.25;
      }
      pose.faceAngleY = Math.sin(t * 0.4) * 0.12;
      pose.tailBaseY = Math.sin(t * 1.8) * 0.18;
      break;
    }

    case 'reading_writing': {
      const writeOsc = Math.sin(t * 5.2);
      pose.pelvisYOffset = -0.24;
      pose.torsoRotX = 0.24;
      pose.headRotX = 0.34 + Math.sin(t * 1.5) * 0.04;
      pose.headRotY = Math.sin(t * 1.1) * 0.12;
      pose.leftLegX = -1.1;
      pose.leftShinX = 1.05;
      pose.rightLegX = -1.1;
      pose.rightShinX = 1.05;
      pose.leftArmX = -0.78;
      pose.leftForearmX = -0.68;
      pose.rightArmX = -0.82;
      pose.rightArmZ = -0.18 + writeOsc * 0.08;
      pose.rightForearmX = -0.72 + writeOsc * 0.12;
      pose.tailBaseY = Math.sin(t * 1.6) * 0.16;
      break;
    }

    case 'waking_up': {
      const stretch = (Math.sin(t * 1.6) + 1) * 0.5;
      pose.pelvisYOffset = stretch * 0.04;
      pose.torsoRotX = -0.15 * stretch;
      pose.headRotX = -0.22 * stretch;
      pose.headRotZ = Math.sin(t * 1.2) * 0.1;
      pose.leftArmX = -0.3 - stretch * 1.9;
      pose.leftArmZ = 0.25 + stretch * 0.45;
      pose.leftForearmX = -0.25;
      pose.rightArmX = -0.3 - stretch * 1.9;
      pose.rightArmZ = -0.25 - stretch * 0.45;
      pose.rightForearmX = -0.25;
      pose.browOffsetY = stretch * 0.015;
      pose.tailBaseY = Math.sin(t * 2.0) * 0.2;
      break;
    }

    case 'dancing': {
      const beat = t * 6.2;
      pose.pelvisYOffset = Math.abs(Math.sin(beat)) * 0.085;
      pose.pelvisRotZ = Math.sin(beat * 0.5) * 0.14;
      pose.torsoRotZ = -Math.sin(beat * 0.5) * 0.16;
      pose.torsoRotY = Math.sin(beat * 0.5) * 0.24;
      pose.headRotZ = Math.sin(beat) * 0.15;
      pose.headRotY = -Math.sin(beat * 0.5) * 0.2;
      pose.leftArmZ = 0.55 + Math.sin(beat) * 0.65;
      pose.leftForearmX = -0.75 + Math.cos(beat) * 0.35;
      pose.rightArmZ = -0.55 + Math.sin(beat) * 0.65;
      pose.rightForearmX = -0.75 - Math.cos(beat) * 0.35;
      pose.leftLegX = Math.max(0, Math.sin(beat)) * 0.25;
      pose.leftShinX = Math.max(0, Math.sin(beat)) * 0.35;
      pose.rightLegX = Math.max(0, -Math.sin(beat)) * 0.25;
      pose.rightShinX = Math.max(0, -Math.sin(beat)) * 0.35;
      pose.tailBaseY = Math.sin(beat) * 0.55;
      pose.browOffsetY = 0.012;
      break;
    }

    case 'sleeping': {
      pose.pelvisYOffset = -0.36;
      pose.pelvisRotX = 0.12;
      pose.torsoRotX = 0.22 + Math.sin(t * 1.4) * 0.035;
      pose.headRotX = 0.42 + Math.sin(t * 1.4) * 0.05;
      pose.headRotZ = 0.16;
      pose.leftLegX = -1.35;
      pose.leftShinX = 1.3;
      pose.rightLegX = -1.35;
      pose.rightShinX = 1.3;
      pose.leftArmX = -0.45;
      pose.leftForearmX = -0.6;
      pose.rightArmX = -0.45;
      pose.rightForearmX = -0.6;
      pose.tailBaseY = Math.sin(t * 0.9) * 0.12;
      rig.sleepProp.position.y = 1.15 + Math.sin(t * 1.8) * 0.06;
      break;
    }

    case 'laughing': {
      const chuckle = Math.sin(t * 12.0);
      pose.pelvisYOffset = Math.abs(chuckle) * 0.04;
      pose.torsoRotX = -0.14 + chuckle * 0.07;
      pose.headRotX = -0.26 + chuckle * 0.09;
      pose.headRotZ = Math.sin(t * 4.0) * 0.08;
      pose.leftArmX = -0.65;
      pose.leftArmZ = 0.35;
      pose.leftForearmX = -0.95 + chuckle * 0.12;
      pose.rightArmX = -0.65;
      pose.rightArmZ = -0.35;
      pose.rightForearmX = -0.95 - chuckle * 0.12;
      pose.tailBaseY = Math.sin(t * 8.0) * 0.4;
      pose.browOffsetY = 0.018;
      break;
    }

    case 'playing': {
      const playFreq = 4.6;
      const hop = Math.abs(Math.sin(t * playFreq));
      pose.pelvisYOffset = hop * 0.22;
      pose.torsoRotY = Math.sin(t * 2.3) * 0.35;
      pose.torsoRotZ = Math.cos(t * 2.3) * 0.12;
      pose.headRotY = Math.sin(t * 3.1) * 0.24;
      pose.leftArmZ = 0.5 + Math.sin(t * playFreq) * 0.55;
      pose.rightArmZ = -0.5 - Math.cos(t * playFreq) * 0.55;
      pose.leftLegX = Math.sin(t * playFreq) * 0.42;
      pose.rightLegX = -Math.sin(t * playFreq) * 0.42;
      pose.tailBaseY = Math.sin(t * 7.0) * 0.55;
      const playOrbit = t * 1.0 + slotIndex * 2.1;
      pose.worldXOffset = Math.sin(playOrbit) * 0.48;
      pose.worldZOffset = Math.cos(playOrbit * 1.2) * 0.28;
      pose.faceAngleY = Math.sin(playOrbit) * 0.45;
      break;
    }

    case 'helping': {
      const reach = Math.sin(t * 2.8);
      pose.pelvisYOffset = Math.abs(Math.sin(t * 2.2)) * 0.025;
      pose.torsoRotX = 0.18;
      pose.headRotX = 0.06;
      pose.leftArmX = -0.82 + reach * 0.18;
      pose.leftArmZ = 0.24;
      pose.leftForearmX = -0.52;
      pose.rightArmX = -0.82 + reach * 0.18;
      pose.rightArmZ = -0.24;
      pose.rightForearmX = -0.52;
      pose.tailBaseY = Math.sin(t * 3.5) * 0.3;
      if (partnerPos && totalChars > 1) {
        const dx = partnerPos.x - baseSlotPos.x;
        const dz = partnerPos.z - baseSlotPos.z;
        pose.faceAngleY = Math.atan2(dx, dz) * 0.72;
      }
      break;
    }

    case 'talking': {
      const gestureWave = Math.sin(t * 3.6);
      const emph = Math.sin(t * 2.1);
      pose.pelvisYOffset = Math.sin(t * 2.0) * 0.015;
      pose.torsoRotY = emph * 0.14;
      pose.headRotY = Math.sin(t * 2.5) * 0.16;
      pose.headRotX = Math.sin(t * 3.8) * 0.08;
      pose.leftArmX = -0.45 + gestureWave * 0.28;
      pose.leftArmZ = 0.28 + Math.abs(emph) * 0.22;
      pose.leftForearmX = -0.85 + gestureWave * 0.25;
      pose.rightArmX = -0.55 - gestureWave * 0.24;
      pose.rightArmZ = -0.28 - Math.abs(emph) * 0.2;
      pose.rightForearmX = -0.9 - gestureWave * 0.25;
      pose.tailBaseY = Math.sin(t * 2.8) * 0.22;
      if (partnerPos) {
        const dx = partnerPos.x - baseSlotPos.x;
        const dz = partnerPos.z - baseSlotPos.z;
        pose.faceAngleY = Math.atan2(dx, dz) * 0.65;
      }
      break;
    }

    case 'family_interaction': {
      const wave = Math.sin(t * 5.2);
      pose.pelvisYOffset = Math.abs(Math.sin(t * 2.4)) * 0.03;
      pose.torsoRotZ = Math.sin(t * 2.2) * 0.07;
      pose.headRotZ = -Math.sin(t * 2.2) * 0.08;
      pose.headRotY = Math.sin(t * 1.8) * 0.12;
      if (slotIndex % 2 === 0) {
        pose.rightArmZ = -1.75 + wave * 0.35;
        pose.rightForearmX = -0.45 + wave * 0.2;
        pose.leftArmX = -0.28;
        pose.leftForearmX = -0.45;
      } else {
        pose.leftArmZ = 1.75 - wave * 0.35;
        pose.leftForearmX = -0.45 - wave * 0.2;
        pose.rightArmX = -0.28;
        pose.rightForearmX = -0.45;
      }
      pose.tailBaseY = Math.sin(t * 4.5) * 0.4;
      if (partnerPos && totalChars > 1) {
        const dx = partnerPos.x - baseSlotPos.x;
        const dz = partnerPos.z - baseSlotPos.z;
        pose.faceAngleY = Math.atan2(dx, dz) * 0.8;
      }
      break;
    }
  }

  // Subtle emotion expression modulation on eyebrows
  if (emotion === 'excited') {
    pose.browOffsetY += 0.012;
    pose.browTilt = 0.14;
  } else if (emotion === 'curious') {
    pose.browOffsetY += 0.01;
    pose.browTilt = 0.16;
  } else if (emotion === 'sleepy') {
    pose.browOffsetY -= 0.006;
    pose.browTilt = -0.05;
  }

  // Apply smoothed transforms
  rig.pelvis.position.y = s(rig.basePelvisY + pose.pelvisYOffset, rig.pelvis.position.y);
  rig.pelvis.rotation.x = s(pose.pelvisRotX, rig.pelvis.rotation.x);
  rig.pelvis.rotation.y = s(pose.pelvisRotY, rig.pelvis.rotation.y);
  rig.pelvis.rotation.z = s(pose.pelvisRotZ, rig.pelvis.rotation.z);

  rig.torso.rotation.x = s(pose.torsoRotX, rig.torso.rotation.x);
  rig.torso.rotation.y = s(pose.torsoRotY, rig.torso.rotation.y);
  rig.torso.rotation.z = s(pose.torsoRotZ, rig.torso.rotation.z);

  rig.head.rotation.x = s(pose.headRotX, rig.head.rotation.x);
  rig.head.rotation.y = s(pose.headRotY, rig.head.rotation.y);
  rig.head.rotation.z = s(pose.headRotZ, rig.head.rotation.z);

  rig.leftArm.rotation.x = s(pose.leftArmX, rig.leftArm.rotation.x);
  rig.leftArm.rotation.z = s(pose.leftArmZ, rig.leftArm.rotation.z);
  rig.leftForearm.rotation.x = s(pose.leftForearmX, rig.leftForearm.rotation.x);

  rig.rightArm.rotation.x = s(pose.rightArmX, rig.rightArm.rotation.x);
  rig.rightArm.rotation.z = s(pose.rightArmZ, rig.rightArm.rotation.z);
  rig.rightForearm.rotation.x = s(pose.rightForearmX, rig.rightForearm.rotation.x);

  rig.leftLeg.rotation.x = s(pose.leftLegX, rig.leftLeg.rotation.x);
  rig.leftLeg.rotation.z = s(pose.leftLegZ, rig.leftLeg.rotation.z);
  rig.leftShin.rotation.x = s(pose.leftShinX, rig.leftShin.rotation.x);

  rig.rightLeg.rotation.x = s(pose.rightLegX, rig.rightLeg.rotation.x);
  rig.rightLeg.rotation.z = s(pose.rightLegZ, rig.rightLeg.rotation.z);
  rig.rightShin.rotation.x = s(pose.rightShinX, rig.rightShin.rotation.x);

  rig.leftEyebrow.rotation.z = s(pose.browTilt, rig.leftEyebrow.rotation.z);
  rig.rightEyebrow.rotation.z = s(-pose.browTilt, rig.rightEyebrow.rotation.z);

  if (rig.tailBase && rig.tailMid) {
    rig.tailBase.rotation.x = s(pose.tailBaseX, rig.tailBase.rotation.x);
    rig.tailBase.rotation.y = s(pose.tailBaseY, rig.tailBase.rotation.y);
    rig.tailMid.rotation.y = s(pose.tailMidY, rig.tailMid.rotation.y);
  }

  if (rig.leftEar && rig.rightEar) {
    const earWiggle = Math.sin(t * 3.1) * 0.05;
    rig.leftEar.rotation.x = earWiggle;
    rig.rightEar.rotation.x = -earWiggle;
  }

  // Natural blinking (or closed eyes while sleeping)
  const blinkPhase = (t + slotIndex * 1.1) % 3.8;
  const isBlinking = action === 'sleeping' || blinkPhase > 3.66;
  const targetLidScaleY = isBlinking ? 1.08 : 0.12;
  rig.leftEyelid.scale.y = s(targetLidScaleY, rig.leftEyelid.scale.y);
  rig.rightEyelid.scale.y = s(targetLidScaleY, rig.rightEyelid.scale.y);

  // World position & orientation
  rig.root.position.x = s(baseSlotPos.x + pose.worldXOffset, rig.root.position.x);
  rig.root.position.z = s(baseSlotPos.z + pose.worldZOffset, rig.root.position.z);
  rig.root.rotation.y = s(pose.faceAngleY, rig.root.rotation.y);
}

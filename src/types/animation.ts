export type CharacterType = 'panda' | 'elephant' | 'tiger' | 'rabbit' | 'fox';

export type CharacterAction =
  | 'walk'
  | 'run'
  | 'jump'
  | 'play'
  | 'dance'
  | 'sleep'
  | 'wave';

export type EnvironmentType = 'forest' | 'garden' | 'house' | 'village';

export type MoodLighting = 'day' | 'sunset' | 'night';

export type CameraStyle =
  | 'wide-establishing'
  | 'hero-closeup'
  | 'orbit-pan'
  | 'low-action'
  | 'side-tracking';

export type AspectRatioFormat = '16:9' | '9:16';

export interface SceneCharacterSpec {
  id: string;
  type: CharacterType;
  action: CharacterAction;
  slotIndex: number; // 0 = lead center/left, 1 = companion, 2 = background friend
}

export interface TimelineScene {
  id: string;
  index: number;
  title: string;
  caption: string;
  startTime: number;
  endTime: number;
  duration: number;
  environment: EnvironmentType;
  mood: MoodLighting;
  camera: CameraStyle;
  characters: SceneCharacterSpec[];
  matchedKeywords: string[];
}

export interface UploadedAudioData {
  fileName: string;
  fileSize: number;
  mimeType: string;
  duration: number;
  sampleRate: number;
  numberOfChannels: number;
  audioBuffer: AudioBuffer;
  objectUrl: string;
  waveformPeaks: number[];
}

export interface ExportResult {
  url: string;
  blob: Blob;
  mimeType: string;
  extension: 'mp4' | 'webm';
  format: AspectRatioFormat;
  duration: number;
  fileName: string;
}

export const CHARACTER_META: Record<
  CharacterType,
  { name: string; nickname: string; colorHex: string }
> = {
  panda: { name: 'Panda', nickname: 'Bobo', colorHex: '#E2E8F0' },
  elephant: { name: 'Elephant', nickname: 'Ellie', colorHex: '#7DD3FC' },
  tiger: { name: 'Tiger', nickname: 'Toby', colorHex: '#FB923C' },
  rabbit: { name: 'Rabbit', nickname: 'Pip', colorHex: '#F9A8D4' },
  fox: { name: 'Fox', nickname: 'Rusty', colorHex: '#F97316' },
};

export const ACTION_META: Record<
  CharacterAction,
  { label: string; verb: string }
> = {
  walk: { label: 'Walk', verb: 'strolling cheerfully' },
  run: { label: 'Run', verb: 'dashing forward' },
  jump: { label: 'Jump', verb: 'bouncing into the air' },
  play: { label: 'Play', verb: 'playing with a bouncy ball' },
  dance: { label: 'Dance', verb: 'dancing to the rhythm' },
  sleep: { label: 'Sleep', verb: 'napping peacefully' },
  wave: { label: 'Wave', verb: 'waving hello' },
};

export const ENVIRONMENT_META: Record<
  EnvironmentType,
  { label: string; subtitle: string; skyColor: string }
> = {
  forest: { label: 'Forest', subtitle: 'Sunlit pine & oak clearing', skyColor: '#7CC6FE' },
  garden: { label: 'Garden', subtitle: 'Blossom meadow & picket fence', skyColor: '#8BD3FF' },
  house: { label: 'House', subtitle: 'Cozy storybook cottage yard', skyColor: '#90CEF4' },
  village: { label: 'Village', subtitle: 'Maplebrook town square', skyColor: '#87CEFA' },
};

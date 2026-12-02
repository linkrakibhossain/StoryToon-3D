export type CharacterSpecies = 'tiger' | 'fox' | 'human';

export type CharacterGender = 'male' | 'female' | 'child_boy' | 'child_girl';

export type OutfitStyle =
  | 'adventurer_vest'
  | 'cozy_scarf'
  | 'festive_kurta'
  | 'floral_dress'
  | 'natural_fur'
  | 'shirt_trousers'
  | 'casual_tee'
  | 'traditional_kurta'
  | 'saree'
  | 'salwar_kameez'
  | 'modest_tunic';

export type HairStyle =
  | 'none'
  | 'short_neat'
  | 'parted_classic'
  | 'curly_crop'
  | 'long_wavy'
  | 'braided'
  | 'classic_bun'
  | 'bob_cut';

export type FacialHair = 'none' | 'mustache' | 'neat_beard';

export type AccessoryType = 'none' | 'bow' | 'glasses' | 'hat' | 'dupatta_shawl';

export interface CharacterConfig {
  id: string;
  name: string;
  species: CharacterSpecies;
  gender: CharacterGender;
  roleLabel: string;
  bodyColor: string;
  secondaryColor: string;
  stripeOrAccentColor: string;
  outfitStyle: OutfitStyle;
  outfitPrimaryColor: string;
  outfitSecondaryColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  facialHair: FacialHair;
  accessory: AccessoryType;
  scale: number;
  isCustom?: boolean;
}

export interface SavedCastCombo {
  id: string;
  name: string;
  createdAt: number;
  characters: CharacterConfig[];
}

export type EnvironmentId =
  | 'village'
  | 'farm'
  | 'garden'
  | 'forest'
  | 'living_room'
  | 'kitchen'
  | 'bedroom'
  | 'city'
  | 'shop'
  | 'school'
  | 'park'
  | 'mountain'
  | 'river'
  | 'beach';

export type TimeOfDay = 'day' | 'sunset' | 'night';

export type WeatherType = 'clear' | 'cloudy' | 'rainy';

export type StoryPropId =
  | 'car'
  | 'tractor'
  | 'crops'
  | 'saplings'
  | 'watering_can'
  | 'shovel'
  | 'cooking_pot'
  | 'dining_table'
  | 'books_desk'
  | 'umbrella'
  | 'campfire'
  | 'boat';

export type AnimationAction =
  | 'walking'
  | 'running'
  | 'jumping'
  | 'sitting'
  | 'standing'
  | 'talking'
  | 'working_farming'
  | 'planting_watering'
  | 'cooking_eating'
  | 'travelling_driving'
  | 'looking_sky'
  | 'looking_moon'
  | 'reading_writing'
  | 'playing'
  | 'dancing'
  | 'sleeping'
  | 'waking_up'
  | 'laughing'
  | 'helping'
  | 'family_interaction';

export type CameraAngle =
  | 'wide_establishing'
  | 'medium_stage'
  | 'close_focus'
  | 'sky_gaze'
  | 'tracking_pan'
  | 'low_hero'
  | 'slow_orbit';

export type TransitionType = 'dip_dark' | 'cut';

export type SceneEmotion = 'happy' | 'calm' | 'curious' | 'sleepy' | 'excited';

export interface SceneBlock {
  id: string;
  title: string;
  startTime: number;
  endTime: number;
  environment: EnvironmentId;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  propsNeeded: StoryPropId[];
  cameraAngle: CameraAngle;
  transition: TransitionType;
  primaryAction: AnimationAction;
  secondaryAction: AnimationAction;
  involvedSlotIndices: number[];
  whatIsHappening: string;
  emotion: SceneEmotion;
  subtitleText: string;
}

export type VideoFormatPreset = '16:9' | '9:16' | 'custom';

export interface VideoResolution {
  preset: VideoFormatPreset;
  width: number;
  height: number;
  label: string;
}

export interface AudioTrackData {
  fileName: string;
  duration: number;
  sampleRate: number;
  waveformPeaks: number[];
  speechSegments: Array<{ start: number; end: number; energy: number }>;
  audioBuffer: AudioBuffer;
  objectUrl: string;
}

export interface ExportProgressState {
  status: 'idle' | 'recording' | 'finalizing' | 'completed' | 'error';
  progress: number;
  elapsedSec: number;
  totalSec: number;
  mimeType: string;
  extension: 'mp4' | 'webm';
  videoUrl: string | null;
  videoBlob: Blob | null;
  fileSizeBytes: number;
  errorMessage: string | null;
}

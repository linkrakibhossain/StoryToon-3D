import type {
  AnimationAction,
  CameraAngle,
  CharacterConfig,
  EnvironmentId,
  SceneBlock,
  SceneEmotion,
  StoryPropId,
  TimeOfDay,
  WeatherType,
} from '../types/studio';

export function splitStoryIntoEvents(storyText: string): string[] {
  const cleaned = storyText.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  // Split by sentence terminators first
  const rawSentences = cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  // Subdivide very long multi-event sentences on clear transition conjunctions
  const events: string[] = [];
  for (const sentence of rawSentences) {
    const words = sentence.split(/\s+/);
    if (words.length > 18) {
      const subParts = sentence
        .split(/,\s+(?:and\s+then|then|after\s+that|later|meanwhile)\s+|;\s+/i)
        .map((p) => p.trim())
        .filter(Boolean);
      events.push(...subParts);
    } else {
      events.push(sentence);
    }
  }

  return events;
}

interface RuleAnalysis {
  environment: EnvironmentId;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  propsNeeded: StoryPropId[];
  primaryAction: AnimationAction;
  secondaryAction: AnimationAction;
  cameraAngle: CameraAngle;
  emotion: SceneEmotion;
  whatIsHappening: string;
  involvedSlotIndices: number[];
}

function detectInvolvedCharacters(
  text: string,
  cast: CharacterConfig[]
): number[] {
  if (cast.length === 0) return [0];
  const lower = text.toLowerCase();
  const matched = new Set<number>();

  // 1. Direct character name matches
  cast.forEach((c, idx) => {
    const firstName = c.name.split(/[\s(]+/)[0].toLowerCase();
    if (firstName.length >= 3 && new RegExp(`\\b${firstName}\\b`, 'i').test(lower)) {
      matched.add(idx);
    }
  });

  // 2. Species / family role references
  if (/\b(family|everyone|together|they|we|all|couple|friends)\b/i.test(lower)) {
    cast.forEach((_, idx) => matched.add(idx));
  }
  if (/\b(husband|father|dad|man|boy)\b/i.test(lower)) {
    cast.forEach((c, idx) => {
      if (c.gender === 'male' || c.gender === 'child_boy') matched.add(idx);
    });
  }
  if (/\b(wife|mother|mom|woman|girl)\b/i.test(lower)) {
    cast.forEach((c, idx) => {
      if (c.gender === 'female' || c.gender === 'child_girl') matched.add(idx);
    });
  }
  if (/\b(child|children|son|daughter|kid|kids|cub)\b/i.test(lower)) {
    cast.forEach((c, idx) => {
      if (c.gender === 'child_boy' || c.gender === 'child_girl') matched.add(idx);
    });
  }
  if (/\btiger|tigress\b/i.test(lower)) {
    cast.forEach((c, idx) => {
      if (c.species === 'tiger') matched.add(idx);
    });
  }
  if (/\bfox|vixen\b/i.test(lower)) {
    cast.forEach((c, idx) => {
      if (c.species === 'fox') matched.add(idx);
    });
  }

  if (matched.size === 0) {
    return cast.map((_, idx) => idx);
  }
  return Array.from(matched).sort((a, b) => a - b);
}

function detectTimeOfDay(text: string, prev: TimeOfDay): TimeOfDay {
  if (/\b(night|nighttime|midnight|moon|moonlight|stars|starlight|dark|bedtime|dream|sleep|slept)\b/i.test(text)) {
    return 'night';
  }
  if (/\b(sunset|dusk|evening|twilight|golden hour)\b/i.test(text)) {
    return 'sunset';
  }
  if (/\b(morning|dawn|sunrise|noon|afternoon|sunny|day|today|breakfast)\b/i.test(text)) {
    return 'day';
  }
  return prev;
}

function detectWeather(text: string, prev: WeatherType): WeatherType {
  if (/\b(rain|rainy|raining|storm|drizzle|monsoon|umbrella|puddle|wet)\b/i.test(text)) {
    return 'rainy';
  }
  if (/\b(cloud|cloudy|overcast|fog|mist)\b/i.test(text)) {
    return 'cloudy';
  }
  if (/\b(sunny|clear|bright|sunshine|blue sky)\b/i.test(text)) {
    return 'clear';
  }
  return prev === 'rainy' ? 'clear' : prev;
}

function detectEnvironment(
  text: string,
  prevEnv: EnvironmentId
): { env: EnvironmentId; explicit: boolean } {
  const checks: Array<[RegExp, EnvironmentId]> = [
    [/\b(farm|field|fields|crop|crops|harvest|tractor|barn|wheat|corn|plow|agricult)/i, 'farm'],
    [/\b(kitchen|cook|cooked|cooking|stove|breakfast|lunch|dinner|meal|bake|kitchens)\b/i, 'kitchen'],
    [/\b(bedroom|bed|pillow|blanket|woke up|wake up|bedtime|sleep|slept|nap)\b/i, 'bedroom'],
    [/\b(living room|sofa|couch|home|house|inside|indoor|indoors|porch|living)\b/i, 'living_room'],
    [/\b(school|classroom|teacher|study|studying|homework|chalkboard|desk|lesson|class)\b/i, 'school'],
    [/\b(shop|shops|market|store|grocery|stall|buy|bought|buying|shopping|vendor)\b/i, 'shop'],
    [/\b(city|town|building|buildings|street|avenue|traffic|downtown|skyscraper|urban|travelled to a .* city|travel.*city)\b/i, 'city'],
    [/\b(beach|ocean|sea|sand|waves|shore|coast|island|shell)\b/i, 'beach'],
    [/\b(river|lake|pond|stream|bridge|boat|row|fishing|waterfront)\b/i, 'river'],
    [/\b(mountain|mountains|hill|hills|climb|climbed|peak|cliff|valley|hiking)\b/i, 'mountain'],
    [/\b(park|playground|swing|slide|picnic)\b/i, 'park'],
    [/\b(garden|plant|planted|planting|tree|trees|flower|flowers|sapling|watering|soil|seed)\b/i, 'garden'],
    [/\b(forest|woods|woodland|jungle|wilderness|trail)\b/i, 'forest'],
    [/\b(village|countryside|cottage|neighbors|well|rural)\b/i, 'village'],
  ];

  for (const [regex, env] of checks) {
    if (regex.test(text)) {
      return { env, explicit: true };
    }
  }
  return { env: prevEnv, explicit: false };
}

function analyzeSentence(
  sentence: string,
  cast: CharacterConfig[],
  prev: { env: EnvironmentId; time: TimeOfDay; weather: WeatherType },
  sceneIndex: number
): RuleAnalysis {
  const lower = sentence.toLowerCase();
  const involvedSlotIndices = detectInvolvedCharacters(sentence, cast);
  const timeOfDay = detectTimeOfDay(lower, sceneIndex === 0 ? 'day' : prev.time);
  const weather = detectWeather(lower, sceneIndex === 0 ? 'clear' : prev.weather);
  const { env: detectedEnv, explicit: hasExplicitEnv } = detectEnvironment(
    lower,
    prev.env
  );

  // If sentence is "At night, we looked at the beautiful moon" and previous scene was indoor bedroom/kitchen, move outdoors so moon is clearly visible
  let environment = detectedEnv;
  if (
    !hasExplicitEnv &&
    /\b(moon|stars|sky|clouds|rainbow)\b/i.test(lower) &&
    (environment === 'bedroom' || environment === 'kitchen' || environment === 'living_room' || environment === 'school')
  ) {
    environment = 'garden';
  }

  const props = new Set<StoryPropId>();
  let primaryAction: AnimationAction = 'talking';
  let secondaryAction: AnimationAction = 'standing';
  let cameraAngle: CameraAngle = 'medium_stage';
  let emotion: SceneEmotion = 'happy';
  let whatIsHappening = 'Characters express the story event';

  // Action & Props semantic rules ordered by specificity
  if (/\b(moon|moonlight|stars|starlight)\b/i.test(lower)) {
    primaryAction = 'looking_moon';
    secondaryAction = 'looking_sky';
    cameraAngle = 'sky_gaze';
    emotion = 'curious';
    whatIsHappening = 'Characters gaze upward at the night sky and moon';
    if (environment !== 'city') props.add('campfire');
  } else if (/\b(sky|clouds|birds|sun|sunset|sunrise|rainbow)\b/i.test(lower) && /\b(look|looked|looking|watch|watched|gaze|admire)\b/i.test(lower)) {
    primaryAction = 'looking_sky';
    secondaryAction = 'looking_sky';
    cameraAngle = 'sky_gaze';
    emotion = 'curious';
    whatIsHappening = 'Characters look up toward the sky';
  } else if (/\b(plant|planted|planting|sapling|watering|watered|seed|garden)\b/i.test(lower)) {
    primaryAction = 'planting_watering';
    secondaryAction = 'helping';
    props.add('saplings');
    props.add('watering_can');
    props.add('shovel');
    cameraAngle = 'medium_stage';
    emotion = 'happy';
    whatIsHappening = 'Characters plant saplings and water the soil together';
  } else if (/\b(farm|farming|harvest|crop|crops|plow|tractor|field)\b/i.test(lower) && !/\bwalk/i.test(lower)) {
    primaryAction = 'working_farming';
    secondaryAction = 'planting_watering';
    props.add('crops');
    props.add('tractor');
    props.add('shovel');
    cameraAngle = 'wide_establishing';
    emotion = 'happy';
    whatIsHappening = 'Characters work on the farm tending crops';
  } else if (/\b(farm|field)\b/i.test(lower) && /\b(walk|going|went|head)\b/i.test(lower)) {
    primaryAction = 'walking';
    secondaryAction = 'working_farming';
    props.add('crops');
    props.add('tractor');
    cameraAngle = 'wide_establishing';
    emotion = 'happy';
    whatIsHappening = 'Characters walk to the farm and start agricultural work';
  } else if (/\b(travel|travelled|traveled|drive|drove|driving|car|bus|journey|trip|road)\b/i.test(lower)) {
    primaryAction = 'travelling_driving';
    secondaryAction = 'travelling_driving';
    props.add('car');
    cameraAngle = 'wide_establishing';
    emotion = 'excited';
    whatIsHappening = 'Characters travel toward their destination';
  } else if (/\b(boat|row|rowing|sail|river|lake)\b/i.test(lower) && /\b(cross|crossed|ride|rode|sail|row|boat)\b/i.test(lower)) {
    primaryAction = 'sitting';
    secondaryAction = 'looking_sky';
    props.add('boat');
    cameraAngle = 'wide_establishing';
    emotion = 'excited';
    whatIsHappening = 'Characters travel across the water by boat';
  } else if (/\b(cook|cooked|cooking|bake|baked|meal|breakfast|lunch|dinner|eat|ate|eating|food)\b/i.test(lower)) {
    primaryAction = 'cooking_eating';
    secondaryAction = 'helping';
    props.add('cooking_pot');
    props.add('dining_table');
    cameraAngle = 'medium_stage';
    emotion = 'happy';
    whatIsHappening = 'Characters prepare and share food together';
  } else if (/\b(read|reading|write|writing|study|studied|studying|book|homework|learn|school|class)\b/i.test(lower)) {
    primaryAction = 'reading_writing';
    secondaryAction = 'sitting';
    props.add('books_desk');
    cameraAngle = 'close_focus';
    emotion = 'curious';
    whatIsHappening = 'Characters read and write together';
  } else if (/\b(wake|woke|waking|morning stretch)\b/i.test(lower)) {
    primaryAction = 'waking_up';
    secondaryAction = 'standing';
    cameraAngle = 'medium_stage';
    emotion = 'calm';
    whatIsHappening = 'Characters wake up and stretch to start the day';
  } else if (/\b(sleep|slept|sleeping|nap|tired|bedtime|dream)\b/i.test(lower)) {
    primaryAction = 'sleeping';
    secondaryAction = 'sleeping';
    cameraAngle = 'close_focus';
    emotion = 'sleepy';
    whatIsHappening = 'Characters rest peacefully asleep';
  } else if (/\b(dance|danced|dancing|music|sing|celebrate|party)\b/i.test(lower)) {
    primaryAction = 'dancing';
    secondaryAction = 'dancing';
    cameraAngle = 'slow_orbit';
    emotion = 'excited';
    whatIsHappening = 'Characters dance joyfully together';
  } else if (/\b(laugh|laughed|laughing|funny|joke|smile|giggle|happy)\b/i.test(lower)) {
    primaryAction = 'laughing';
    secondaryAction = 'laughing';
    cameraAngle = 'close_focus';
    emotion = 'happy';
    whatIsHappening = 'Characters laugh and share a happy moment';
  } else if (/\b(help|helped|helping|carry|assist|support|share|shared)\b/i.test(lower)) {
    primaryAction = 'helping';
    secondaryAction = 'family_interaction';
    cameraAngle = 'medium_stage';
    emotion = 'happy';
    whatIsHappening = 'Characters help and support one another';
  } else if (/\b(run|ran|running|chase|hurry|race)\b/i.test(lower)) {
    primaryAction = 'running';
    secondaryAction = 'running';
    cameraAngle = 'tracking_pan';
    emotion = 'excited';
    whatIsHappening = 'Characters run energetically through the scene';
  } else if (/\b(jump|jumped|jumping|hop|leap)\b/i.test(lower)) {
    primaryAction = 'jumping';
    secondaryAction = 'playing';
    cameraAngle = 'low_hero';
    emotion = 'excited';
    whatIsHappening = 'Characters jump with excitement';
  } else if (/\b(play|played|playing|game|fun|playground|swing|slide)\b/i.test(lower)) {
    primaryAction = 'playing';
    secondaryAction = 'laughing';
    cameraAngle = 'wide_establishing';
    emotion = 'excited';
    whatIsHappening = 'Characters play together cheerfully';
  } else if (/\b(sit|sat|sitting|rest|bench|relax|sofa|couch)\b/i.test(lower)) {
    primaryAction = 'sitting';
    secondaryAction = 'talking';
    cameraAngle = 'medium_stage';
    emotion = 'calm';
    whatIsHappening = 'Characters sit and relax while conversing';
  } else if (/\b(walk|walked|walking|stroll|climb|climbed|went|go|visit|visited|shop|bought)\b/i.test(lower)) {
    primaryAction = 'walking';
    secondaryAction = 'walking';
    cameraAngle = 'wide_establishing';
    emotion = 'happy';
    whatIsHappening = 'Characters walk through the scene';
  } else if (/\b(family|husband|wife|hug|greet|welcome|together|love)\b/i.test(lower)) {
    primaryAction = 'family_interaction';
    secondaryAction = 'family_interaction';
    cameraAngle = 'medium_stage';
    emotion = 'happy';
    whatIsHappening = 'Characters share a warm family interaction';
  } else if (/\b(talk|told|said|say|ask|asked|chat|speak|explain)\b/i.test(lower)) {
    primaryAction = 'talking';
    secondaryAction = 'standing';
    cameraAngle = 'close_focus';
    emotion = 'curious';
    whatIsHappening = 'Characters talk and gesture expressively';
  }

  // Automatic weather / environment props enrichment
  if (weather === 'rainy') {
    props.add('umbrella');
  }
  if (environment === 'farm') {
    props.add('crops');
  }
  if (environment === 'city' && primaryAction === 'travelling_driving') {
    props.add('car');
  }

  return {
    environment,
    timeOfDay,
    weather,
    propsNeeded: Array.from(props),
    primaryAction,
    secondaryAction,
    cameraAngle,
    emotion,
    whatIsHappening,
    involvedSlotIndices,
  };
}

export function buildStoryboardFromStory(
  storyText: string,
  cast: CharacterConfig[],
  audioDuration?: number,
  speechSegments?: Array<{ start: number; end: number; energy: number }>
): { scenes: SceneBlock[]; totalDuration: number } {
  const events = splitStoryIntoEvents(storyText);

  if (events.length === 0) {
    return { scenes: [], totalDuration: audioDuration ?? 0 };
  }

  // Word-weighted duration allocation so longer story sentences get proportionally longer scenes
  const wordCounts = events.map((ev) => Math.max(3, ev.split(/\s+/).length));
  const totalWords = wordCounts.reduce((a, b) => a + b, 0);

  const estimatedTotal = Math.max(events.length * 3.5, totalWords / 2.3);
  const targetTotalDuration =
    audioDuration && audioDuration > 0 ? audioDuration : estimatedTotal;

  // Align cuts gently near detected audio speech pauses when available
  const rawDurations = wordCounts.map((w) => (w / totalWords) * targetTotalDuration);
  const startTimes: number[] = [0];
  let accum = 0;
  for (let i = 0; i < rawDurations.length - 1; i++) {
    accum += rawDurations[i];
    let snapped = accum;
    if (speechSegments && speechSegments.length > 1) {
      let bestDist = 1.25;
      for (const seg of speechSegments) {
        const dist = Math.abs(seg.end - accum);
        if (dist < bestDist && seg.end > startTimes[i] + 1.2 && seg.end < targetTotalDuration - 1.2) {
          bestDist = dist;
          snapped = seg.end;
        }
      }
    }
    startTimes.push(Number(snapped.toFixed(2)));
  }

  let prevState: { env: EnvironmentId; time: TimeOfDay; weather: WeatherType } = {
    env: 'village',
    time: 'day',
    weather: 'clear',
  };

  const scenes: SceneBlock[] = events.map((sentence, idx) => {
    const startTime = startTimes[idx];
    const endTime =
      idx === events.length - 1
        ? Number(targetTotalDuration.toFixed(2))
        : startTimes[idx + 1];

    const analysis = analyzeSentence(sentence, cast, prevState, idx);
    prevState = {
      env: analysis.environment,
      time: analysis.timeOfDay,
      weather: analysis.weather,
    };

    return {
      id: `story-scene-${idx + 1}`,
      title: `Scene ${idx + 1}`,
      startTime,
      endTime: Math.max(startTime + 0.8, endTime),
      environment: analysis.environment,
      timeOfDay: analysis.timeOfDay,
      weather: analysis.weather,
      propsNeeded: analysis.propsNeeded,
      cameraAngle: analysis.cameraAngle,
      transition: idx === 0 ? 'cut' : 'dip_dark',
      primaryAction: analysis.primaryAction,
      secondaryAction: analysis.secondaryAction,
      involvedSlotIndices: analysis.involvedSlotIndices,
      whatIsHappening: analysis.whatIsHappening,
      emotion: analysis.emotion,
      subtitleText: sentence,
    };
  });

  return { scenes, totalDuration: targetTotalDuration };
}

export function reanalyzeSingleScene(
  scene: SceneBlock,
  cast: CharacterConfig[]
): SceneBlock {
  const analysis = analyzeSentence(
    scene.subtitleText || scene.whatIsHappening,
    cast,
    { env: scene.environment, time: scene.timeOfDay, weather: scene.weather },
    0
  );
  return {
    ...scene,
    environment: analysis.environment,
    timeOfDay: analysis.timeOfDay,
    weather: analysis.weather,
    propsNeeded: analysis.propsNeeded,
    primaryAction: analysis.primaryAction,
    secondaryAction: analysis.secondaryAction,
    cameraAngle: analysis.cameraAngle,
    emotion: analysis.emotion,
    whatIsHappening: analysis.whatIsHappening,
    involvedSlotIndices: analysis.involvedSlotIndices,
  };
}

const FALLBACK_PRESETS: Array<{
  env: EnvironmentId;
  primary: AnimationAction;
  secondary: AnimationAction;
  camera: CameraAngle;
  summary: string;
}> = [
  { env: 'village', primary: 'walking', secondary: 'walking', camera: 'wide_establishing', summary: 'Predefined sequence: walking through the village' },
  { env: 'garden', primary: 'talking', secondary: 'family_interaction', camera: 'medium_stage', summary: 'Predefined sequence: talking in the garden' },
  { env: 'farm', primary: 'working_farming', secondary: 'planting_watering', camera: 'wide_establishing', summary: 'Predefined sequence: working on the farm' },
  { env: 'park', primary: 'playing', secondary: 'laughing', camera: 'low_hero', summary: 'Predefined sequence: playing in the park' },
  { env: 'living_room', primary: 'sitting', secondary: 'talking', camera: 'close_focus', summary: 'Predefined sequence: relaxing at home' },
  { env: 'beach', primary: 'dancing', secondary: 'dancing', camera: 'slow_orbit', summary: 'Predefined sequence: dancing on the beach' },
];

export function buildPredefinedFallbackTimeline(
  duration: number,
  speechSegments: Array<{ start: number; end: number; energy: number }>,
  cast: CharacterConfig[]
): SceneBlock[] {
  const segs =
    speechSegments.length > 0
      ? speechSegments
      : [{ start: 0, end: duration, energy: 0.5 }];
  const allSlots = cast.map((_, i) => i);

  return segs.map((seg, idx) => {
    const p = FALLBACK_PRESETS[idx % FALLBACK_PRESETS.length];
    return {
      id: `fallback-scene-${idx + 1}`,
      title: `Scene ${idx + 1}`,
      startTime: Number(seg.start.toFixed(2)),
      endTime: Number(seg.end.toFixed(2)),
      environment: p.env,
      timeOfDay: 'day',
      weather: 'clear',
      propsNeeded: p.env === 'farm' ? ['crops'] : [],
      cameraAngle: p.camera,
      transition: idx === 0 ? 'cut' : 'dip_dark',
      primaryAction: p.primary,
      secondaryAction: p.secondary,
      involvedSlotIndices: allSlots,
      whatIsHappening: p.summary,
      emotion: 'happy',
      subtitleText: '',
    };
  });
}

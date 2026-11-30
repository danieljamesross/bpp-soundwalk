export interface Stage {
  title: string;
  lat: number;
  lon: number;
  /** How close, in metres, counts as arriving. */
  radius: number;
}

export const STAGES: readonly Stage[] = [
  { title: "Introduction", lat: 51.418608, lon: -0.018684, radius: 25 },
  { title: "Park Life", lat: 51.417941, lon: -0.01808, radius: 25 },
  { title: "Wildlife & Nature", lat: 51.416481, lon: -0.0189121, radius: 30 },
  { title: "Golf", lat: 51.4154205, lon: -0.0166565, radius: 25 },
  {
    title: "Mysterious Hand Carving",
    lat: 51.4155577,
    lon: -0.0142331,
    radius: 35,
  },
  { title: "Estonia Day", lat: 51.415451, lon: -0.015084, radius: 35 },
  { title: "Loss", lat: 51.4174118, lon: -0.0123051, radius: 35 },
  { title: "Childhood", lat: 51.4185181, lon: -0.0119975, radius: 25 },
  { title: "War", lat: 51.4192772, lon: -0.0149771, radius: 25 },
  { title: "Lost Dog", lat: 51.4196358, lon: -0.0170462, radius: 25 },
];

/**
 * DIRECTIONS[n] leads the walker to stage n (there are none to the start);
 * the extra last entry follows the final stage.
 */
export const DIRECTIONS: readonly (readonly string[])[] = [
  [],
  ["From the back of The Mansion take the path to the big oak tree."],
  ["Head south (diagonally right) across the grass to the big, fallen log."],
  [
    "Turn left at the log and walk between two trees. Keep the line of trees on your left with The Mansion behind you.",
    "At the metal fence turn diagonally left and head into the woods.",
    "Look for a large oak by a dip in the ground.",
  ],
  [
    "Continue in the same direction, across the grass, to a bench beyond the next set of trees.",
  ],
  [
    "Turn left at the bench, keeping the line of trees on your right.",
    "Take the first path on the right just past the Foxgrove building.",
  ],
  ["Continue along the path until you hit a T junction."],
  [
    "Turn left along the path.",
    "Continue along it as it bears to the right, away from The Mansion.",
  ],
  [
    "Turn left along the path which has metal fencing on either side.",
    "Stay on it as it becomes tarmac and head downhill to the little bridge.",
  ],
  [
    "Continue along the path and head to the walled gardens, passing the squirrel on your right.",
  ],
  [
    "You have completed the Beckenham Place Park Soundwalk.",
    "We hope you enjoyed it. Please tell your friends!",
  ],
];

/** The index of the directions shown once the walk is complete. */
export const FINISHED = STAGES.length;

export const AUDIO_URLS = STAGES.map((_, i) => `audio/${i}.m4a`);

export const stageName = (i: number) =>
  i === 0 ? "Introduction" : `Stage ${i}: ${STAGES[i].title}`;

export interface Track {
  number: string;
  title: string;
  length: number | null;
}

export interface Tracklist {
  edition: boolean;
  media: { position: number; format: string | null; tracks: Track[] }[];
  runtime: number | null;
}

export function duration(ms: number) {
  const seconds = Math.round(ms / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

export function side(number: string) {
  return number.match(/^([A-Z])\d+$/)?.[1];
}

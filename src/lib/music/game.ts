import { normalize } from './release.ts';
import { similar } from './text.ts';

export const labels = ['Song title','Artist','Album'];
export interface Round {
  token: string;
  audio: boolean;
  clues: string[];
  hints: string[];
}
export interface Result {
  answers: string[];
  correct: boolean[];
  release: string;
  points: number;
}
export const initialScore = { total:0, streak:0, best:0, rounds:0, perfect:0 };
export type Score = typeof initialScore;
const values = [0,1,2,6];

function canonical(text: string) {
  return normalize(text.replace(/&/g,' and ')).replace(/^the /,'').replaceAll(' ','');
}

export function accepts(guess: string, answer: string, alternatives: string[] = []) {
  if (!guess.trim()) return false;
  const key = canonical(guess);
  return [answer,...alternatives].some(name => {
    if (!key) return guess.trim() === name.trim();
    const expected = canonical(name);
    if (!expected || key.replace(/\D/g,'') !== expected.replace(/\D/g,'')) return false;
    const length = Math.min(expected.length,key.length);
    return similar(key,expected, length >= 12 ? 2 : length >= 5 ? 1 : 0);
  });
}

export function evaluate(guesses: string[], answers: string[], aliases: string[][]) {
  const correct = answers.map((value,i) => accepts(guesses[i],value,aliases[i]));
  return { correct, points: values[correct.filter(Boolean).length] };
}

export function scoreAfter(stats: Score, points: number): Score {
  const streak = points ? stats.streak+1 : 0;
  return { total:stats.total+points, streak, best:Math.max(stats.best,streak), rounds:stats.rounds+1,
    perfect:stats.perfect + Number(points === values[3]) };
}

export function readScore(raw: string | null): Score {
  try {
    const data = JSON.parse(raw ?? '{}');
    if (Object.keys(initialScore).every(k => Number.isSafeInteger(data[k]) && data[k] >= 0)) return data;
  } catch { /* Start with an empty counter if browser storage was damaged. */ }
  return { ...initialScore };
}

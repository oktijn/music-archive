import { createContext } from 'svelte';
import type { Formats } from '../music/formats.ts';

export const [getFormats, setFormats] = createContext<() => Formats>();

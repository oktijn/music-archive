import { acquire, matches } from '../music/matching.ts';
import { daysLeft, type Release, type ReleaseData } from '../music/release.ts';
import type { Command } from './validation.ts';

export class LibraryError extends Error {
  constructor(message: string, readonly status = 409, readonly duplicates?: Release[]) {
    super(message);
  }
}

export type Change =
  | { kind: 'add'; record: Release }
  | { kind: 'replace'; before: Release; record: Release }
  | { kind: 'remove'; before: Release };

export interface MusicRepository {
  read(): Promise<Release[]>;
  // Run the decision against fresh records, serializing local writers.
  change(decide: (records: Release[]) => Change[]): Promise<void>;
}

function conflict(): never {
  throw new LibraryError('This release changed elsewhere. Refresh and review the latest version before saving.');
}

function clean(input: ReleaseData): ReleaseData {
  return input.status === 'Owned' ? { ...input, priority: null }
    : { ...input, acquired: null, rating: null, value: null };
}

export function equal(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function edit(current: Release, original: Release, data: ReleaseData) {
  const next = { ...current };
  for (const key of Object.keys(data) as (keyof ReleaseData)[]) {
    if (equal(original[key], data[key])) continue;
    if (!equal(current[key], original[key]) && !equal(current[key], data[key])) conflict();
    Object.assign(next, { [key]: data[key] });
  }
  return next;
}

export function decide(records: Release[], command: Command, now = new Date()): Change {
  if (command.action === 'add') {
    const data = clean(command.data);
    const candidates = matches(data, records).map(m => m.record);
    if (command.convert) {
      const before = candidates.find(row => row.id === command.convert?.id);
      if (!before || !equal(before, command.convert) || before.status !== 'Wishlist'
        || data.status !== 'Owned') conflict();
      return { kind: 'replace', before, record: acquire(before, data) };
    }
    if (candidates.some(row => !command.confirmed?.includes(row.id))) {
      throw new LibraryError('Possible duplicates found.', 409, candidates);
    }
    return { kind: 'add', record: { ...data, id: 'MA-' + crypto.randomUUID(), deletedAt: null } };
  }

  const { original, action } = command;
  const before = records.find(r => r.id === original.id);
  if (!before || before.deletedAt !== original.deletedAt) conflict();
  if (action === 'edit' && !before.deletedAt) {
    if (original.status !== before.status) conflict();
    const data = command.data.status === 'Owned' ? { ...command.data, priority: null }
      : { ...command.data, acquired: original.acquired, rating: original.rating, value: original.value };
    return { kind: 'replace', before, record: edit(before, original, data) };
  }
  if (!equal(before, original)) conflict();
  if (action === 'trash' && !before.deletedAt) {
    return { kind: 'replace', before, record: { ...before, deletedAt: now.toISOString() } };
  }
  if (action === 'restore' && before.deletedAt && daysLeft(before.deletedAt, now.getTime())) {
    return { kind: 'replace', before, record: { ...before, deletedAt: null } };
  }
  if (action === 'delete' && before.deletedAt && command.confirmed) return { kind: 'remove', before };
  return conflict();
}

export function expired(records: Release[], now = Date.now()): Change[] {
  return records.filter(r => r.deletedAt && !daysLeft(r.deletedAt, now))
    .map(before => ({ kind: 'remove', before }));
}

export class Library {
  private cache?: { rows: Release[]; until: number };
  private reading?: Promise<Release[]>;

  constructor(private repository: MusicRepository) {}

  async list() {
    if (this.cache && this.cache.until > Date.now()) return this.cache.rows;
    if (this.reading) return this.reading;
    const pending = this.load();
    this.reading = pending;
    try {
      const rows = await pending;
      if (this.reading === pending) this.cache = { rows, until: Date.now() + 30_000 };
      return rows;
    } finally {
      if (this.reading === pending) this.reading = undefined;
    }
  }

  private async load() {
    const rows = await this.repository.read();
    if (!expired(rows).length) return rows;
    await this.repository.change(records => expired(records));
    return this.repository.read();
  }

  async save(command: Command) {
    try {
      await this.repository.change(records => [decide(records, command)]);
    } finally {
      this.cache = undefined;
      this.reading = undefined;
    }
  }
}

import { acquire, matches } from '../music/matching.ts';
import { manualFields, missing } from '../music/completion.ts';
import { daysLeft, type Release, type ReleaseData } from '../music/release.ts';
import type { Command } from './validation.ts';

export class LibraryError extends Error {
  readonly status: number;
  readonly duplicates?: Release[];
  constructor(message: string, status = 409, duplicates?: Release[]) {
    super(message);
    this.status = status;
    this.duplicates = duplicates;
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
    const data = command.data.status === 'Owned' ? command.data
      : { ...command.data, format:null, acquired: null, value: null };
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
  if (action === 'complete') {
    if (before.deletedAt || !equal(original, before)) conflict();
    const record = { ...before, ...command.patch };
    const changed = manualFields.filter(key => key in command.patch);
    if (!changed.length || changed.some(key => !missing(before, key) || missing(record, key))) {
      throw new LibraryError('Only empty fields can be completed.', 400);
    }
    return { kind:'replace', before, record };
  }
  if (action === 'edit' && !before.deletedAt) {
    if (original.status !== before.status) conflict();
    const data = command.data.status === 'Owned' ? command.data
      : { ...command.data, format:original.format, acquired: original.acquired, value: original.value };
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

  private repository: MusicRepository;
  constructor(repository: MusicRepository) { this.repository = repository; }

  checkedAt = 0;

  async list(refresh = false) {
    if (!refresh && this.cache && this.cache.until > Date.now()) return this.cache.rows;
    if (this.reading) return this.reading;
    const pending = this.load();
    this.reading = pending;
    try {
      const rows = await pending;
      if (this.reading === pending) {
        this.checkedAt = Date.now();
        this.cache = { rows, until: this.checkedAt + 30_000 };
      }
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

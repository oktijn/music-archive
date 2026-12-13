import { z } from 'zod';
import { formats, releaseTypes, statuses } from '../music/release.ts';

const year = z.int().min(1000).max(9999).nullable();
const tags = z.array(z.string().trim().min(1).max(300).regex(/^[^;]+$/)).max(100);
const identifier = z.string().trim().min(1).max(128);

export const dataSchema = z.strictObject({
  artist: z.string().trim().max(500),
  title: z.string().trim().max(1000),
  type: z.enum(releaseTypes).nullable(),
  format: z.enum(formats).nullable(),
  year, editionYear: year, labels: tags, genres: tags, styles: tags,
  status: z.enum(statuses),
  acquired: z.iso.date().nullable(),
  value: z.number().min(0).max(1e9).multipleOf(0.01).nullable(),
  groupId: z.uuid().nullable(),
  releaseId: z.uuid().nullable(),
  discogsId: z.string().regex(/^\d{1,20}$/).nullable(),
  artwork: z.url({ protocol: /^https$/ }).max(4000).refine(url => {
    const { username, password } = new URL(url);
    return !username && !password;
  }).nullable()
});

export const recordSchema = dataSchema.extend({
  id: identifier, deletedAt: z.iso.datetime().nullable()
});

const input = dataSchema.refine(data => data.artist && data.title && (data.status === 'Wishlist' || data.format),
  'Enter artist and title, and select the format for an owned copy.');

export const commandSchema = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('complete'), original: recordSchema,
    patch: dataSchema.pick({ year:true, type:true, genres:true, styles:true, labels:true }).partial()
  }),
  z.strictObject({
    action: z.literal('add'), data: input,
    confirmed: z.array(identifier).optional(), convert: recordSchema.optional()
  }),
  z.strictObject({ action: z.literal('edit'), original: recordSchema, data: input }),
  z.strictObject({ action: z.literal('trash'), original: recordSchema }),
  z.strictObject({ action: z.literal('restore'), original: recordSchema }),
  z.strictObject({ action: z.literal('delete'), original: recordSchema, confirmed: z.literal(true) })
]);

export type Command = z.infer<typeof commandSchema>;

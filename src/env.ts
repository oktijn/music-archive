import { defineEnvVars } from '@sveltejs/kit/env';

const optional = { schema: (value: string | undefined) => value?.trim() || '' };

export const variables = defineEnvVars({
  STATSFM_USERNAME: optional,
  PREVIEW_DIR: optional,
  ARTWORK_DIR: optional,
  GOOGLE_APPLICATION_CREDENTIALS: optional,
  GOOGLE_SHEETS_ID: optional,
  MUSICBRAINZ_CONTACT: optional
});

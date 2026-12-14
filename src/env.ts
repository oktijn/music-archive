import { defineEnvVars } from '@sveltejs/kit/env';

const optional = { schema: (value: string | undefined) => value?.trim() || '' };

export const variables = defineEnvVars({
  MUSICBRAINZ_CONTACT: optional
});

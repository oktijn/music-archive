import { GOOGLE_APPLICATION_CREDENTIALS, GOOGLE_SHEETS_ID } from '$app/env/private';
import { Library, LibraryError } from './library.ts';
import { SheetsRepository } from './sheets/repository.ts';

let instance: Library | undefined;

export function library() {
  if (!GOOGLE_APPLICATION_CREDENTIALS || !GOOGLE_SHEETS_ID) {
    throw new LibraryError('Configure Google Sheets in .env and restart the server.', 503);
  }
  return instance ??= new Library(new SheetsRepository(GOOGLE_APPLICATION_CREDENTIALS, GOOGLE_SHEETS_ID));
}

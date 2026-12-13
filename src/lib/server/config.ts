import { Library } from './library.ts';
import { PostgresRepository } from './postgres.ts';

export const library=(owner:string)=>new Library(new PostgresRepository(owner));

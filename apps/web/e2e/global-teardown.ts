import { dropRunDatabase } from './run-database';

export default async function globalTeardown() {
  await dropRunDatabase();
}

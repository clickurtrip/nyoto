// Creates the database in DATA_DIR and applies all migrations, then exits.
// Run before `next build` so the parallel build workers find a ready database.
import { rawDb, DATA_DIR } from '../src/lib/db';

const n = rawDb.prepare('SELECT COUNT(*) AS n FROM _migrations').get() as { n: number };
console.log(`Database ready in ${DATA_DIR} (${n.n} migrations applied).`);
rawDb.close();

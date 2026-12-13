import pg from 'pg';
export const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:10,idleTimeoutMillis:10000});
pool.on('error',()=>console.error('Database connection interrupted.'));
export type Db=Pick<pg.PoolClient,'query'>;
export async function transaction<T>(work:(db:pg.PoolClient)=>Promise<T>,rollback=false) {
  const db=await pool.connect();
  try {
    await db.query('begin');
    const result=await work(db);
    await db.query(rollback?'rollback':'commit');
    return result;
  } catch(error) {
    await db.query('rollback');
    throw error;
  } finally {db.release()}
}

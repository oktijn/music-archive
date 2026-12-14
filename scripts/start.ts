// The local launcher never publishes a network listener.
const env=process.env;
const origin=new URL(env.BETTER_AUTH_URL||'http://127.0.0.1:5173');
if(!env.DATABASE_URL || !env.BETTER_AUTH_SECRET || origin.protocol!=='http:' ||
   origin.hostname!=='127.0.0.1'||!origin.port||origin.origin!==env.BETTER_AUTH_URL){
  throw Error('Configure the database, secret and an explicit http://127.0.0.1:port origin for local use.');
}
Object.assign(env,{HOST:'127.0.0.1',PORT:origin.port,ORIGIN:origin.origin,BODY_SIZE_LIMIT:'13M'});
await import(new URL('../build/index.js',import.meta.url).href);

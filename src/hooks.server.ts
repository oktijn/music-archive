import { error } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { origin } from '#lib/server/auth.ts';
import { budget } from '#lib/server/access.ts';

export const handle:Handle=async({event,resolve})=>{
  const {request,url}=event;
  if(url.pathname.startsWith('/api/')) {
    if(url.origin!==origin) error(403,'Use the configured Music Archive address.');
    if(!['GET','HEAD'].includes(request.method) && request.headers.get('origin')!==origin) error(403,'Origin rejected.');
    if(Number(request.headers.get('content-length'))>13*1024*1024) error(413,'Request too large.');
    if(!['GET','HEAD'].includes(request.method) || /\/(metadata|tracks|vocabulary|social)$/.test(url.pathname))
      await budget('api',event.getClientAddress(),180,60);
  }
  const response=await resolve(event);
  response.headers.set('X-Robots-Tag','noindex, nofollow');
  response.headers.set('Referrer-Policy','no-referrer');
  response.headers.set('X-Content-Type-Options','nosniff');
  response.headers.set('X-Frame-Options','DENY');
  if(url.pathname.startsWith('/api/')&&!response.headers.has('Cache-Control')) response.headers.set('Cache-Control','private, no-store');
  return response;
};

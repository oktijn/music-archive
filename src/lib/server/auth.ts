import { betterAuth } from 'better-auth';
import { pool } from './db.ts';
import {spotifyIdentity} from './spotify.ts';
import {APIError,createAuthMiddleware} from 'better-auth/api';
import {deliverLink,linkLifetime} from './mail.ts';
import {passwordIssue,usernameIssue} from '../room/credentials.ts';

const env=process.env;
export const origin=env.BETTER_AUTH_URL || 'http://127.0.0.1:5173';
const google=env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET;
const spotify=env.SPOTIFY_CLIENT_ID && env.SPOTIFY_CLIENT_SECRET;
export const providers=[...(google?['google']:[]),...(spotify?['spotify']:[])];
function oauthProfile() {
  return {name:'listener_'+crypto.randomUUID().slice(0,10).replace('-',''),image:undefined};
}
export function createAuth() {
  if(!env.DATABASE_URL || !env.BETTER_AUTH_SECRET || env.BETTER_AUTH_SECRET.length<32) throw Error('Private configuration required');
  return betterAuth({
    appName:'Music Archive',database:pool,baseURL:origin,secret:env.BETTER_AUTH_SECRET,
    trustedOrigins:[origin],logger:{disabled:true},
    advanced:{cookiePrefix:'archive-'+new URL(origin).port,useSecureCookies:origin.startsWith('https:'),ipAddress:{disableIpTracking:true},
      defaultCookieAttributes:{httpOnly:true,sameSite:'lax'}},
    hooks:{before:createAuthMiddleware(async ctx=>{
      const signup=ctx.path==='/sign-up/email';
      if(signup && usernameIssue(ctx.body?.name??''))throw new APIError('BAD_REQUEST',{message:'Invalid username.'});
      if(signup||ctx.path==='/reset-password'||ctx.path==='/change-password'){
        const problem=passwordIssue((signup?ctx.body?.password:ctx.body?.newPassword)??'');
        if(problem)throw new APIError('BAD_REQUEST',{message:problem});
      }
    })},
    emailAndPassword:{enabled:true,requireEmailVerification:true,minPasswordLength:4,maxPasswordLength:12000,
      revokeSessionsOnPasswordReset:true,resetPasswordTokenExpiresIn:linkLifetime.reset,
      sendResetPassword:({user,token})=>deliverLink('reset',user,token,origin)},
    emailVerification:{sendOnSignUp:true,autoSignInAfterVerification:false,expiresIn:linkLifetime.verify,
      sendVerificationEmail:({user,token})=>deliverLink('verify',user,token,origin)},
    user:{deleteUser:{enabled:true}},
    session:{expiresIn:7*86400,updateAge:86400,freshAge:600},
    account:{encryptOAuthTokens:true,accountLinking:{enabled:true,disableImplicitLinking:true,allowDifferentEmails:false,allowUnlinkingAll:false}},
    socialProviders:{
      ...(google?{google:{clientId:env.GOOGLE_CLIENT_ID!,clientSecret:google,scope:['openid','email','profile'],disableDefaultScope:true,mapProfileToUser:oauthProfile}}:{}),
      ...(spotify?{spotify:{clientId:env.SPOTIFY_CLIENT_ID!,clientSecret:spotify,scope:[],disableDefaultScope:true,disableSignUp:true,getUserInfo:spotifyIdentity}}:{})
    }
  });
}
let instance:ReturnType<typeof createAuth>|undefined;
export const auth=()=>instance??=createAuth();

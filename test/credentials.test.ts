import {it,expect} from 'vitest';
import {emailIssue,usernameIssue,passwordIssue,normalizeName} from '../src/lib/room/credentials.ts';
import {handle} from '../src/lib/server/access.ts';

it('requires four characters and any one qualifying category',()=>{
  for(const sample of ['Abcd','abc1','abc!','1234','ëÉef','ab_c','a🔑cd','a'.repeat(160)+' 8'])expect(passwordIssue(sample)).toBe('');
  for(const sample of ['','ABC','abcd','ab🔑','a long lower case phrase'])expect(passwordIssue(sample)).toBeTruthy();
});
it('folds only ASCII uppercase and shares the same username rules with API parsers',()=>{
  for(const name of ['AAA','09-','a_0','A-'.repeat(12),'login','api']){
    expect(usernameIssue(name)).toBe('');
    expect(handle.parse(name)).toBe(name.toLowerCase());
  }
  expect(normalizeName('KaB')).toBe('Kab');
  for(const name of ['','ab','a'.repeat(25),'abc\n','a b','abc ','a/b','a\\b','a.b','%2F','<a>','Kab','ébc','abc\0']){
    expect(usernameIssue(name)).toBeTruthy();
    expect(handle.safeParse(name).success).toBe(false);
  }
});
it('distinguishes empty from invalid email',()=>{
  expect(emailIssue(' ')).toMatch(/required/);
  for(const email of ['broken@','wrong','a@@example.test','x y@test.com'])expect(emailIssue(email)).toMatch(/valid/);
  expect(emailIssue('person+test@archive.test')).toBe('');
});

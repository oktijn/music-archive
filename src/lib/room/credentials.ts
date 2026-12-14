// Use ASCII-only case folding so non-Latin lookalikes cannot turn into handles.
export const normalizeName=(text:string)=>text.replace(/[A-Z]/g,c=>c.toLowerCase());
export const usernamePattern=/^[a-z0-9_-]{3,24}$/;
export function usernameIssue(text:string){
  const name=normalizeName(text);
  if(!name)return 'Username is required.';
  if(name.length<3)return 'Username must contain at least three characters.';
  if(name.length>24)return 'Username cannot exceed 24 characters.';
  return usernamePattern.test(name)?'':'Use only letters a–z, numbers, underscores and dashes.';
}

export const passwordHint='At least 4 characters with an uppercase letter, a number or a special character.';
export function passwordIssue(text:string){
  if(!text)return 'Password is required.';
  if(Array.from(text).length<4)return 'Password must contain at least four characters.';
  return /[\p{Lu}\p{N}\p{P}\p{S}]/u.test(text)?'':'Include an uppercase letter, a number or a special character.';
}

export function emailIssue(text:string){
  const email=text.trim();
  if(!email)return 'Email address is required.';
  return email.length<=254 && /^(?!\.)(?!.*\.\.)[A-Za-z0-9_'+.\-]*[A-Za-z0-9_+\-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/.test(email)
    ?'':'Enter a valid email address.';
}

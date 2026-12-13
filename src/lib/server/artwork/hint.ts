import sharp from 'sharp';
import { prominent } from '../../music/color.ts';

// Discard lettering before sending a clue to the game, even if CSS is disabled.
export async function artworkHint(cover:Buffer, stage:'color'|'blur') {
  const image = sharp(cover).toColourspace('srgb');
  if (stage === 'blur') {
    return image.resize(7,7,{fit:'fill',kernel:'linear'}).blur(.65).webp({lossless:true}).toBuffer();
  }
  const pixels = await image.resize(36,36,{fit:'fill'}).ensureAlpha().raw().toBuffer();
  const color = prominent(new Uint8ClampedArray(pixels));
  if (!color) return null;
  return sharp(Buffer.from(color),{raw:{width:1,height:1,channels:3}}).webp({lossless:true}).toBuffer();
}

import { mkdir, stat } from 'node:fs/promises';
import sharp from 'sharp';
import { decorations, views } from '../src/lib/room/catalogue.ts';

const assets = [
  ...decorations.flatMap(item => item.asset ? [{id:item.asset,ratio:item.ratio}] : []),
  ...['window-open','window-closed',...views.map(([key]) => key)].map(id => ({id,ratio:1280/1120}))
];

await mkdir('static/interior', {recursive:true});
for (const {id,ratio} of assets) {
  const path = 'assets/interior/' + id + '.png';
  const file = await stat(path);
  const input = sharp(path);
  const {width,height} = await input.metadata();
  if (Math.abs(width / height - ratio) > .0001) throw Error('Check catalogue dimensions for ' + id);
  for (const small of [true,false]) {
    const target = 'static/interior/' + id + (small ? '-small' : '') + '.webp';
    const cached = await stat(target).catch(() => null);
    if (cached && cached.mtimeMs > file.mtimeMs) continue;
    const size = small ? 240 : 1440;
    await input.clone().resize(size,size,{fit:'inside',withoutEnlargement:true})
      .webp({quality:small ? 82 : 90,alphaQuality:100}).toFile(target);
  }
}

import { collator, groupName, type Sort } from './browse.ts';
import { hashName } from './color.ts';
import { displayFormat, wishlistFormats, type Formats } from './formats.ts';
import type { Release } from './release.ts';

export interface Slot {
  record: Release;
  orientation: 'upright' | 'slant' | 'front' | 'stack';
  left: number;
  bottom: number;
  width: number;
  height: number;
}
export interface Shelf {
  format:string;
  height:number;
  slots:Slot[];
  label:string;
  stackEligible:boolean;
}

export const batchSize = 120;
const leanSpace = 12;
const thickness = (record:Release, vinyl:boolean) => vinyl ? 18 + hashName(record.id) % 6 : 25;
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#*';

function batches(records: Release[], formats: Formats, groupBy:Sort | undefined, reverse:boolean) {
  const batches = new Map<string,Release[]>();
  for (const record of records) {
    const format = displayFormat(record,formats);
    const group = batches.get(format) ?? [];
    group.push(record);
    batches.set(format, group);
  }
  // Keep the catalogue's sort order inside each initial, including accented and numeric titles.
  if (groupBy === 'artist' || groupBy === 'title') {
    const rank = (r:Release) => {
      const index = alphabet.indexOf(groupName(r,groupBy));
      return index < 0 ? Infinity : reverse ? -index : index;
    };
    for (const batch of batches.values()) batch.sort((a,b) => rank(a) - rank(b));
  }
  return [...batches].sort(([a],[b]) => collator.compare(a,b));
}

function plate(slots:Slot[], sort?:Sort) {
  if (!sort) return '';
  const names = [...new Set(slots.map(s => groupName(s.record,sort)))];
  if (sort === 'artist' || sort === 'title') {
    return names.length > 1 ? names[0] + '–' + names.at(-1) : names[0];
  }
  return names.join(' · ');
}

interface Plan extends Shelf {
  cover:number;
  remaining:number;
  page:number;
}

function pack(format:string, records:Release[], width:number, plans:Plan[], sequence:{eligible:number}, sort?:Sort) {
  const vinyl = format === 'Vinyl';
  const compact = width < 445;
  const height = vinyl ? (compact ? 305 : 342) : (compact ? 196 : 206);
  const cover = vinyl ? height : Math.floor(height / .902);
  const widths = records.map(r => thickness(r,vinyl));
  const names = records.map(r => sort ? groupName(r,sort) : '');
  const unknown = names.indexOf('Unknown');
  let i = 0;
  while (i < records.length) {
    const end = i < unknown ? unknown : records.length;
    const page = Math.floor(i / batchSize);
    const slots:Slot[] = [];
    let used = 0;
    const size = Math.min(end-i-Number(width >= cover*2), (vinyl ? 7 : 5) + hashName(records[i].id) % 3);
    // Don't split a complete range just to display a stack.
    const fits = sort && (end-i)*18 <= width && widths.slice(i,end).reduce((a,b)=>a+b,0) <= width;
    const stackEligible = end-i >= 3 && width >= cover && (!fits || cover + widths.slice(i+size,end).reduce((a,b)=>a+b,0) <= width);
    if (stackEligible && [0,3].includes(sequence.eligible++ % 5)) {
      let bottom = 0;
      for (let j = 0; j < size; j++,i++) {
        slots.push({record:records[i],orientation:'stack',width:cover,height:widths[i],left:0,bottom});
        bottom += widths[i];
      }
      used = cover;
    }
    let boundary = 0;
    while (i < end && used + widths[i] <= width) {
      if (used >= width*.75 && names[i-1] !== names[i]) boundary = slots.length;
      slots.push({record:records[i],orientation:'upright',width:widths[i],height,left:used,bottom:0});
      used += widths[i++];
    }
    // Prefer a whole classification when it costs less than a quarter of a board.
    if (i < end && boundary && names[i-1] === names[i]) {
      used = slots[boundary].left;
      i -= slots.length - boundary;
      slots.length = boundary;
    }
    plans.push({format,height,cover,page,remaining:width-used,slots,label:plate(slots,sort),stackEligible});
  }
}

function displayCovers(plans:Plan[], grouped:boolean, hasCover:(record:Release)=>boolean) {
  const candidates = [];
  for (const plan of plans) {
    const fits = (s:Slot) => s.orientation === 'upright' && plan.cover - s.width <= plan.remaining;
    const slot = plan.slots.findLast(s => fits(s) && hasCover(s.record)) ?? plan.slots.findLast(fits);
    if (!slot) continue;
    candidates.push({plan,slot,rank:hashName('display:' + slot.record.id),known:Number(hasCover(slot.record))});
  }
  candidates.sort((a,b) => a.plan.page-b.plan.page || b.known-a.known || a.rank-b.rank);
  const count = grouped ? Math.ceil(candidates.length * .65) : Math.max(1,Math.floor(plans.length / 6));
  for (const {plan,slot,rank} of candidates.slice(0,count)) {
    if (!grouped && plan !== candidates[0].plan && rank / 2**32 >= .12) continue;
    plan.remaining -= plan.cover - slot.width;
    slot.orientation = 'front';
    slot.width = plan.cover;
  }
}

function position(plan:Plan):Shelf {
  const {format,height,stackEligible,slots,label} = plan;
  let left = 0;
  for (const [i,slot] of slots.entries()) {
    if (slot.orientation === 'upright' && slots[i-1]?.orientation === 'upright'
        && hashName(slot.record.id) % 13 === 0 && plan.remaining >= leanSpace) {
      plan.remaining -= leanSpace;
      left += leanSpace;
      slot.orientation = 'slant';
    }
    if (!slot.bottom) {
      slot.left = left;
      left += slot.width;
    }
  }
  return {format,height,stackEligible,slots,label};
}

export function shelfRows(records:Release[], width:number, groupBy?:Sort, formats:Formats = wishlistFormats(records),
  hasCover = (record:Release) => Boolean(record.artwork), reverse = false) {
  if (width < 25) return [];
  const plans:Plan[] = [];
  const sequence = {eligible:0};
  for (const [format,batch] of batches(records,formats,groupBy,reverse)) pack(format,batch,width,plans,sequence,groupBy);
  displayCovers(plans,Boolean(groupBy),hasCover);
  return plans.map(position);
}

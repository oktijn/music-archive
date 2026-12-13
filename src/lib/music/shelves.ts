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
interface Plate { label:string; left:number; width:number }
export interface Shelf {
  format:string;
  height:number;
  slots:Slot[];
  plates:Plate[];
  stackEligible:boolean;
}

export const batchSize = 120;
const leanSpace = 12;
const maxGroups = 5;
const thickness = (record:Release, vinyl:boolean) => vinyl ? 18 + hashName(record.id) % 6 : 25;
const plateWidth = (label:string) => label ? Math.min(175, Math.max(60, label.length * 7 + 24)) : 0;

function batches(records: Release[], formats: Formats, groupBy?:Sort) {
  const batches = new Map<string, Map<string, Release[]>>();
  for (const record of records) {
    const format = displayFormat(record,formats);
    const groups = batches.get(format) ?? new Map<string,Release[]>();
    const label = groupBy ? groupName(record,groupBy) : '';
    const group = groups.get(label) ?? [];
    group.push(record);
    groups.set(label, group);
    batches.set(format, groups);
  }
  return [...batches].sort(([a],[b]) => collator.compare(a,b));
}

// Each group reserves enough width for both its plate and its physical contents.
interface Segment {
  label:string;
  slots:Slot[];
  used:number;
  width:number;
}
interface Plan {
  format:string;
  height:number;
  cover:number;
  remaining:number;
  segments:Segment[];
  stackEligible:boolean;
  page:number;
}

function pack(format:string, groups:Map<string,Release[]>, width:number, plans:Plan[], sequence:{eligible:number}) {
  const vinyl = format === 'Vinyl';
  const compact = width < 445;
  const height = vinyl ? (compact ? 305 : 342) : (compact ? 196 : 206);
  const cover = vinyl ? height : Math.floor(height / .902);
  let count = 0;
  const newPlan = ():Plan => ({
    format, height, cover, remaining:width, segments:[], stackEligible:false, page:Math.floor(count / batchSize)
  });
  let plan = newPlan();
  // Two of every five eligible rows. Ineligible rows never advance the sequence.
  for (const [label,records] of groups) {
    let i = 0;
    const minWidth = Math.min(width,plateWidth(label));
    while (i < records.length) {
      if (plan.segments.length === maxGroups ||
          plan.remaining < Math.max(minWidth,thickness(records[i],vinyl))) {
        plans.push(plan);
        plan = newPlan();
      }
      const start = i;
      const segment:Segment = {label,slots:[],used:0,width:0};
      if (!plan.stackEligible && records.length - i >= 3 && plan.remaining >= cover) {
        plan.stackEligible = true;
        const index = sequence.eligible++ % 5;
        const stack = index === 0 || index === 3;
        if (stack) {
          const spare = plan.remaining >= cover * 2 ? 1 : 0;
          const stackSize = Math.min(records.length - i - spare, (vinyl ? 7 : 5) + hashName(records[i].id) % 3);
          let bottom = 0;
          for (let j = 0; j < stackSize; j++) {
            const record = records[i++];
            const edge = thickness(record,vinyl);
            segment.slots.push({record,orientation:'stack',width:cover,height:edge,left:0,bottom});
            bottom += edge;
          }
          segment.used = cover;
        }
      }
      while (i < records.length) {
        const record = records[i];
        const size = thickness(record,vinyl);
        if (segment.used + size > plan.remaining) break;
        segment.slots.push({record,orientation:'upright',width:size,height,left:segment.used,bottom:0});
        segment.used += size;
        i++;
      }
      count += i - start;
      segment.width = Math.max(segment.used,minWidth);
      plan.segments.push(segment);
      plan.remaining -= segment.width;
    }
  }
  if (plan.segments.length) plans.push(plan);
}

function expand(plan:Plan, segment:Segment, extra:number) {
  segment.used += extra;
  plan.remaining -= Math.max(0,segment.used - segment.width);
  segment.width = Math.max(segment.used,segment.width);
}

function displayCovers(plans:Plan[], grouped:boolean, hasCover:(record:Release)=>boolean) {
  const candidates = [];
  for (const plan of plans) {
    for (const segment of plan.segments) {
      // Prefer a known cover at the end of the run. Never change layout as images decode.
      const fits = (s:Slot) => s.orientation === 'upright' &&
        segment.used - s.width + plan.cover <= segment.width + plan.remaining;
      const slot = segment.slots.findLast(s => fits(s) && hasCover(s.record)) ?? segment.slots.findLast(fits);
      if (!slot) continue;
      const rank = hashName('display:' + slot.record.id);
      candidates.push({plan,segment,slot,rank,known:Number(hasCover(slot.record))});
    }
  }
  candidates.sort((a,b) => a.plan.page-b.plan.page || b.known-a.known || a.rank-b.rank);
  const chosen = new Set<Plan>();
  for (const {plan,segment,slot,rank} of candidates) {
    if (chosen.size >= Math.max(1,Math.floor(plans.length / (grouped ? 14 : 6)))) break;
    if (chosen.has(plan) || (chosen.size && rank / 2**32 >= (grouped ? .018 : .12))) continue;
    const extra = plan.cover - slot.width;
    expand(plan,segment,extra);
    for (const next of segment.slots) if (next.left > slot.left) next.left += extra;
    slot.orientation = 'front';
    slot.width = plan.cover;
    chosen.add(plan);
  }
}

function position(plan:Plan):Shelf {
  const {format,height,stackEligible} = plan;
  const slots:Slot[] = [];
  const plates:Plate[] = [];
  let left = 0;
  for (const segment of plan.segments) {
    let shift = 0;
    for (const [i,slot] of segment.slots.entries()) {
      if (slot.orientation === 'upright' && segment.slots[i-1]?.orientation === 'upright'
          && hashName(slot.record.id) % 13 === 0 && segment.used + leanSpace <= segment.width + plan.remaining) {
        expand(plan,segment,leanSpace);
        shift += leanSpace;
        slot.orientation = 'slant';
      }
      slot.left += left + shift;
      slots.push(slot);
    }
    if (segment.label) plates.push({label:segment.label,left,width:segment.width});
    left += segment.width;
  }
  return {format,height,stackEligible,slots,plates};
}

export function shelfRows(records:Release[], width:number, groupBy?:Sort, formats:Formats = wishlistFormats(records),
  hasCover = (record:Release) => Boolean(record.artwork)) {
  if (width < 25) return [];
  const plans:Plan[] = [];
  const sequence = {eligible:0};
  for (const [format,groups] of batches(records,formats,groupBy)) pack(format,groups,width,plans,sequence);
  displayCovers(plans,Boolean(groupBy),hasCover);
  return plans.map(position);
}

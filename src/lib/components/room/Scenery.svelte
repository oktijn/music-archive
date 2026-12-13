<script lang="ts">
  import Palm from './Palm.svelte';
</script>

<div aria-hidden="true" class="prop couch">
  <div class="piece">
    <div class="back"></div>
    <div class="seat"></div>
    <div class="arm"></div>
  </div>
</div>

<div aria-hidden="true" class="prop stereo">
  <div class="piece">
    <div class="lid"></div>
    <div class="deck">
      <div class="platter"></div>
      <div class="tonearm"></div>
    </div>
    <div class="front"><i></i><i></i><i></i></div>
    <div class="console"><div></div><div></div></div>
  </div>
</div>

<div aria-hidden="true" class="prop plant">
  <div class="piece">
    <Palm />
    <div class="pot"></div>
  </div>
</div>

<div aria-hidden="true" class="prop painting">
  <div class="piece"><div class="print"></div></div>
</div>

<style>
  .prop {position:absolute;inset-block:0;pointer-events:none;--w:calc(var(--aisle) - 4.4vw);width:var(--w);
    --h:min(38vw,600px);left:calc(var(--station) + var(--place) * var(--step) + 2.2vw)}
  .piece {height:var(--h);width:100%;position:sticky;top:max(0px,calc(100svh - var(--h) + 54px));
    filter:drop-shadow(7px 9px 10px #0e0e0c65)}
  .piece:before {content:'';position:absolute;inset:auto -12% -3% -12%;height:10%;
    background:radial-gradient(ellipse,#0e0e0bbd,transparent 71%)}
  .couch {--place:-1;--h:min(28vw,510px)}
  .couch .piece {border-bottom:18px solid #24170f;border-radius:20px;
    background:linear-gradient(0deg,#31211c 12%,#62493a 35%,transparent 36%)}
  .back,.seat,.arm {position:absolute;border:2px solid #36281e;
    background:linear-gradient(100deg,#19141060 0%,transparent 12% 89%,#130f0a75),
      linear-gradient(#82664c,#64503f 8%,#534030 76%,#2d2018),#675241;
    box-shadow:inset 0 2px 6px #f4d0a255,inset -10px -8px 18px #120e0b66,0 6px 12px #100a0799}
  .back {inset:2% 5% 29% 0;border-radius:26px 34px 11px 12px}
  .back:after {content:'';position:absolute;inset:8%;
    background:radial-gradient(circle,#251a11 3%,#160f08ac 4%,transparent 20%) 0 0/24% 43%}
  .seat {inset:62% 6% 14% 0;border-radius:14px;background:linear-gradient(#503925,#8d735a 18%,#634732 36%,#463324)}
  .arm {inset:36% 0 0 82%;border-radius:26px 26px 12px 12px}
  .stereo {--place:0;--h:min(40vw,660px)}
  .lid {position:absolute;inset:0 6% 70%;border:4px solid #b1b8ae47;border-radius:6px 6px 2px 2px;
    background:linear-gradient(125deg,#b2b9ae3b,transparent 45%,#16181814 46% 65%,#e0e7dc25 66%,#2628271c);
    box-shadow:inset 1px 2px 2px #e6e9de66,3px -4px 2px #14151477;transform:perspective(560px) rotateX(-15deg)}
  .deck {position:absolute;inset:26% 3% 60%;background:var(--metal);
    clip-path:polygon(3% 0,97% 0,100% 100%,0 100%)}
  .platter {position:absolute;inset:3% 24% 23% 6%;border-radius:50%;
    background:repeating-radial-gradient(ellipse,transparent 0 3%,#fffcf519 3.5% 4%),conic-gradient(#101010,#393834,#101010,#343335,#101010);
    box-shadow:0 3px #151412,0 7px #a19f96,0 9px #272a28,0 11px #a29f93,0 14px 5px #090909}
  .platter:after {content:'';position:absolute;inset:33%;border-radius:50%;background:#a67a44}
  .tonearm {position:absolute;top:7%;right:7%;width:13%;height:37%;background:var(--silver);border-radius:50%;
    box-shadow:0 5px #34332f,0 9px #131310}
  .tonearm:after {content:'';position:absolute;top:50%;right:50%;width:265%;height:6px;transform:rotate(-14deg);
    transform-origin:right;background:linear-gradient(#fff,#565853);border-left:14px solid #b2a57a;box-shadow:0 4px 3px #000b}
  .front {position:absolute;inset:40% 3% 52%;background:var(--silver);box-shadow:0 5px 5px #0f0b0b;
    display:flex;align-items:center;padding:0 5%;gap:3%;z-index:1}
  .front i {width:5%;aspect-ratio:1;border-radius:50%;background:conic-gradient(#999,#fff,#555,#ddd,#999);box-shadow:1px 2px 2px black}
  .front i:last-child {margin-left:auto;background:#292827}
  .console {position:absolute;inset:49% 0 4%;display:flex;gap:3px;padding:4%;background:var(--timber);box-shadow:var(--join)}
  .console div {flex:1;background:repeating-linear-gradient(90deg,transparent 0 6px,#160f08ab 7px 9px),var(--timber);box-shadow:var(--bezel)}
  .console:after {content:'';position:absolute;inset:100% 6% -8%;border-inline:18px solid #322217}
  .plant {--place:1;--h:min(54vw,860px)}
  .plant .piece {width:112%;margin-left:-6%}
  .pot {position:absolute;inset:71% 28% 0;clip-path:polygon(0 0,100% 0,86% 100%,14% 100%);
    background:linear-gradient(90deg,#40392d,#aea291 23%,#8d8270 48%,#342e28 88%);border-radius:10%;box-shadow:inset 0 9px 3px #241e19}
  .pot:after {content:'';position:absolute;inset:0;background:repeating-linear-gradient(0deg,#0002 0 1px,transparent 2px 5px)}
  .painting {--place:2;--h:min(32vw,440px)}
  .painting .piece {top:22vh;padding:9%;background:#d2c7af;border:12px solid #31251d;
    box-shadow:0 0 0 2px #16120d,inset 0 5px 13px #221f187a}
  .painting .piece:before {display:none}
  .print {height:100%;background:linear-gradient(28deg,#2c3935 35%,transparent 35.4%),
    radial-gradient(circle at 35% 36%,#ad5e3a 0 21%,transparent 21.3%),
    linear-gradient(-48deg,#9b844d 36%,transparent 36.3%),#b5ad95}
  @media(max-width:780px){.prop{display:none}}
</style>

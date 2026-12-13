<div class="piece" aria-hidden="true">
  <div class="lid"></div>
  <div class="deck"><div class="platter"></div><div class="tonearm"></div></div>
  <div class="front"><i></i><i></i><i></i></div>
  <div class="console"><div></div><div></div></div>
</div>

<style>
  .piece {width:100%;height:100%;position:relative;container-type:inline-size}
  .lid {position:absolute;inset:0 6% 70%;border:1cqw solid #b1b8ae47;border-radius:6px 6px 2px 2px;
    background:linear-gradient(125deg,#b2b9ae3b,transparent 45%,#16181814 46% 65%,#e0e7dc25 66%,#2628271c);
    box-shadow:inset 1px 2px 2px #e6e9de66,3px -4px 2px #14151477;transform:perspective(560px) rotateX(-15deg)}
  .deck {position:absolute;inset:26% 3% 60%;background:var(--metal);
    clip-path:polygon(3% 0,97% 0,100% 100%,0 100%)}
  .platter {position:absolute;inset:3% 24% 23% 6%;border-radius:50%;
    background:repeating-radial-gradient(ellipse,transparent 0 3%,#fffcf519 3.5% 4%),conic-gradient(#101010,#393834,#101010,#343335,#101010);
    box-shadow:0 1cqw #151412,0 1.8cqw #a19f96,0 2.4cqw #272a28,0 3cqw #a29f93,0 3.6cqw 1cqw #090909}
  .platter:after {content:'';position:absolute;inset:33%;border-radius:50%;background:#a67a44}
  .tonearm {position:absolute;top:7%;right:7%;width:13%;height:37%;background:var(--silver);border-radius:50%;
    box-shadow:0 5px #34332f,0 9px #131310}
  .tonearm:after {content:'';position:absolute;top:50%;right:50%;width:265%;height:1.55cqw;transform:rotate(-14deg);
    transform-origin:right;background:linear-gradient(#fff,#565853);border-left:4cqw solid #b2a57a;box-shadow:0 4px 3px #000b}
  .front {position:absolute;inset:40% 3% 52%;background:var(--silver);box-shadow:0 5px 5px #0f0b0b;
    display:flex;align-items:center;padding:0 5%;gap:3%;z-index:1}
  .front i {width:5%;aspect-ratio:1;border-radius:50%;background:conic-gradient(#999,#fff,#555,#ddd,#999);box-shadow:1px 2px 2px black}
  .front i:last-child {margin-left:auto;background:#292827}
  .console {position:absolute;inset:49% 0 4%;display:flex;gap:3px;padding:4%;background:var(--timber);box-shadow:var(--join)}
  .console div {flex:1;background:repeating-linear-gradient(90deg,transparent 0 6px,#160f08ab 7px 9px),var(--timber);box-shadow:var(--bezel)}
  .console:after {content:'';position:absolute;inset:100% 6% -8%;border-inline:5cqw solid #322217}

</style>

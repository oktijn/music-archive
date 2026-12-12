<script lang="ts">
  let { options, value, change, label }: {
    options: [string,string]; value: string; change: (value: string) => void; label: string;
  } = $props();
</script>

<div class="selector" role="group" aria-label={label} class:right={value === options[1]} class:neutral={!options.includes(value)}>
  <button aria-pressed={value === options[0]} onclick={() => change(options[0])}>{options[0]}</button>
  <button class="pivot" aria-label={'Switch ' + label} onclick={() => change(options[value === options[0] ? 1 : 0])}>
    <span><i></i></span>
  </button>
  <button aria-pressed={value === options[1]} onclick={() => change(options[1])}>{options[1]}</button>
</div>

<style>
  .selector {display:flex;align-items:center;gap:12px;--offset:-16px;--angle:-16deg}
  .right {--offset:16px;--angle:16deg}
  .neutral {--offset:0px;--angle:0deg}
  button {font:600 12px var(--sans);text-transform:uppercase;letter-spacing:.11em;color:var(--engrave,#dfd2b7);
    min-height:38px;text-shadow:0 1px #110c07,0 -1px #1b150d}
  button[aria-pressed=true],button:hover {color:#ffd695;text-shadow:0 0 7px #ffae525c,0 1px #000}
  .pivot {width:64px;display:grid;place-items:center;position:relative}
  .pivot:before {content:'';position:absolute;inset:10px 0;border-radius:20px;box-shadow:0 1px 1px #ffffff70,inset 0 2px 6px #000;background:#14120e}
  span {display:block;width:32px;height:32px;border-radius:50%;position:relative;
    background:radial-gradient(circle,#12100e 37%,#65615b 41%,transparent 44%),
      conic-gradient(#f4f4ed,#535451,#dfddd4,#77736d,#fff,#686760,#faf6eb);
    box-shadow:0 2px 4px #000b,inset 0 1px 2px #fff}
  i {position:absolute;width:26px;height:11px;top:10px;left:15px;transform-origin:0 50%;
    background:linear-gradient(#767775,#fff,#bbbcb7 45%,#585854 86%,#bebbb4);
    transition:transform .19s ease-in-out}
  .selector:not(.right) i {transform:rotateY(139deg)}
  .selector.right i {transform:rotateY(41deg)}
  .selector.neutral i {transform:rotateY(90deg)}
  span:after {content:'';position:absolute;inset:6px;border-radius:50%;border:1px solid #67655e;
    transform:translateX(var(--offset)) rotate(var(--angle));transition:transform .22s cubic-bezier(.3,.2,.26,1.35);
    background:radial-gradient(ellipse at 42% 23%,#fff,#d5d4cb 37%,#908f8a 69%,#e0dfd6);
    box-shadow:0 3px 4px #000a,inset 0 0 0 1px #ffffff99}
  @media(max-width:600px){button{font-size:11px}.selector{gap:9px}}
</style>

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
  .selector {display:flex;align-items:center;gap:12px;--reach:-21px;--stretch:-1}
  .right {--reach:21px;--stretch:1}
  .neutral {--reach:0px;--stretch:0}
  button {min-height:44px;font:700 12px var(--sans);text-transform:uppercase;letter-spacing:.115em;
    color:#3e3d39;text-shadow:0 1px 1px #fff9}
  button[aria-pressed=true], button:hover {color:#120f0a;text-decoration:underline;
    text-decoration-color:#694720;text-underline-offset:6px;text-decoration-thickness:2px}
  .pivot {width:68px;display:grid;place-items:center;position:relative}
  .pivot:before {content:'';position:absolute;inset:10px 5px;border-radius:20px;
    background:linear-gradient(#050506,#2d2b28);box-shadow:0 1px 1px #fff9,inset 0 3px 4px #000,inset 0 0 0 1px #302c27}
  span {display:block;width:36px;height:36px;border-radius:50%;position:relative;
    background:radial-gradient(circle,#111 46%,#302f2e 54%,#121110 58%,transparent 61%),
      conic-gradient(from 25deg,#93938e,#eee 14%,#515451 23%,#ddd 36%,#fff 43%,#8c8a83,#454745 68%,#fff 83%,#93938e);
    box-shadow:0 2px 3px #0009,inset 0 1px 1px #fffd}
  i {position:absolute;width:24px;height:13px;top:11.5px;left:15px;transform-origin:3px 50%;
    transform:scaleX(var(--stretch));border-radius:8px;
    background:linear-gradient(#6f7173,#fafbfa 16%,#eee 24%,#a2a3a2 43%,#44423e 58%,#272622 72%,#ada79c 95%);
    transition:transform .19s cubic-bezier(.4,.1,.23,1.12)}
  span:after {position:absolute;content:'';inset:7px;border-radius:50%;
    transform:translateX(var(--reach));transition:transform .19s cubic-bezier(.4,.1,.23,1.12);
    background:radial-gradient(ellipse at 38% 18%,#fff 3%,#ffffff33 22%,transparent 54%),
      linear-gradient(172deg,#82909a,#eef0ee 32%,#aaa8a1 48%,#373833 54%,#625f5a 65%,#ede8df 92%);
    box-shadow:0 3px 4px #0009,inset 0 0 0 1px #ffffff50,inset 0 -2px 2px #38373466}
  @media(max-width:600px){button{font-size:11px}.selector{gap:7px}}
</style>

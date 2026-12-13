<script lang="ts">
  import {fromMarkdown} from 'mdast-util-from-markdown';
  import type {RootContent} from 'mdast';

  let {value}:{value:string}=$props();
  const tree=$derived(fromMarkdown(value));
</script>
{#snippet render(nodes:RootContent[])}
  {#each nodes as node}
    {#if node.type==='text'}{node.value}
    {:else if node.type==='break'}<br/>
    {:else if node.type==='paragraph'}<p>{@render render(node.children)}</p>
    {:else if node.type==='strong' || node.type==='heading'}<strong>{@render render(node.children)}</strong>
    {:else if node.type==='emphasis'}<em>{@render render(node.children)}</em>
    {:else if node.type==='inlineCode'||node.type==='code'}<code>{node.value}</code>
    {:else if node.type==='link' && /^https?:\/\//i.test(node.url)}
      <a href={node.url} target="_blank" rel="noopener noreferrer nofollow ugc">{@render render(node.children)}</a>
    {:else if node.type==='list'}<ul>{@render render(node.children)}</ul>
    {:else if node.type==='listItem'}<li>{@render render(node.children)}</li>
    {:else if 'children' in node}{@render render(node.children)}
    {/if}
  {/each}
{/snippet}
<div>{@render render(tree.children)}</div>
<style>
  div{margin-top:16px;background:var(--glass);color:var(--ivory);box-shadow:var(--bezel);padding:16px 21px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}
  a{color:var(--gold);text-decoration:underline}
  p+p{margin-top:.7em}
</style>

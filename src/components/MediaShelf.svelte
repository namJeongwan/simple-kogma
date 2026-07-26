<script>
  import Cover from './Cover.svelte'
  import { percentRead } from '../lib/progress.js'
  import { thumbUrl } from '../lib/api.js'

  let { title, items = [], kind = 'series' } = $props()
</script>

{#if items.length}
  <section class="shelf">
    <h2>{title}</h2>
    <div class="rail">
      {#each items as item (item.id)}
        <a class="card" href={kind === 'series' ? `#/series/${item.id}` : `#/book/${item.id}`}>
          <Cover src={thumbUrl(kind, item.id)} alt={item.name} />
          {#if kind === 'book' && item.readProgress}
            <div class="progress"><i style={`width:${percentRead(item.readProgress, item.pagesCount)}%`}></i></div>
          {/if}
          <strong>{item.name}</strong>
          <span>{kind === 'series' ? `${item.booksCount}` : item.seriesTitle}</span>
        </a>
      {/each}
    </div>
  </section>
{/if}

<style>
  .shelf { width:100%; min-width:0; padding-bottom:20px; }
  h2 {
    margin:0 0 10px; padding:0 max(16px, env(safe-area-inset-right, 0px)) 0 max(16px, env(safe-area-inset-left, 0px));
    font-size:16px;
  }
  .rail {
    display:flex; width:100%; min-width:0; gap:12px; overflow-x:auto; padding:0 max(16px, env(safe-area-inset-right, 0px)) 4px max(16px, env(safe-area-inset-left, 0px));
    scrollbar-width:none; scroll-snap-type:x proximity; overscroll-behavior-x:contain;
  }
  .rail::-webkit-scrollbar { display:none; }
  .card { width:112px; min-width:112px; overflow:hidden; scroll-snap-align:start; }
  .card strong, .card span { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .card strong { margin-top:7px; font-size:13px; font-weight:600; }
  .card span { margin-top:2px; color:var(--muted); font-size:11px; }
  .progress { height:3px; margin-top:-3px; position:relative; background:#282830; overflow:hidden; }
  .progress i { display:block; height:100%; background:var(--accent); }
</style>

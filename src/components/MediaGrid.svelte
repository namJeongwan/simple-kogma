<script>
  import Cover from './Cover.svelte'
  import { thumbUrl } from '../lib/api.js'
  import { _ } from '../lib/i18n.js'

  let { items = [], kind = 'series' } = $props()
</script>

<div class="grid">
  {#each items as item (item.id)}
    <a class="card" href={kind === 'series' ? `#/series/${item.id}` : `#/book/${item.id}`}>
      <Cover src={thumbUrl(kind, item.id)} alt={item.name} />
      <div class="meta">
        <span class="name">{item.name}</span>
        <span class="sub">
          {kind === 'series' ? $_('home.items', { values: { count: item.booksCount } }) : item.seriesTitle}
        </span>
      </div>
    </a>
  {/each}
</div>

<style>
  .grid {
    display:grid; width:100%; min-width:0; grid-template-columns:repeat(auto-fill, minmax(min(120px, 100%), 1fr)); gap:12px;
    padding:0 max(16px, env(safe-area-inset-right, 0px)) max(24px, env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px));
  }
  .card { min-width:0; max-width:100%; overflow:hidden; }
  .meta { display:flex; min-width:0; flex-direction:column; gap:2px; padding-top:6px; font-size:13px; }
  .name, .sub { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .sub { color:var(--muted); font-size:11px; }
</style>

<script>
  import { getReadLists, thumbUrl } from '../lib/api.js'
  import { _ } from '../lib/i18n.js'
  import Cover from '../components/Cover.svelte'
  import PageHeader from '../components/PageHeader.svelte'

  let items = $state([])
  let loading = $state(true)
  let error = $state('')

  $effect(() => {
    getReadLists()
      .then((value) => (items = value))
      .catch((e) => (error = String(e)))
      .finally(() => (loading = false))
  })
</script>

<PageHeader title={$_('library.readLists')} />
{#if loading}<p class="hint">{$_('common.loading')}</p>{/if}
{#if error}<p class="err">{error}</p>{/if}
{#if !loading && !items.length}<p class="hint">{$_('library.emptyReadLists')}</p>{/if}
<div class="groups">
  {#each items as item (item.id)}
    <a href={`#/readlists/${item.id}`}>
      <div class="cover"><Cover src={thumbUrl('readlist', item.id)} alt={item.name} /></div>
      <div>
        <strong>{item.name}</strong>
        <span>{$_('library.bookCount', { values: { count: item.count } })}</span>
        {#if item.summary}<p>{item.summary}</p>{/if}
      </div>
    </a>
  {/each}
</div>

<style>
  .groups { display:grid; grid-template-columns:repeat(auto-fill, minmax(min(250px, 100%), 1fr)); gap:12px; padding:0 16px 24px; }
  .groups a { display:flex; min-width:0; align-items:center; gap:14px; padding:10px; border:1px solid #26262f; border-radius:14px; background:#15151a; }
  .cover { width:62px; flex:0 0 62px; }
  .groups a div:last-child { min-width:0; }
  strong, span, p { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  strong { font-size:14px; } span { margin-top:5px; color:var(--muted); font-size:12px; }
  p { margin:5px 0 0; color:#bdbdc5; font-size:12px; }
  .hint, .err { padding:0 16px; } .hint { color:var(--muted); } .err { color:#ff5a5a; }
</style>

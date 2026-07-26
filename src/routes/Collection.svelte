<script>
  import { getCollection } from '../lib/api.js'
  import { _ } from '../lib/i18n.js'
  import PageHeader from '../components/PageHeader.svelte'
  import MediaGrid from '../components/MediaGrid.svelte'

  let { params } = $props()
  let collection = $state(null)
  let error = $state('')

  $effect(() => {
    getCollection(params.id).then((value) => (collection = value)).catch((e) => (error = String(e)))
  })
</script>

<PageHeader title={collection?.name || $_('library.collection')} back="#/collections" />
{#if error}<p class="err">{error}</p>{/if}
{#if collection && !collection.items.length}<p class="hint">{$_('library.emptyCollection')}</p>{/if}
{#if collection}<MediaGrid items={collection.items} kind="series" />{/if}

<style>
  .hint, .err { padding:0 16px; } .hint { color:var(--muted); } .err { color:#ff5a5a; }
</style>

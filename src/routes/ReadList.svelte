<script>
  import { getReadList } from '../lib/api.js'
  import { _ } from '../lib/i18n.js'
  import PageHeader from '../components/PageHeader.svelte'
  import MediaGrid from '../components/MediaGrid.svelte'

  let { params } = $props()
  let readList = $state(null)
  let error = $state('')

  $effect(() => {
    getReadList(params.id).then((value) => (readList = value)).catch((e) => (error = String(e)))
  })
</script>

<PageHeader title={readList?.name || $_('library.readList')} back="#/readlists" />
{#if error}<p class="err">{error}</p>{/if}
{#if readList?.summary}<p class="summary">{readList.summary}</p>{/if}
{#if readList && !readList.items.length}<p class="hint">{$_('library.emptyReadList')}</p>{/if}
{#if readList}<MediaGrid items={readList.items} kind="book" />{/if}

<style>
  .summary { margin:0; padding:0 16px 18px; color:#c8c8ce; font-size:14px; line-height:1.6; white-space:pre-line; }
  .hint, .err { padding:0 16px; } .hint { color:var(--muted); } .err { color:#ff5a5a; }
</style>

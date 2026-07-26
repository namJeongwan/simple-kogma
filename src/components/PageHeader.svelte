<script>
  import { ChevronLeft } from 'lucide-svelte'
  import { _ } from '../lib/i18n.js'

  let { title, back = '#/' } = $props()
</script>

<header>
  <a href={back} aria-label={$_('common.back')}><ChevronLeft size={24} /></a>
  <h1>{title}</h1>
</header>

<style>
  header {
    display:flex; width:100%; min-width:0; align-items:center; gap:8px;
    padding:max(14px, calc(env(safe-area-inset-top, 0px) + 6px)) max(16px, env(safe-area-inset-right, 0px)) 14px max(10px, env(safe-area-inset-left, 0px));
  }
  a { display:grid; width:40px; height:40px; flex:0 0 40px; place-items:center; border-radius:10px; }
  h1 { min-width:0; margin:0; overflow:hidden; font-size:19px; text-overflow:ellipsis; white-space:nowrap; }
</style>

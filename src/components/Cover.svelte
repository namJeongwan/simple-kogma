<script>
  import { onDestroy } from 'svelte'

  // Komga sets a same-origin session cookie (KOMGA-SESSION) after login, so a
  // plain <img src> to /api is authenticated automatically — no blob/fetch, and
  // native lazy-loading + browser caching work. Thumbnail generation can lag
  // behind a large library scan, so keep a quiet placeholder visible and retry
  // with backoff instead of rendering the browser's broken-image icon.
  let { src, alt = '' } = $props()
  const retryDelays = [1000, 5000, 15000, 30000, 60000]
  let currentSrc = $state('')
  let ready = $state(false)
  let tries = 0
  let retryTimer

  $effect(() => {
    const next = src
    clearTimeout(retryTimer)
    tries = 0
    ready = false
    currentSrc = next
  })

  function retry() {
    ready = false
    if (tries >= retryDelays.length) return
    const source = src
    const delay = retryDelays[tries]
    tries += 1
    clearTimeout(retryTimer)
    retryTimer = setTimeout(() => {
      if (src !== source) return
      currentSrc = source + (source.includes('?') ? '&' : '?') + '_r=' + tries
    }, delay)
  }

  onDestroy(() => clearTimeout(retryTimer))
</script>

<div class="cover" role="img" aria-label={alt || undefined}>
  <span class="placeholder" aria-hidden="true"><i></i><i></i><i></i></span>
  {#if currentSrc}
    <img
      src={currentSrc}
      alt=""
      class:ready
      loading="lazy"
      decoding="async"
      onload={() => (ready = true)}
      onerror={retry}
    />
  {/if}
</div>

<style>
  .cover {
    position:relative; width:100%; aspect-ratio:2/3; overflow:hidden;
    border-radius:8px; background:#1a1a1f;
  }
  img {
    position:absolute; inset:0; width:100%; height:100%; object-fit:cover;
    opacity:0; transition:opacity .18s ease;
  }
  img.ready { opacity:1; }
  .placeholder {
    position:absolute; inset:0; display:flex; align-items:center; justify-content:center; gap:3px;
    background:linear-gradient(110deg, #18181d 25%, #222229 42%, #18181d 60%);
    background-size:220% 100%; animation:shimmer 1.8s ease-in-out infinite;
  }
  .placeholder i { display:block; width:5px; height:22px; border-radius:3px; background:#313139; }
  .placeholder i:nth-child(2) { height:31px; }
  @keyframes shimmer { to { background-position:-220% 0; } }
  @media (prefers-reduced-motion: reduce) {
    .placeholder { animation:none; }
  }
</style>

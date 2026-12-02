<!--
  « + N autres » sous une liste de tuile dont des éléments ne tiennent pas
  (voir l'action fitItems).
-->
<script lang="ts">
  let { count }: { count: number } = $props();
</script>

{#if count > 0}
  <p class="hidden-count">+ {count} {count > 1 ? "autres" : "autre"}</p>
{/if}

<style>
  .hidden-count {
    flex: none;
    margin: 0.15rem 0 0;
    color: var(--color-text-muted);
    font-size: 0.7rem;
  }
</style>

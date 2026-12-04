<!-- Sous-page « Boutons » : style et couleur des boutons, réglés pour chaque zone. -->
<script lang="ts">
  import {
    customize,
    DEFAULT_BUTTONS,
    readableText,
    sanitizeAppearance,
    type ButtonLook,
    type TileStyle,
    type Zone,
  } from "../../appearance";
  import { settings, updateSettings } from "./state.svelte";

  let appearance = $derived(sanitizeAppearance(settings.config?.appearance));
  let buttons = $derived(appearance.custom?.buttons ?? DEFAULT_BUTTONS);

  /** Couleur affichée quand le bouton garde celle du thème (fond de la touche sombre). */
  const THEME_KEY_COLOR = "#23262e";

  /** Styles proposés, dans l'ordre affiché (comme pour les tuiles). */
  const STYLES: { id: TileStyle; label: string }[] = [
    { id: "theme", label: "Thème" },
    { id: "flat", label: "À plat" },
    { id: "relief", label: "En relief" },
  ];

  const ZONES: { zone: Zone; label: string }[] = [
    { zone: "app", label: "Application" },
    { zone: "notch", label: "Encoche (lecture)" },
    { zone: "notchPage", label: "Page de l'encoche" },
  ];

  /** Modifie le bouton d'une zone ; un champ à `undefined` revient au thème. */
  function changeButton(zone: Zone, patch: Partial<ButtonLook>): Promise<void> {
    return updateSettings((config) => {
      config.appearance = customize(config.appearance, (next) => {
        const current = next.buttons ?? DEFAULT_BUTTONS;
        next.buttons = { ...current, [zone]: { ...current[zone], ...patch } };
      });
    });
  }

  /** Remet tous les boutons à l'apparence du thème. */
  function resetAll(): Promise<void> {
    return updateSettings((config) => {
      config.appearance = customize(config.appearance, (next) => delete next.buttons);
    });
  }
</script>

{#if settings.config}
  <h3>Style</h3>
  {#each ZONES as { zone, label } (zone)}
    <div class="row">
      <span class="name" id="button-style-{zone}">{label}</span>
      <span class="segment" role="group" aria-labelledby="button-style-{zone}">
        {#each STYLES as style (style.id)}
          <button
            type="button"
            class="key small"
            class:selected={buttons[zone].style === style.id}
            aria-pressed={buttons[zone].style === style.id}
            onclick={() => changeButton(zone, { style: style.id })}
          >
            {style.label}
          </button>
        {/each}
      </span>
    </div>
  {/each}
  <p class="hint">À plat : sans bordure ni ombre. En relief : ombre portée et biseau.</p>

  <h3>Couleur</h3>
  {#each ZONES as { zone, label } (zone)}
    <div class="row">
      <span class="name">{label}</span>
      <input
        type="color"
        aria-label="Couleur des boutons : {label}"
        value={buttons[zone].color ?? THEME_KEY_COLOR}
        onchange={(event) => changeButton(zone, { color: event.currentTarget.value })}
      />
      <input
        type="color"
        aria-label="Couleur d'écriture des boutons : {label}"
        title="Couleur d'écriture"
        value={buttons[zone].text ?? readableText(buttons[zone].color ?? THEME_KEY_COLOR).text}
        onchange={(event) => changeButton(zone, { text: event.currentTarget.value })}
      />
      <button
        type="button"
        class="key small"
        disabled={buttons[zone].color === undefined && buttons[zone].text === undefined}
        onclick={() => changeButton(zone, { color: undefined, text: undefined })}
      >
        Défaut
      </button>
    </div>
  {/each}
  <p class="hint">
    Une couleur remplace le fond des boutons ; la couleur d'écriture (à droite) remplace celle qui
    se lit sur ce fond.
  </p>

  <div class="reset">
    <button type="button" class="key" onclick={resetAll}>Réinitialiser</button>
  </div>
{/if}

<style>
  h3 {
    margin: 1.25rem 0 0.25rem;
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--color-text-muted);
  }

  h3:first-child {
    margin-top: 0;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.4rem 0;
    font-size: 0.875rem;
  }

  .name {
    flex: 1;
  }

  .segment {
    display: inline-flex;
    gap: 0.4rem;
    flex-wrap: wrap;
  }

  .segment .selected {
    border-color: var(--color-accent);
    color: var(--key-selected-fg, var(--color-accent));
  }

  input[type="color"] {
    width: 2.25rem;
    height: 1.75rem;
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
  }

  .hint {
    margin: 0.25rem 0 0;
    color: var(--color-text-muted);
    font-size: 0.8rem;
  }

  .reset {
    margin-top: 1rem;
  }
</style>

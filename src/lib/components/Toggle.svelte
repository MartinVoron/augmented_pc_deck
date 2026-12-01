<!--
  Interrupteur marche/arrêt accessible (case à cocher avec le rôle « switch ») :
  rainure creusée qui s'allume en accent, bouton en relief.
-->
<script lang="ts">
  interface Props {
    label: string;
    checked: boolean;
    disabled?: boolean;
    onchange: (checked: boolean) => void;
  }

  let { label, checked, disabled = false, onchange }: Props = $props();
</script>

<label class="toggle">
  <span>{label}</span>
  <input
    type="checkbox"
    role="switch"
    {checked}
    {disabled}
    onchange={(event) => onchange(event.currentTarget.checked)}
  />
</label>

<style>
  .toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.5rem 0;
    cursor: pointer;
  }

  input {
    appearance: none;
    flex-shrink: 0;
    position: relative;
    width: 2.5rem;
    height: 1.4rem;
    margin: 0;
    border-radius: 999px;
    background: var(--groove-bg);
    box-shadow: var(--groove-shadow);
    cursor: pointer;
    transition:
      background-color var(--duration-fade),
      box-shadow var(--duration-fade);
  }

  input::after {
    content: "";
    position: absolute;
    top: 0.15rem;
    left: 0.15rem;
    width: 1.1rem;
    height: 1.1rem;
    border: 1px solid var(--key-border);
    border-radius: 50%;
    background: var(--key-bg);
    box-shadow: var(--key-shadow);
    transition: transform var(--duration-move) var(--spring);
  }

  input:checked {
    background: var(--color-accent);
    box-shadow:
      var(--groove-shadow),
      0 0 10px color-mix(in srgb, var(--color-accent) var(--glow-strength), transparent);
  }

  input:checked::after {
    transform: translateX(1.1rem);
  }

  input:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }

  input:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
</style>

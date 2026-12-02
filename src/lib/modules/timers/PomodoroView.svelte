<!--
  Mode Pomodoro : séances de travail et pauses, avec une longue pause toutes les N séances.
  Le compte à rebours de chaque phase tourne côté Rust (notification à la fin, même
  fenêtre masquée) ; à la fin d'une phase, la suivante est prête à démarrer.
-->
<script lang="ts">
  import { Pause, Play, RotateCcw, Settings2, SkipForward } from "@lucide/svelte";
  import { onMount, untrack } from "svelte";
  import {
    formatDuration,
    listRuns,
    onTimersChanged,
    pauseTimer,
    remainingMs,
    resetTimer,
    startTimer,
    timerKey,
    type TimerRuns,
  } from ".";
  import Dialog from "../../components/Dialog.svelte";
  import type { TileConfig } from "../../grid/defaultLayout";
  import { updateTile } from "../../grid/state";
  import {
    nextPhase,
    PHASE_LABELS,
    phaseDurationMs,
    phaseEndAlert,
    sanitizePomodoro,
    type PomodoroSettings,
  } from "./pomodoro";
  import { pomodoroProgress, setPomodoroProgress } from "./pomodoroState.svelte";

  let { tile }: { tile: TileConfig } = $props();

  let key = $derived(timerKey(tile.id, "pomodoro"));
  let settings = $derived(sanitizePomodoro(tile.pomodoro));
  let progress = $derived(pomodoroProgress(tile.id));
  let runs = $state<TimerRuns>({});
  let run = $derived(runs[key]);
  let now = $state(Date.now());
  let error = $state("");
  let editing = $state(false);
  let draft = $state<PomodoroSettings>({ ...sanitizePomodoro(undefined) });

  let duration = $derived(phaseDurationMs(progress.phase, settings));
  let sessionInCycle = $derived(progress.completedWork % settings.sessionsBeforeLongBreak);

  onMount(() => {
    void listRuns()
      .then((list) => (runs = list))
      .catch((e: Error) => (error = e.message));
    return onTimersChanged((list) => (runs = list));
  });

  $effect(() => {
    if (run?.status !== "running") return;
    now = Date.now();
    const interval = setInterval(() => (now = Date.now()), 250);
    return () => clearInterval(interval);
  });

  // Une phase terminée (notification déjà envoyée par le Rust) : on prépare la suivante.
  $effect(() => {
    if (run?.status === "finished") untrack(advance);
  });

  async function act(action: () => Promise<unknown>) {
    try {
      await action();
      error = "";
    } catch (e) {
      error = (e as Error).message;
    }
  }

  function advance() {
    setPomodoroProgress(tile.id, nextPhase(progress, settings));
    void act(() => resetTimer(key));
  }

  function toggle() {
    return act(() =>
      run?.status === "running"
        ? pauseTimer(key)
        : startTimer(
            key,
            PHASE_LABELS[progress.phase],
            duration,
            phaseEndAlert(progress, settings),
          ),
    );
  }

  function openSettings() {
    draft = { ...settings };
    editing = true;
  }

  function saveSettings(event: SubmitEvent) {
    event.preventDefault();
    const next = sanitizePomodoro($state.snapshot(draft));
    editing = false;
    void updateTile(tile.id, (target) => (target.pomodoro = next));
  }
</script>

<div class="pomodoro" data-phase={progress.phase}>
  <span class="phase">
    {PHASE_LABELS[progress.phase]}
    <span
      class="dots"
      aria-label="Séance {sessionInCycle + 1} sur {settings.sessionsBeforeLongBreak}"
    >
      {#each { length: settings.sessionsBeforeLongBreak }, i (i)}
        <span class="dot" data-done={i < sessionInCycle || undefined}></span>
      {/each}
    </span>
  </span>
  <span class="time digits" role="timer" aria-label="Temps restant du Pomodoro">
    {formatDuration(remainingMs(run, duration, now))}
  </span>
  <span class="buttons">
    <button
      type="button"
      class="key round small"
      aria-label={run?.status === "running" ? "Mettre en pause" : "Démarrer"}
      onclick={toggle}
    >
      {#if run?.status === "running"}<Pause size={14} />{:else}<Play size={14} />{/if}
    </button>
    <button
      type="button"
      class="key small icon"
      aria-label="Recommencer la phase"
      disabled={!run}
      onclick={() => act(() => resetTimer(key))}
    >
      <RotateCcw size={14} />
    </button>
    <button
      type="button"
      class="key small icon"
      aria-label="Passer à la phase suivante"
      onclick={advance}
    >
      <SkipForward size={14} />
    </button>
    <button
      type="button"
      class="key small icon"
      aria-label="Régler les durées"
      onclick={openSettings}
    >
      <Settings2 size={14} />
    </button>
  </span>
</div>

<!-- Les durées se règlent dans une fenêtre : une tuile basse n'aurait pas la place. -->
{#if editing}
  <Dialog title="Durées du Pomodoro" onclose={() => (editing = false)} width="20rem">
    <form onsubmit={saveSettings}>
      <label>
        <span>Travail (min)</span><input
          type="number"
          min="1"
          max="180"
          bind:value={draft.workMins}
        />
      </label>
      <label>
        <span>Pause (min)</span><input
          type="number"
          min="1"
          max="180"
          bind:value={draft.shortBreakMins}
        />
      </label>
      <label>
        <span>Longue pause (min)</span><input
          type="number"
          min="1"
          max="180"
          bind:value={draft.longBreakMins}
        />
      </label>
      <label>
        <span>Séances avant la longue pause</span><input
          type="number"
          min="1"
          max="12"
          bind:value={draft.sessionsBeforeLongBreak}
        />
      </label>
      <span class="actions">
        <button type="button" class="key" onclick={() => (editing = false)}>Annuler</button>
        <button type="submit" class="key primary">Enregistrer</button>
      </span>
    </form>
  </Dialog>
{/if}

{#if error}
  <p class="error" role="alert">{error}</p>
{/if}

<style>
  .pomodoro {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    --phase-color: var(--color-danger);
  }

  .pomodoro[data-phase="shortBreak"],
  .pomodoro[data-phase="longBreak"] {
    --phase-color: var(--color-success);
  }

  .phase {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
    color: var(--phase-color);
    font-size: 0.75rem;
    font-weight: 600;
  }

  .dots {
    display: inline-flex;
    gap: 0.2rem;
  }

  .dot {
    width: 0.4rem;
    height: 0.4rem;
    border: 1px solid var(--color-text-muted);
    border-radius: 50%;
  }

  .dot[data-done] {
    border-color: var(--color-danger);
    background: var(--color-danger);
  }

  .time {
    color: var(--color-text);
    font-size: 2rem;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.35rem;
  }

  /* Tuile étroite ou très basse : les quatre boutons rétrécissent pour tenir
     sur une ligne. */
  @container tile (max-width: 150px) or (max-height: 100px) {
    .buttons {
      gap: 0.25rem;
    }

    .buttons > .key.small {
      width: 1.5rem;
      min-width: 1.5rem;
      height: 1.5rem;
      min-height: 1.5rem;
    }
  }

  /* Tuile d'une seule ligne : le temps rétrécit pour laisser la place aux boutons ;
     si c'est encore trop bas, la phase ne se lit plus qu'à la couleur du temps. */
  @container tile (max-height: 130px) {
    .pomodoro {
      gap: 0.2rem;
    }

    .time {
      font-size: 1.6rem;
      line-height: 1.1;
    }
  }

  /* Large et basse : les boutons passent à droite du temps. */
  @container tile (max-height: 130px) and (min-width: 151px) {
    .pomodoro {
      display: grid;
      grid-template-columns: auto auto;
      justify-content: space-between;
      align-items: center;
    }

    .phase {
      grid-column: 1 / -1;
    }
  }

  @container tile (max-height: 100px) {
    .phase {
      display: none;
    }

    .time {
      color: var(--phase-color);
      font-size: 1.4rem;
    }
  }

  form {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.4rem;
  }

  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  input {
    width: 3.5rem;
    padding: 0.1rem 0.3rem;
    border: 1px solid var(--color-border);
    border-radius: 0.375rem;
    background: var(--color-bg);
    color: var(--color-text);
    font: inherit;
  }

  .error {
    margin: 0.3rem 0 0;
    color: var(--color-danger-text);
    font-size: 0.75rem;
  }
</style>

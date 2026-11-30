import { fireEvent, render, screen } from "@testing-library/svelte";
import { describe, expect, it, vi } from "vitest";
import RefreshMinutesField from "./RefreshMinutesField.svelte";

describe("RefreshMinutesField", () => {
  it("affiche le délai dans ses limites et transmet le nouveau", async () => {
    const onchange = vi.fn();
    render(RefreshMinutesField, { minutes: 5, onchange });
    const input = screen.getByLabelText(/Actualiser toutes les/) as HTMLInputElement;
    expect(input.value).toBe("5");
    expect(input.min).toBe("1");
    expect(input.max).toBe("60");

    await fireEvent.change(input, { target: { value: "12" } });

    expect(onchange).toHaveBeenCalledWith(12);
  });
});

import { describe, expect, it, vi } from "vitest";
import { pincementSafari } from "@/lib/dash/pincementSafari";

const evt = (extra = {}) => ({ preventDefault: () => {}, clientX: 10, clientY: 20, ...extra });

describe("pincement de Safari sur la carte", () => {
  const setup = () => {
    const view = { current: { center: { x: 0, y: 0 }, scale: 1 } };
    const pointers = { current: new Map() };
    const zoomAt = vi.fn();
    const safari = pincementSafari({ view, pointers, local: (e) => [e.clientX, e.clientY], zoomAt });
    return { view, pointers, zoomAt, safari };
  };

  it("zoome autour du point de départ du geste (pavé tactile d'un Mac)", () => {
    const { view, zoomAt, safari } = setup();
    safari.start(evt());
    safari.change(evt({ scale: 1.5 }));
    expect(zoomAt).toHaveBeenCalledWith(1.5, 10, 20, view.current);
  });

  it("ne plante pas quand deux doigts sont posés (iPhone) : les pointeurs mènent le zoom", () => {
    const { pointers, zoomAt, safari } = setup();
    safari.start(evt());
    pointers.current.set(1, { x: 0, y: 0 });
    pointers.current.set(2, { x: 50, y: 50 });
    expect(() => safari.change(evt({ scale: 2 }))).not.toThrow();
    expect(zoomAt).not.toHaveBeenCalled();
  });

  it("ignore un gesturechange sans gesturestart, ou après gestureend", () => {
    const { zoomAt, safari } = setup();
    expect(() => safari.change(evt({ scale: 2 }))).not.toThrow();
    safari.start(evt());
    safari.end(evt());
    safari.change(evt({ scale: 2 }));
    expect(zoomAt).not.toHaveBeenCalled();
  });
});

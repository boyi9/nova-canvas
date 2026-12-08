import "@testing-library/jest-dom";

// jsdom does not implement ResizeObserver; Radix Slider etc. rely on it at render time.
if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
    } as unknown as typeof ResizeObserver;
}

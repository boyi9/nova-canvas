import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import i18n from "@/i18n";
import { useErrorStore } from "@/lib/errors/error-store";

import { ErrorBoundary } from "./ErrorBoundary";

function ThrowingChild(): ReactNode {
    throw new Error("render exploded");
}

describe("ErrorBoundary", () => {
    beforeEach(() => {
        useErrorStore.setState({ notices: [] });
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("renders the localized fallback and reports the caught error", () => {
        render(
            <ErrorBoundary showDetails={false}>
                <ThrowingChild />
            </ErrorBoundary>,
        );

        expect(screen.getByText(i18n.t("errorBoundary.title"))).toBeInTheDocument();
        expect(screen.getByText(i18n.t("errorBoundary.reportHint"))).toBeInTheDocument();
        expect(useErrorStore.getState().notices).toHaveLength(1);
        expect(useErrorStore.getState().notices[0]).toMatchObject({
            source: "boundary",
            message: "render exploded",
            retryable: false,
        });
    });

    it("recovers when retry is clicked after the cause is gone", () => {
        const control = { shouldThrow: true };
        function Flaky(): ReactNode {
            if (control.shouldThrow) throw new Error("flaky render");
            return <div>recovered content</div>;
        }

        render(
            <ErrorBoundary showDetails={false}>
                <Flaky />
            </ErrorBoundary>,
        );
        expect(screen.getByText(i18n.t("errorBoundary.title"))).toBeInTheDocument();

        control.shouldThrow = false;
        fireEvent.click(screen.getByRole("button", { name: i18n.t("errorBoundary.retry") }));
        expect(screen.getByText("recovered content")).toBeInTheDocument();
    });
});

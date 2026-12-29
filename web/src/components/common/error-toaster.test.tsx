import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import i18n from "@/i18n";
import { useErrorStore } from "@/lib/errors/error-store";

import { GlobalErrorToaster } from "./error-toaster";

describe("GlobalErrorToaster", () => {
    beforeEach(() => {
        useErrorStore.setState({ notices: [] });
    });

    it("renders nothing when there are no notices", () => {
        const { container } = render(<GlobalErrorToaster />);
        expect(container).toBeEmptyDOMElement();
    });

    it("shows the error title, message, detail, rollback hint and can be dismissed", () => {
        useErrorStore.getState().push({
            source: "operation",
            message: "上传失败",
            detail: "500 Internal Server Error",
            hint: i18n.t("errors.rollback"),
            retryable: true,
        });
        render(<GlobalErrorToaster />);

        const toast = screen.getByTestId("error-toast");
        expect(toast).toHaveAttribute("role", "alert");
        expect(toast).toHaveAttribute("data-error-source", "operation");
        expect(screen.getByText(i18n.t("errors.titles.operation"))).toBeInTheDocument();
        expect(screen.getByTestId("error-toast-message")).toHaveTextContent("上传失败");
        expect(screen.getByTestId("error-toast-detail")).toHaveTextContent("500 Internal Server Error");
        expect(screen.getByTestId("error-toast-hint")).toHaveTextContent(i18n.t("errors.rollback"));

        fireEvent.click(screen.getByRole("button", { name: i18n.t("errors.dismiss") }));
        expect(screen.queryByTestId("error-toast")).not.toBeInTheDocument();
        expect(useErrorStore.getState().notices).toHaveLength(0);
    });
});

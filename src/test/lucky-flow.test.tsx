import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LuckyFlow } from "@/components/lucky-flow";
import { matchStudentMethodFn } from "@/lib/match-rule.functions";

vi.mock("@/lib/match-rule.functions", () => ({
  matchStudentMethodFn: vi.fn(),
}));

const mockedMatch = vi.mocked(matchStudentMethodFn);

function openTopic(name: RegExp) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function describeMethod(answer: string, reason: string) {
  fireEvent.change(screen.getByLabelText("Your answer"), { target: { value: answer } });
  fireEvent.change(screen.getByLabelText("How did you get it?"), { target: { value: reason } });
  fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
}

describe("LuckyFlow", () => {
  beforeEach(() => {
    mockedMatch.mockReset();
  });

  it("shows how it works, its limits, and a prepared example on Home", () => {
    render(<LuckyFlow />);

    expect(screen.getByText("How it works and limits")).toBeInTheDocument();
    expect(screen.getByText(/matches words to a fixed list/i)).toBeInTheDocument();
    expect(screen.getByText(/code checks the math/i)).toBeInTheDocument();
    expect(screen.getByText(/may mismatch/i)).toBeInTheDocument();
    expect(screen.getByText(/no evidence yet of long-term learning/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Watch a 60-second example/ })).toBeInTheDocument();
  });

  it("runs the prepared 16/64 example without calling the AI", async () => {
    render(<LuckyFlow />);

    fireEvent.click(screen.getByRole("button", { name: /Watch a 60-second example/ }));

    expect(screen.getByText(/Prepared example/)).toBeInTheDocument();
    expect(screen.getByLabelText("Your answer")).toHaveValue("1/4");
    const reason = screen.getByLabelText("How did you get it?") as HTMLTextAreaElement;
    expect(reason.value).toContain("16/64");

    fireEvent.click(screen.getByRole("button", { name: /Continue/ }));

    expect(await screen.findByText("Is this your method?")).toBeInTheDocument();
    expect(screen.getByText("Cancel a matching digit")).toBeInTheDocument();
    expect(mockedMatch).not.toHaveBeenCalled();
  });

  it("walks a flawed rule from home to transfer", async () => {
    mockedMatch.mockResolvedValue({
      kind: "matched",
      ruleId: "F_CANCEL",
      evidenceQuote: "cancel the matching 6",
    });
    render(<LuckyFlow />);

    openTopic(/Fractions/);
    describeMethod("1/4", "I cancel the matching 6 from the top and bottom.");

    expect(await screen.findByText("Is this your method?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Yes/ }));

    // Counterexample for F_CANCEL is 12/24.
    expect(screen.getByText(/12\/24/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Reveal the correct answer/ }));
    expect(screen.getByText("Correct answer")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /See the full break map/ }));
    expect(screen.getByText(/Every problem, marked by real calculation/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Rewrite my method/ }));
    fireEvent.change(screen.getByLabelText("My corrected method"), {
      target: { value: "Only cancel common factors." },
    });
    fireEvent.click(screen.getByRole("button", { name: /See the new map/ }));
    fireEvent.click(screen.getByRole("button", { name: /Go to Transfer/ }));

    // Transfer for fractions is 12/18.
    expect(screen.getByText(/12\/18/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Your answer"), { target: { value: "2/3" } });
    fireEvent.click(screen.getByRole("button", { name: /Check my answer/ }));
    expect(screen.getByText(/not proof of mastery/)).toBeInTheDocument();
  });

  it("skips the counterexample for a sound rule", async () => {
    mockedMatch.mockResolvedValue({
      kind: "matched",
      ruleId: "F_SOUND",
      evidenceQuote: "greatest common divisor",
    });
    render(<LuckyFlow />);

    openTopic(/Fractions/);
    describeMethod("1/4", "I divide both by the greatest common divisor.");

    await screen.findByText("Is this your method?");
    fireEvent.click(screen.getByRole("button", { name: /Yes/ }));
    expect(screen.getByText(/held on all these tests/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Continue to Transfer/ }));
    expect(screen.getByText(/12\/18/)).toBeInTheDocument();
  });

  it("never claims a method is proven", async () => {
    mockedMatch.mockResolvedValue({
      kind: "matched",
      ruleId: "D_LONGER",
      evidenceQuote: "compare the digits",
    });
    const { container } = render(<LuckyFlow />);
    openTopic(/Decimals/);
    describeMethod("0.625", "I compare the digits as whole numbers.");

    await screen.findByText("Is this your method?");
    fireEvent.click(screen.getByRole("button", { name: /Yes/ }));

    expect(container.textContent?.toLowerCase()).not.toContain("proven");
  });

  it("asks a follow-up when the backend cannot match the method", async () => {
    mockedMatch.mockResolvedValue({
      kind: "unclear",
      followUp: "We could not tell which method you used.",
    });
    render(<LuckyFlow />);

    openTopic(/Fractions/);
    describeMethod("1/4", "I just did it.");

    expect(await screen.findByText(/could not match that to a method/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Explain again/ }));
    expect(screen.getByLabelText("How did you get it?")).toBeInTheDocument();
  });

  it("offers a retry and plain-English choices when the AI errors", async () => {
    mockedMatch.mockRejectedValue(new Error("gateway down"));
    render(<LuckyFlow />);

    openTopic(/Fractions/);
    describeMethod("1/4", "I cancel the matching 6.");

    expect(await screen.findByText(/method reader is unavailable/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Retry/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Cancel a matching digit/ }));
    expect(await screen.findByText("Is this your method?")).toBeInTheDocument();
  });
});

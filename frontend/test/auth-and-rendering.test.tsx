import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { SectionRenderer } from "../src/components/SectionRenderer";
import { LanguageProvider } from "../src/i18n/LanguageProvider";
import { LoginPage } from "../src/pages/LoginPage";
import { RegisterPage } from "../src/pages/RegisterPage";
import { DEFAULT_SECTIONS, SECTION_TYPES } from "../src/sections/sectionTypes";
import { decodeSection } from "../src/services/sectionDto";
import { mockHttp, sectionDto } from "./fixtures";

function renderForm(path: "/login" | "/register") {
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/dashboard" element={<h1>Signed in</h1>} />
        </Routes>
      </MemoryRouter>
    </LanguageProvider>,
  );
}

describe("authentication forms", () => {
  it("focuses the invalid email and relates its error to the field before sending registration", async () => {
    const user = userEvent.setup();
    const mock = mockHttp(() => new Response(null, { status: 500 }));
    renderForm("/register");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    const email = screen.getByRole("textbox", { name: "Email address" });
    const error = screen.getByText("Enter a valid email address.");
    expect(email.getAttribute("aria-describedby")).toBe(error.id);
    expect(email.getAttribute("aria-invalid")).toBe("true");
    await waitFor(() => expect(document.activeElement).toBe(email));
    expect(mock).not.toHaveBeenCalled();
  });

  it("refuses a mismatched confirmation without calling the API", async () => {
    const user = userEvent.setup();
    const mock = mockHttp(() => new Response(null, { status: 500 }));
    renderForm("/register");
    await user.type(screen.getByLabelText("Email address"), "registration@example.test");
    await user.type(screen.getByLabelText("Password", { exact: true }), "Local9!password");
    await user.type(screen.getByLabelText("Confirm password"), "Different9!");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByText("Passwords must match.")).toBeTruthy();
    expect(mock).not.toHaveBeenCalled();
  });

  it("shows the login error for 401 and allows a successful retry", async () => {
    const user = userEvent.setup();
    let calls = 0;
    mockHttp(() => ++calls === 1 ? Response.json({ errors: ["Invalid credentials"] }, { status: 401 }) : Response.json({ token: "local-session" }));
    renderForm("/login");
    await user.type(screen.getByLabelText("Email address"), "signin@example.test");
    const password = screen.getByLabelText("Password", { exact: true });
    await user.type(password, "Incorrect9!");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Check your email address and password");
    expect(localStorage.getItem("landify_token")).toBeNull();
    await user.clear(password);
    await user.type(password, "Local9!password");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByRole("heading", { name: "Signed in" })).toBeTruthy();
    expect(sessionStorage.getItem("landify_token")).toBe("local-session");
    expect(localStorage.getItem("landify_token")).toBeNull();
  });
});

describe("public section semantics", () => {
  it.each(SECTION_TYPES)("renders %s with a second-level heading, without placeholder links", (type) => {
    const content = DEFAULT_SECTIONS[type].content;
    const section = decodeSection({ ...sectionDto(), type, contentJson: JSON.stringify(content) });
    render(<LanguageProvider><SectionRenderer section={section} /></LanguageProvider>);
    expect(screen.getByRole("heading", { level: 2, name: content.heading })).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
    if (type === "features") expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("exposes a valid CTA link on the public page while its preview remains noninteractive", () => {
    const section = decodeSection({
      ...sectionDto(), type: "cta", contentJson: '{"heading":"Get help","ctaLabel":"Contact support","ctaUrl":"/contact"}',
    });
    const { rerender } = render(<LanguageProvider><SectionRenderer section={section} /></LanguageProvider>);
    expect(screen.getByRole("link", { name: "Contact support" }).getAttribute("href")).toBe("/contact");
    rerender(<LanguageProvider><SectionRenderer section={section} preview /></LanguageProvider>);
    expect(screen.getByText("Contact support")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("renders markup as text and omits disallowed legacy links", () => {
    const heading = "<strong>Plain text</strong>";
    const section = decodeSection({
      ...sectionDto(), type: "cta", contentJson: JSON.stringify({ heading, ctaLabel: "Unsafe link", ctaUrl: "javascript:void(0)" }),
    });
    const { container } = render(<LanguageProvider><SectionRenderer section={section} /></LanguageProvider>);
    expect(screen.getByRole("heading", { name: heading })).toBeTruthy();
    expect(container.querySelector("strong")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

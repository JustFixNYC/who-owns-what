import React from "react";
import ReactDOM from "react-dom";
import { act as reactAct, Simulate } from "react-dom/test-utils";
import { MemoryRouter } from "react-router-dom";
import { UserContextProvider } from "components/UserContext";
import { I18n } from "i18n";
import LoginPage from "./LoginPage";

// The pinned React DOM typings predate support for async act callbacks.
const act = reactAct as typeof reactAct & ((callback: () => Promise<void>) => PromiseLike<void>);

describe("New account signup", () => {
  const container = document.createElement("div");
  const originalGtag = window.gtag;
  const originalElementFromPoint = document.elementFromPoint;

  beforeEach(() => {
    document.body.appendChild(container);
    window.gtag = jest.fn();
    // jsdom lacks the hit test input-otp uses to detect password manager badges.
    document.elementFromPoint = () => container.querySelector(".otp-input");
    fetchMock.resetMocks();
    fetchMock.mockResponseOnce("{}"); // No existing session
    fetchMock.mockResponseOnce(JSON.stringify({ created: true }));
    fetchMock.mockResponseOnce(JSON.stringify({ otp: { status: "sent" } }));
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    window.gtag = originalGtag;
    document.elementFromPoint = originalElementFromPoint;
  });

  const submit = async () => {
    expect(container.querySelector('input[type="password"]')).toBeNull();
    await act(async () => {
      Simulate.submit(container.querySelector("form")!);
    });
  };

  it.each([
    ["en", "No password required."],
    ["es", "No necesitas contraseña."],
  ])("explains and follows passwordless signup in %s", async (locale, message) => {
    await act(async () => {
      ReactDOM.render(
        <MemoryRouter initialEntries={[`/${locale}/account/login?email=tenant@example.com`]}>
          <I18n>
            <UserContextProvider>
              <LoginPage />
            </UserContextProvider>
          </I18n>
        </MemoryRouter>,
        container
      );
    });

    expect(container.textContent).toContain(message);
    await submit();
    expect(container.querySelector('input[type="tel"]')).not.toBeNull();
    await submit(); // Skip the optional phone number.
    act(() => {
      Simulate.change(container.querySelector('input[name="user-type"]')!);
    });
    await submit();

    expect(container.querySelector('input[autocomplete="one-time-code"]')).not.toBeNull();
    expect(container.querySelector('input[type="password"]')).toBeNull();
    expect(container.querySelector('button[type="submit"]:disabled')).not.toBeNull();
  });
});

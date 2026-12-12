import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(
  new URL("../../public/index.html", import.meta.url),
  "utf8",
);
const script = readFileSync(
  new URL("../../public/app.js", import.meta.url),
  "utf8",
);

describe("req-405-portal-page: the static page and its script", () => {
  it("holds the sign-in, register, and list regions", () => {
    for (const id of [
      "token-form",
      "token",
      "register-form",
      "url",
      "auth-type",
      "event-types",
      "endpoints",
      "message",
    ]) {
      expect(page).toContain(`id="${id}"`);
    }
  });

  it("loads one external script and holds no inline script or style", () => {
    expect(page).toContain('<script src="/app.js" defer></script>');
    expect(page).not.toMatch(/<script>(?!<\/script>)/);
    expect(page).not.toMatch(/\son[a-z]+=/i);
    expect(page).not.toContain("style=");
  });

  it("never writes HTML or stores the token", () => {
    expect(script).not.toMatch(
      /innerHTML|outerHTML|insertAdjacentHTML|document\.write/,
    );
    expect(script).not.toMatch(/localStorage|sessionStorage|document\.cookie/);
    expect(script).toContain("textContent");
  });

  it("shows only the fields the chosen auth type needs", () => {
    for (const type of ["none", "bearer", "apiKey", "basic"]) {
      expect(page).toContain(`value="${type}"`);
    }
    expect(script).toContain("data-auth");
  });
});

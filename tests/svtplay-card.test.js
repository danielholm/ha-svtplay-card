import test from "node:test";
import assert from "node:assert/strict";

// The card module defines a custom element. Provide the minimal browser global
// needed to import it in Node while keeping the utility tests DOM-independent.
globalThis.HTMLElement ??= class HTMLElement {};

const {
  MODES,
  slugify,
  prettify,
  parseInput,
  hueFor,
  escapeCssUrl,
  escapeHtml,
} = await import("../svtplay-card.js");

test("slugify normalizes Swedish text and punctuation", () => {
  assert.equal(slugify("Trädgårdstider"), "tradgardstider");
  assert.equal(slugify("Go'kväll"), "go-kvall");
  assert.equal(slugify("  Aktuellt!  "), "aktuellt");
  assert.equal(slugify("Én á deux"), "en-a-deux");
  assert.equal(slugify("___"), "");
});

test("prettify replaces hyphen separators", () => {
  assert.equal(prettify("tradgardstider"), "Tradgardstider");
  assert.equal(prettify("go-kvall"), "Go kvall");
});

test("parseInput handles names and svtplay.se paths", () => {
  assert.deepEqual(parseInput("Aktuellt"), { slug: "aktuellt", title: "Aktuellt" });
  assert.deepEqual(parseInput("https://www.svtplay.se/agenda"), { slug: "agenda" });
  assert.deepEqual(parseInput("svtplay.se/kanaler/svt1"), { slug: "svt1", mode: "channel" });
});

test("parseInput preserves case-sensitive video IDs", () => {
  assert.deepEqual(parseInput("https://www.svtplay.se/video/AbC123/rapport/ett-program"), {
    slug: "AbC123",
    mode: "video",
    title: "Rapport",
  });
});

test("parseInput rejects empty values and unsupported hosts", () => {
  assert.equal(parseInput("").slug, null);
  assert.match(parseInput("https://example.com/video/123").error, /Unsupported link host/);
  assert.match(parseInput("https://svtplay.se.evil.example/video/123").error, /Unsupported link host/);
  assert.match(parseInput("https://www.svtplay.se/video/").error, /No video ID/);
  assert.match(parseInput("https://www.svtplay.se/").error, /No programme/);
});

test("escapeHtml prevents markup injection", () => {
  assert.equal(escapeHtml(`<img src=x onerror="alert(1)">`),
    "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
});

test("escapeCssUrl allows only safe local or HTTP(S) image locations", () => {
  assert.equal(escapeCssUrl("/local/image.jpg"), "/local/image.jpg");
  assert.equal(escapeCssUrl("https://www.svtstatic.se/image.jpg"), "https://www.svtstatic.se/image.jpg");
  assert.equal(escapeCssUrl("//cdn.example.com/image.jpg"), "https://cdn.example.com/image.jpg");
  assert.equal(escapeCssUrl("javascript:alert(1)"), null);
  assert.equal(escapeCssUrl("data:text/html,<script>alert(1)</script>"), null);
});

test("hueFor produces a deterministic hue", () => {
  assert.equal(hueFor("Rapport"), hueFor("Rapport"));
  assert.equal(typeof hueFor("Aktuellt"), "number");
  assert.ok(hueFor("Aktuellt") >= 0 && hueFor("Aktuellt") < 360);
});

test("MODE mapping contains exactly the supported service methods", () => {
  assert.deepEqual(MODES, {
    latest: "play_latest",
    suggested: "play_suggested",
    channel: "play_channel",
    video: "play_videoid",
  });
});

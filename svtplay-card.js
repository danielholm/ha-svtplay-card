/*
 * svtplay-card — small Lovelace frontend for the svt_play integration
 * (lindell/home-assistant-svt-play).
 *
 * It turns a programme name ("Aktuellt", "Trädgårdstider") or an SVT Play
 * link into a slug and calls svt_play.play_latest / play_suggested /
 * play_channel / play_videoid.
 *
 * No backend and no external data requests — only image URLs explicitly
 * configured by the user.
 */

const CARD_VERSION = "0.1.0";

const MODES = {
  latest: "play_latest",
  suggested: "play_suggested",
  channel: "play_channel",
  video: "play_videoid",
};

/** "Trädgårdstider" -> "tradgardstider", "Go'kväll" -> "go-kvall" */
function slugify(text) {
  return String(text)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** "tradgardstider" -> "Tradgardstider", "go-kvall" -> "Go kvall" */
function prettify(slug) {
  const s = slug.replace(/-/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Interprets a name or an svtplay.se URL.
 *   https://www.svtplay.se/aktuellt                 -> { slug: "aktuellt" }
 *   https://www.svtplay.se/video/abc123/rapport/... -> { slug: "abc123", mode: "video" }
 *   https://www.svtplay.se/kanaler/svt1             -> { slug: "svt1", mode: "channel" }
 *   "Aktuellt"                                      -> { slug: "aktuellt", title: "Aktuellt" }
 */
function parseInput(input) {
  const raw = String(input).trim();
  if (!raw) return { slug: null, error: "Program name or URL is empty" };

  if (/^https?:\/\//i.test(raw) || /svtplay\.se/i.test(raw)) {
    let url;
    try {
      url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch (e) {
      return { slug: null, error: `Invalid link: ${raw}` };
    }

    const hostname = url.hostname.toLowerCase();
    if (
      !["http:", "https:"].includes(url.protocol) ||
      (hostname !== "svtplay.se" && !hostname.endsWith(".svtplay.se"))
    ) {
      return { slug: null, error: `Unsupported link host: ${hostname || "unknown"}` };
    }

    const seg = url.pathname.split("/").filter(Boolean);
    if (seg[0] === "kanaler" && seg[1]) {
      return { slug: slugify(seg[1]), mode: "channel" };
    }
    if (seg[0] === "video") {
      // Video IDs are case-sensitive and must not be slugified.
      if (seg[1]) {
        return {
          slug: seg[1],
          mode: "video",
          title: seg[2] ? prettify(seg[2]) : "Video",
        };
      }
      return { slug: null, error: `No video ID found in link: ${raw}` };
    }
    if (seg[0]) return { slug: slugify(seg[0]) };
    return { slug: null, error: `No programme found in link: ${raw}` };
  }

  const slug = slugify(raw);
  if (!slug) return { slug: null, error: `Invalid programme name: ${raw}` };
  return { slug, title: raw };
}

/** Stable fallback colour per programme */
function hueFor(text) {
  let h = 0;
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

class SvtPlayCard extends HTMLElement {
  setConfig(config) {
    if (!config || !Array.isArray(config.programs) || config.programs.length === 0) {
      throw new Error("Add at least one programme under 'programs:'");
    }

    if (!config.entity && !config.programs.every((p) => typeof p === "object" && p.entity)) {
      throw new Error("Add 'entity:' (a media_player) to the card or to every programme");
    }

    const defaultMode = config.mode || "latest";
    if (!MODES[defaultMode]) throw new Error(`Unknown mode: ${defaultMode}`);

    this._config = {
      columns: 2,
      show_names: true,
      aspect_ratio: "16/9",
      ...config,
      mode: defaultMode,
    };

    this._items = config.programs.map((p) => {
      if (p === null || typeof p === "undefined") {
        return { error: "Programme entry is empty" };
      }

      const obj = typeof p === "string" ? { program: p } : { ...p };
      const input = obj.program ?? obj.url;
      if (!input) return { error: "Programme is missing 'program:' or 'url:'" };

      const parsed = parseInput(input);
      const mode = obj.mode || parsed.mode || this._config.mode;
      return {
        slug: parsed.slug,
        error: parsed.error || (MODES[mode] ? null : `Unknown mode: ${mode}`),
        title: obj.name || parsed.title || (parsed.slug ? prettify(parsed.slug) : "?"),
        image: typeof obj.image === "string" && obj.image.trim() ? obj.image.trim() : null,
        mode,
        entity: obj.entity || this._config.entity,
        category: obj.category,
        exclude_category: obj.exclude_category,
      };
    });

    this._render();
  }

  set hass(hass) {
    this._hass = hass;
  }

  _render() {
    const c = this._config;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });

    const columns = Math.min(6, Math.max(1, Math.floor(Number(c.columns) || 2)));
    const ratio = String(c.aspect_ratio ?? "16/9");
    const aspectRatio = /^\d+(?:\.\d+)?\s*\/\s*\d+(?:\.\d+)?$/.test(ratio) ? ratio : "16/9";

    const tiles = this._items
      .map((it, i) => {
        const image = escapeCssUrl(it.image);
        const hasName = c.show_names === true || c.show_names === "auto" || !image;
        const bg = image
          ? `background-image:url("${image}")`
          : `background:linear-gradient(135deg,hsl(${hueFor(it.title)} 45% 32%),hsl(${(hueFor(it.title) + 40) % 360} 50% 20%))`;

        return `
          <button class="tile ${it.error ? "invalid" : ""}" data-i="${i}"
                  title="${escapeHtml(it.error ? it.error : it.title)}"
                  ${it.error ? "disabled" : ""}>
            <div class="img" style='${bg}'></div>
            ${hasName ? `<span class="label">${escapeHtml(it.title)}</span>` : ""}
            <span class="state"></span>
          </button>`;
      })
      .join("");

    this.shadowRoot.innerHTML = `
      <style>
        ha-card { overflow: hidden; }
        .grid {
          display: grid;
          grid-template-columns: repeat(${columns}, 1fr);
          gap: var(--svtplay-gap, 4px);
          padding: ${c.title ? "0 8px 8px" : "8px"};
        }
        .tile {
          position: relative; padding: 0; border: 0; cursor: pointer;
          border-radius: var(--ha-card-border-radius, 12px); overflow: hidden;
          aspect-ratio: ${aspectRatio}; background: #111;
          transition: transform .12s ease, filter .12s ease;
          font: inherit;
        }
        .tile:hover { filter: brightness(1.08); }
        .tile:active { transform: scale(.97); }
        .tile.invalid { cursor: not-allowed; outline: 2px dashed var(--error-color, #db4437); }
        .img { position: absolute; inset: 0; background-size: cover; background-position: center; }
        .label {
          position: absolute; left: 0; right: 0; bottom: 0;
          padding: 18px 8px 6px; color: #fff; text-align: left;
          font-size: .9em; font-weight: 600;
          background: linear-gradient(transparent, rgba(0,0,0,.75));
        }
        .state {
          position: absolute; inset: 0; display: none;
          align-items: center; justify-content: center;
          background: rgba(0,0,0,.45); color: #fff; font-size: 1.6em;
        }
        .tile.busy .state, .tile.ok .state, .tile.err .state { display: flex; }
        .tile.busy .state::after { content: "⏳"; }
        .tile.ok   .state::after { content: "▶"; }
        .tile.err  .state::after { content: "✕"; color: var(--error-color, #db4437); }
      </style>
      <ha-card ${c.title ? `header="${escapeHtml(c.title)}"` : ""}>
        <div class="grid">${tiles}</div>
      </ha-card>`;

    this.shadowRoot.querySelectorAll(".tile").forEach((el) =>
      el.addEventListener("click", () => this._play(el, this._items[Number(el.dataset.i)]))
    );
  }

  async _play(el, it) {
    if (!this._hass || !it || it.error || el.classList.contains("busy")) return;

    const data = { entity_id: it.entity };
    if (it.mode === "channel") data.channel = it.slug;
    else if (it.mode === "video") data.videoid = it.slug;
    else data.program_name = it.slug;

    if (it.mode === "latest") {
      if (it.category) data.category = it.category;
      if (it.exclude_category) data.exclude_category = it.exclude_category;
    }

    el.classList.remove("ok", "err");
    el.classList.add("busy");

    try {
      await this._hass.callService("svt_play", MODES[it.mode], data);
      el.classList.replace("busy", "ok");
    } catch (e) {
      console.error("svtplay-card:", e);
      el.classList.replace("busy", "err");
      this._toast(`Could not start ${it.title}`);
    }

    setTimeout(() => el.classList.remove("ok", "err"), 1500);
  }

  _toast(message) {
    this.dispatchEvent(
      new CustomEvent("hass-notification", {
        detail: { message },
        bubbles: true,
        composed: true,
      })
    );
  }

  getCardSize() {
    const rows = Math.ceil(this._items.length / (Number(this._config.columns) || 2));
    return 1 + rows * 2;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  static getStubConfig(hass) {
    const mediaPlayer = Object.keys(hass?.states || {}).find((entity) => entity.startsWith("media_player."));
    return {
      entity: mediaPlayer || "media_player.tv",
      programs: ["Rapport", "Aktuellt"],
    };
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[character]));
}

/** Return a CSS-string-safe URL, or null when the scheme is not allowed. */
function escapeCssUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const raw = value.trim();
  let url;

  try {
    if (raw.startsWith("//")) {
      url = new URL(`https:${raw}`);
    } else if (raw.startsWith("/")) {
      // Keep local absolute paths local; protocol-relative URLs were handled above.
      url = new URL(raw, "https://local.invalid");
      return `${url.pathname}${url.search}${url.hash}`
        .replace(/\\/g, "%5C")
        .replace(/"/g, "%22");
    } else {
      url = new URL(raw);
    }
  } catch (e) {
    return null;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  return url.href.replace(/\\/g, "%5C").replace(/"/g, "%22");
}

if (typeof customElements !== "undefined" && !customElements.get("svtplay-card")) {
  customElements.define("svtplay-card", SvtPlayCard);
}

if (typeof window !== "undefined") {
  window.customCards = window.customCards || [];
  if (!window.customCards.some((card) => card.type === "svtplay-card")) {
    window.customCards.push({
      type: "svtplay-card",
      name: "SVT Play Card",
      description: "Buttons that start SVT Play programmes through the svt_play integration",
    });
  }

  console.info(
    `%c svtplay-card %c ${CARD_VERSION} `,
    "background:#1e6b3a;color:#fff",
    "background:#333;color:#fff"
  );
}

export { MODES, slugify, prettify, parseInput, hueFor, escapeHtml, escapeCssUrl };

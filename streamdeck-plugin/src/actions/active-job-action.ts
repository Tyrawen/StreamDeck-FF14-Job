import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  action,
  DidReceiveSettingsEvent,
  KeyAction,
  KeyDownEvent,
  SingletonAction,
  WillAppearEvent,
  WillDisappearEvent,
} from "@elgato/streamdeck";
import { DalamudBridge } from "../bridge";
import { findJob, ROLE_COLORS } from "../jobs";

export type ActiveJobSettings = {
  onClickAction?: "none" | "character" | "armoury" | "dutyfinder";
  showAbbr?: boolean;
};

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const jobIconCache = new Map<string, string | null>();

function getJobIconDataUrl(abbr: string): string | null {
  const key = abbr.toUpperCase();
  if (jobIconCache.has(key)) return jobIconCache.get(key) ?? null;

  try {
    const iconPath = path.resolve(__dirname, "..", "imgs", "jobs", `${key}.png`);
    if (fs.existsSync(iconPath)) {
      const b64 = fs.readFileSync(iconPath).toString("base64");
      const url = `data:image/png;base64,${b64}`;
      jobIconCache.set(key, url);
      return url;
    }
  } catch {
    // Fallback to text
  }

  jobIconCache.set(key, null);
  return null;
}

function renderActiveJobSvg(
  connected: boolean,
  loggedIn: boolean,
  abbr: string,
  roleColor: string,
  showAbbr: boolean
): string {
  if (!connected || !loggedIn || !abbr) {
    const label = !connected ? "HORS LIGNE" : "FF14";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">
      <rect x="6" y="6" width="132" height="132" rx="22" fill="#12161E" stroke="#363D4A" stroke-width="5"/>
      <circle cx="72" cy="58" r="28" fill="#2A3240"/>
      <text x="72" y="67" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" fill="#7A8494" text-anchor="middle">?</text>
      <text x="72" y="118" font-family="Segoe UI, Arial, sans-serif" font-size="14" font-weight="700" fill="#7A8494" text-anchor="middle">${label}</text>
    </svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
  }

  const iconDataUrl = getJobIconDataUrl(abbr);
  const centerContent = iconDataUrl
    ? `<image href="${iconDataUrl}" x="24" y="${showAbbr ? 16 : 24}" width="96" height="96" preserveAspectRatio="xMidYMid meet" />`
    : `<circle cx="72" cy="58" r="34" fill="${roleColor}" fill-opacity="0.85"/>
       <text x="72" y="70" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="800" fill="#FFFFFF" text-anchor="middle">${abbr}</text>`;

  const bottomBadge = showAbbr
    ? `<rect x="34" y="108" width="76" height="20" rx="10" fill="${roleColor}" />
       <text x="72" y="122.5" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="800" fill="#FFFFFF" text-anchor="middle">${abbr}</text>`
    : "";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">
    <defs>
      <filter id="g" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="0" stdDeviation="5" flood-color="#F5C542" flood-opacity="0.75"/>
      </filter>
    </defs>
    <rect x="6" y="6" width="132" height="132" rx="22" fill="#1B2536" stroke="#F5C542" stroke-width="8" filter="url(#g)"/>
    ${centerContent}
    ${bottomBadge}
  </svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

@action({ UUID: "com.staticcompanion.ffxiv.activejob" })
export class ActiveJobAction extends SingletonAction<ActiveJobSettings> {
  private readonly instances = new Map<string, { action: KeyAction<ActiveJobSettings>; settings: ActiveJobSettings }>();

  constructor(private readonly bridge: DalamudBridge) {
    super();
    this.bridge.onStateChange(() => {
      void this.refreshAll();
    });
  }

  override async onWillAppear(ev: WillAppearEvent<ActiveJobSettings>): Promise<void> {
    if (!ev.action.isKey()) return;
    this.instances.set(ev.action.id, { action: ev.action, settings: ev.payload.settings });
    await this.renderInstance(ev.action, ev.payload.settings);
  }

  override onWillDisappear(ev: WillDisappearEvent<ActiveJobSettings>): void {
    this.instances.delete(ev.action.id);
  }

  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<ActiveJobSettings>): Promise<void> {
    if (!ev.action.isKey()) return;
    this.instances.set(ev.action.id, { action: ev.action, settings: ev.payload.settings });
    await this.renderInstance(ev.action, ev.payload.settings);
  }

  override async onKeyDown(ev: KeyDownEvent<ActiveJobSettings>): Promise<void> {
    const clickAction = ev.payload.settings.onClickAction || "character";
    if (clickAction !== "none") {
      this.bridge.openWindow(clickAction);
    }
  }

  private async refreshAll(): Promise<void> {
    for (const { action: keyAction, settings } of this.instances.values()) {
      await this.renderInstance(keyAction, settings);
    }
  }

  private async renderInstance(keyAction: KeyAction<ActiveJobSettings>, settings: ActiveJobSettings): Promise<void> {
    const state = this.bridge.state;
    const job = findJob(state.jobId);
    const abbr = (state.jobAbbreviation || job?.abbr || "").toUpperCase();
    const roleColor = job ? ROLE_COLORS[job.role] : ROLE_COLORS.Unknown;
    const showAbbr = settings.showAbbr !== false;

    await keyAction.setImage(
      renderActiveJobSvg(this.bridge.connected, state.loggedIn, abbr, roleColor, showAbbr)
    );
    await keyAction.setTitle("");
  }
}

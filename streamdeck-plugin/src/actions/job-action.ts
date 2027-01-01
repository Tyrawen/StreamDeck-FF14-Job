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

export type JobActionSettings = {
  jobId?: number | string;
  customLabel?: string;
  highlightColor?: string;
};

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const jobIconCache = new Map<string, string | null>();

function getJobIconDataUrl(abbr: string): string | null {
  const key = abbr.toUpperCase();
  if (jobIconCache.has(key)) {
    return jobIconCache.get(key) ?? null;
  }

  try {
    const iconPath = path.resolve(__dirname, "..", "imgs", "jobs", `${key}.png`);
    if (fs.existsSync(iconPath)) {
      const b64 = fs.readFileSync(iconPath).toString("base64");
      const url = `data:image/png;base64,${b64}`;
      jobIconCache.set(key, url);
      return url;
    }
  } catch {
    // Fallback to text badge if icon cannot be read
  }

  jobIconCache.set(key, null);
  return null;
}

function renderJobSvgDataUrl(
  abbr: string,
  displayLabel: string,
  roleColor: string,
  isActive: boolean,
  connected: boolean,
  highlightColor: string
): string {
  const bg = isActive ? "#1D283A" : "#12161E";
  const border = isActive ? highlightColor : connected ? roleColor : "#363D4A";
  const borderWidth = isActive ? 9 : 4;
  const textColor = isActive ? "#FFFFFF" : connected ? "#D7DEE8" : "#7A8494";
  const badgeOpacity = isActive ? "1" : "0.28";

  const glowFilter = isActive
    ? `<defs><filter id="g" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="0" stdDeviation="6" flood-color="${highlightColor}" flood-opacity="0.85"/></filter></defs>`
    : "";
  const filterAttr = isActive ? ` filter="url(#g)"` : "";

  const iconDataUrl = getJobIconDataUrl(abbr);
  const centerContent = iconDataUrl
    ? `<image href="${iconDataUrl}" x="24" y="${isActive ? 16 : displayLabel ? 18 : 24}" width="96" height="96" preserveAspectRatio="xMidYMid meet" opacity="${isActive || connected ? "1" : "0.6"}" />`
    : `<circle cx="72" cy="58" r="34" fill="${roleColor}" fill-opacity="${badgeOpacity}"/>
       <text x="72" y="70" font-family="Segoe UI, Arial, sans-serif" font-size="36" font-weight="800" fill="${textColor}" text-anchor="middle">${abbr}</text>`;

  const bottomBadge = isActive
    ? `<rect x="34" y="108" width="76" height="19" rx="9.5" fill="${highlightColor}" />
       <text x="72" y="121.5" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="800" fill="#10141C" text-anchor="middle">ACTIF</text>`
    : displayLabel
      ? `<text x="72" y="126" font-family="Segoe UI, Arial, sans-serif" font-size="15" font-weight="700" fill="${textColor}" text-anchor="middle">${displayLabel}</text>`
      : "";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">
    ${glowFilter}
    <rect x="6" y="6" width="132" height="132" rx="22" fill="${bg}" stroke="${border}" stroke-width="${borderWidth}"${filterAttr}/>
    ${centerContent}
    ${bottomBadge}
  </svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

@action({ UUID: "com.staticcompanion.ffxiv.job" })
export class JobAction extends SingletonAction<JobActionSettings> {
  private readonly instances = new Map<string, { action: KeyAction<JobActionSettings>; settings: JobActionSettings }>();

  constructor(private readonly bridge: DalamudBridge) {
    super();
    this.bridge.onStateChange(() => {
      void this.refreshAll();
    });
  }

  override async onWillAppear(ev: WillAppearEvent<JobActionSettings>): Promise<void> {
    if (!ev.action.isKey()) return;
    this.instances.set(ev.action.id, { action: ev.action, settings: ev.payload.settings });
    await this.renderInstance(ev.action, ev.payload.settings);
  }

  override onWillDisappear(ev: WillDisappearEvent<JobActionSettings>): void {
    this.instances.delete(ev.action.id);
  }

  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<JobActionSettings>): Promise<void> {
    if (!ev.action.isKey()) return;
    this.instances.set(ev.action.id, { action: ev.action, settings: ev.payload.settings });
    await this.renderInstance(ev.action, ev.payload.settings);
  }

  override async onKeyDown(ev: KeyDownEvent<JobActionSettings>): Promise<void> {
    const jobId = Number(ev.payload.settings.jobId || 19);
    const job = findJob(jobId);
    this.bridge.switchJob(jobId, job?.abbr ?? "");
  }

  private async refreshAll(): Promise<void> {
    for (const { action: keyAction, settings } of this.instances.values()) {
      await this.renderInstance(keyAction, settings);
    }
  }

  private async renderInstance(keyAction: KeyAction<JobActionSettings>, settings: JobActionSettings): Promise<void> {
    const jobId = Number(settings.jobId || 19);
    const job = findJob(jobId);
    const roleColor = job ? ROLE_COLORS[job.role] : ROLE_COLORS.Unknown;
    const isActive = this.bridge.connected && this.bridge.state.loggedIn && this.bridge.state.jobId === jobId;
    const abbr = (job?.abbr || "JOB").toUpperCase();
    const displayLabel = (settings.customLabel?.trim() || "").slice(0, 8);
    const highlightColor = settings.highlightColor || "#F5C542";

    await keyAction.setImage(renderJobSvgDataUrl(abbr, displayLabel, roleColor, isActive, this.bridge.connected, highlightColor));
    await keyAction.setTitle("");
  }
}

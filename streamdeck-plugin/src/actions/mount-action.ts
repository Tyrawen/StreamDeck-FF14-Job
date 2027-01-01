import {
  action,
  DidReceiveSettingsEvent,
  KeyAction,
  KeyDownEvent,
  SingletonAction,
  WillAppearEvent,
} from "@elgato/streamdeck";
import { DalamudBridge } from "../bridge";

export type MountActionSettings = {
  mode?: "roulette" | "favorites" | "dismount";
  mountId?: number | string;
  customLabel?: string;
  highlightColor?: string;
};

function renderMountSvgDataUrl(
  label: string,
  accent: string,
  isMounted: boolean,
  connected: boolean
): string {
  const stroke = isMounted ? accent : connected ? "#4A5568" : "#2D333F";
  const strokeWidth = isMounted ? 7 : 4;
  const bg = isMounted ? "#241E12" : "#141820";
  const iconColor = isMounted ? accent : connected ? "#E2E8F0" : "#6B7280";
  const textColor = isMounted ? "#FFFFFF" : connected ? "#E2E8F0" : "#6B7280";

  const glow = isMounted
    ? `<rect x="10" y="10" width="124" height="124" rx="20" fill="${accent}" fill-opacity="0.16"/>`
    : "";

  // Stylized wing/chocobo-crest mount glyph
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">
    <rect x="6" y="6" width="132" height="132" rx="22" fill="${bg}" stroke="${stroke}" stroke-width="${strokeWidth}"/>
    ${glow}
    <path d="M40 78c6-20 22-34 42-36 10-1 18 3 22 9-7 1-13 5-16 11 8 1 14 6 16 13-11-2-20 1-27 8 6 2 10 6 12 11-11-3-23-2-35 3-6 2-11 0-14-5-2-4-2-9 0-14z"
          fill="${iconColor}" fill-opacity="0.92"/>
    <circle cx="86" cy="52" r="3.5" fill="${bg}"/>
    <text x="72" y="120" font-family="Segoe UI, Arial, sans-serif" font-size="19" font-weight="800" fill="${textColor}" text-anchor="middle">${label}</text>
  </svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

@action({ UUID: "com.staticcompanion.ffxiv.mount" })
export class MountAction extends SingletonAction<MountActionSettings> {
  private readonly instances = new Map<
    string,
    { action: KeyAction<MountActionSettings>; settings: MountActionSettings }
  >();

  constructor(private readonly bridge: DalamudBridge) {
    super();
    this.bridge.onStateChange(() => {
      void this.refreshAll();
    });
  }

  override async onWillAppear(ev: WillAppearEvent<MountActionSettings>): Promise<void> {
    if (!ev.action.isKey()) return;
    this.instances.set(ev.action.id, { action: ev.action, settings: ev.payload.settings });
    await this.renderInstance(ev.action, ev.payload.settings);
  }

  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<MountActionSettings>): Promise<void> {
    if (!ev.action.isKey()) return;
    this.instances.set(ev.action.id, { action: ev.action, settings: ev.payload.settings });
    await this.renderInstance(ev.action, ev.payload.settings);
  }

  override async onKeyDown(ev: KeyDownEvent<MountActionSettings>): Promise<void> {
    const mode = ev.payload.settings.mode || "roulette";
    const parsedId = Number(ev.payload.settings.mountId || 0);
    const mountId = Number.isFinite(parsedId) && parsedId > 0 ? Math.floor(parsedId) : 0;
    this.bridge.useMount(mode, mountId);
  }

  private async refreshAll(): Promise<void> {
    for (const { action: keyAction, settings } of this.instances.values()) {
      await this.renderInstance(keyAction, settings);
    }
  }

  private async renderInstance(
    keyAction: KeyAction<MountActionSettings>,
    settings: MountActionSettings
  ): Promise<void> {
    const mode = settings.mode || "roulette";
    const defaultLabel = mode === "favorites" ? "FAVORIS" : mode === "dismount" ? "DESC." : "MONTURE";
    const label = (settings.customLabel?.trim() || defaultLabel).slice(0, 7).toUpperCase();
    const accent = settings.highlightColor || "#F5C542";
    const isMounted = Boolean(this.bridge.connected && this.bridge.state.loggedIn && this.bridge.state.isMounted);

    await keyAction.setImage(renderMountSvgDataUrl(label, accent, isMounted, this.bridge.connected));
    await keyAction.setTitle("");
  }
}

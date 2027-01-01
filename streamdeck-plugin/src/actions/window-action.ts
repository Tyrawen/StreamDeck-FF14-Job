import {
  action,
  DidReceiveSettingsEvent,
  KeyAction,
  KeyDownEvent,
  SingletonAction,
  WillAppearEvent,
} from "@elgato/streamdeck";
import { DalamudBridge } from "../bridge";
import { findWindow } from "../jobs";

export type WindowActionSettings = {
  windowId?: string;
  customCommand?: string;
  customLabel?: string;
};

function renderWindowSvgDataUrl(glyph: string, label: string, accent: string, connected: boolean): string {
  const stroke = connected ? accent : "#363D4A";
  const textColor = connected ? "#FFFFFF" : "#808A9A";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">
    <rect x="6" y="6" width="132" height="132" rx="22" fill="#141820" stroke="${stroke}" stroke-width="5"/>
    <rect x="34" y="24" width="76" height="58" rx="14" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="3"/>
    <text x="72" y="64" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="800" fill="${textColor}" text-anchor="middle">${glyph}</text>
    <text x="72" y="114" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="${textColor}" text-anchor="middle">${label}</text>
  </svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

@action({ UUID: "com.staticcompanion.ffxiv.window" })
export class WindowAction extends SingletonAction<WindowActionSettings> {
  private readonly instances = new Map<string, { action: KeyAction<WindowActionSettings>; settings: WindowActionSettings }>();

  constructor(private readonly bridge: DalamudBridge) {
    super();
    this.bridge.onStateChange(() => {
      void this.refreshAll();
    });
  }

  override async onWillAppear(ev: WillAppearEvent<WindowActionSettings>): Promise<void> {
    if (!ev.action.isKey()) return;
    this.instances.set(ev.action.id, { action: ev.action, settings: ev.payload.settings });
    await this.renderInstance(ev.action, ev.payload.settings);
  }

  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<WindowActionSettings>): Promise<void> {
    if (!ev.action.isKey()) return;
    this.instances.set(ev.action.id, { action: ev.action, settings: ev.payload.settings });
    await this.renderInstance(ev.action, ev.payload.settings);
  }

  override async onKeyDown(ev: KeyDownEvent<WindowActionSettings>): Promise<void> {
    const customCmd = ev.payload.settings.customCommand?.trim();
    if (customCmd) {
      this.bridge.sendCommand(customCmd);
      return;
    }

    const windowId = ev.payload.settings.windowId || "dutyfinder";
    this.bridge.openWindow(windowId);
  }

  private async refreshAll(): Promise<void> {
    for (const { action: keyAction, settings } of this.instances.values()) {
      await this.renderInstance(keyAction, settings);
    }
  }

  private async renderInstance(keyAction: KeyAction<WindowActionSettings>, settings: WindowActionSettings): Promise<void> {
    const customCmd = settings.customCommand?.trim();
    const win = findWindow(settings.windowId || "dutyfinder");

    const glyph = customCmd ? "/>" : (win?.glyph ?? "DF");
    const label = (settings.customLabel?.trim() || (customCmd ? "CMD" : win?.shortLabel) || "ROUL.").slice(0, 6).toUpperCase();
    const accent = win?.accent ?? "#E7A83E";

    await keyAction.setImage(renderWindowSvgDataUrl(glyph, label, accent, this.bridge.connected));
    await keyAction.setTitle("");
  }
}

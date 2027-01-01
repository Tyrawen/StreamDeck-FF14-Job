import streamDeck from "@elgato/streamdeck";

export interface GameState {
  type: "state";
  loggedIn: boolean;
  jobId: number;
  jobAbbreviation: string;
  jobName: string;
  role: string;
  characterName: string;
  isMounted?: boolean;
}

type StateListener = (state: GameState, connected: boolean) => void;

export class DalamudBridge {
  private ws: WebSocket | null = null;
  private url = "ws://127.0.0.1:42069/";
  private reconnectTimer: NodeJS.Timeout | null = null;
  private listeners = new Set<StateListener>();

  public connected = false;
  public state: GameState = {
    type: "state",
    loggedIn: false,
    jobId: 0,
    jobAbbreviation: "",
    jobName: "",
    role: "Unknown",
    characterName: "",
  };

  public start(port = 42069): void {
    this.url = `ws://127.0.0.1:${port}/`;
    this.connect();
  }

  public onStateChange(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.state, this.connected);
    return () => this.listeners.delete(listener);
  }

  public switchJob(jobId: number, jobAbbreviation: string): void {
    this.send({ type: "switchJob", jobId, jobAbbreviation });
  }

  public openWindow(windowId: string): void {
    this.send({ type: "openWindow", windowId });
  }

  public sendCommand(command: string): void {
    this.send({ type: "sendCommand", command });
  }

  public useMount(mode = "roulette", mountId = 0): void {
    this.send({ type: "useMount", mode, mountId });
  }

  private send(payload: Record<string, unknown>): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      streamDeck.logger.warn(`Dalamud WebSocket non connecté, action ignorée: ${JSON.stringify(payload)}`);
      return;
    }
    this.ws.send(JSON.stringify(payload));
  }

  private connect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    try {
      const socket = new WebSocket(this.url);
      this.ws = socket;

      socket.addEventListener("open", () => {
        this.connected = true;
        streamDeck.logger.info(`Connecté à Dalamud (${this.url})`);
        this.send({ type: "getState" });
        this.emit();
      });

      socket.addEventListener("message", (event) => {
        try {
          const data = JSON.parse(String(event.data));
          if (data?.type === "state") {
            this.state = data as GameState;
            this.emit();
          }
        } catch (err) {
          streamDeck.logger.warn(`JSON invalide reçu de Dalamud: ${String(err)}`);
        }
      });

      socket.addEventListener("close", () => {
        this.connected = false;
        this.ws = null;
        this.emit();
        this.scheduleReconnect();
      });

      socket.addEventListener("error", () => {
        this.connected = false;
      });
    } catch {
      this.connected = false;
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 3000);
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state, this.connected);
    }
  }
}

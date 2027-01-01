using System.Numerics;
using Dalamud.Bindings.ImGui;
using Dalamud.Interface.Windowing;
using StaticCompanion.StreamDeck;

namespace StaticCompanion.Windows;

public sealed class ConfigWindow : Window
{
    private readonly Configuration config;
    private readonly Action saveConfig;
    private readonly StreamDeckServer streamDeckServer;

    public ConfigWindow(
        Configuration config,
        Action saveConfig,
        StreamDeckServer streamDeckServer)
        : base("Static Companion (Stream Deck) — Configuration###StaticCompanionConfig")
    {
        this.config = config;
        this.saveConfig = saveConfig;
        this.streamDeckServer = streamDeckServer;

        SizeConstraints = new WindowSizeConstraints
        {
            MinimumSize = new Vector2(460, 220),
            MaximumSize = new Vector2(900, 600),
        };
    }

    public override void Draw()
    {
        var enabled = config.EnableStreamDeckServer;
        if (ImGui.Checkbox("Activer le serveur WebSocket local", ref enabled))
        {
            config.EnableStreamDeckServer = enabled;
            saveConfig();
            if (enabled) streamDeckServer.Start(config.WebSocketPort);
            else streamDeckServer.Stop();
        }

        var port = config.WebSocketPort;
        if (ImGui.InputInt("Port local", ref port))
        {
            config.WebSocketPort = Math.Clamp(port, 1024, 65535);
            saveConfig();
        }

        ImGui.Spacing();
        ImGui.Text($"Statut : {(streamDeckServer.IsRunning ? $"Actif (ws://127.0.0.1:{streamDeckServer.Port})" : "Arrêté")}");
        ImGui.Text($"Clients Stream Deck connectés : {streamDeckServer.ConnectedClients}");

        ImGui.Spacing();
        if (ImGui.Button("Redémarrer le serveur"))
            streamDeckServer.Start(config.WebSocketPort);
    }
}

using Dalamud.Configuration;

namespace StaticCompanion;

[Serializable]
public sealed class Configuration : IPluginConfiguration
{
    public int Version { get; set; } = 1;

    // --- Stream Deck local WebSocket ---
    public bool EnableStreamDeckServer { get; set; } = true;
    public int WebSocketPort { get; set; } = 42069;
}

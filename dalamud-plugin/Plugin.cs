using Dalamud.Game.Command;
using Dalamud.Interface.Windowing;
using Dalamud.Plugin;
using Dalamud.Plugin.Services;
using FFXIVClientStructs.FFXIV.Client.UI.Misc;
using StaticCompanion.Services;
using StaticCompanion.StreamDeck;
using StaticCompanion.Windows;

namespace StaticCompanion;

public sealed class Plugin : IDalamudPlugin
{
    public string Name => "Static Companion";
    private const string CommandName = "/staticcompanion";

    private readonly IDalamudPluginInterface pluginInterface;
    private readonly ICommandManager commandManager;
    private readonly IClientState clientState;
    private readonly IObjectTable objectTable;
    private readonly IFramework framework;
    private readonly IPluginLog log;

    private readonly Configuration config;
    private readonly WindowSystem windowSystem = new("StaticCompanion");
    private readonly StreamDeckServer streamDeckServer;
    private readonly ConfigWindow configWindow;

    private uint lastJobId;
    private bool lastLoggedIn;
    private bool stateInitialized;
    private volatile PlayerStatePayload latestState = new("state", false, 0, string.Empty, string.Empty, "Unknown", string.Empty);

    public Plugin(
        IDalamudPluginInterface pluginInterface,
        ICommandManager commandManager,
        IClientState clientState,
        IObjectTable objectTable,
        IFramework framework,
        IPluginLog log)
    {
        this.pluginInterface = pluginInterface;
        this.commandManager = commandManager;
        this.clientState = clientState;
        this.objectTable = objectTable;
        this.framework = framework;
        this.log = log;

        config = pluginInterface.GetPluginConfig() as Configuration ?? new Configuration();

        streamDeckServer = new StreamDeckServer(
            log,
            () => latestState,
            SwitchJobById,
            OpenWindowById,
            ExecuteGameCommand);

        configWindow = new ConfigWindow(config, SaveConfig, streamDeckServer);
        windowSystem.AddWindow(configWindow);

        commandManager.AddHandler(CommandName, new CommandInfo(OnCommand)
        {
            HelpMessage = "Ouvre la configuration de Static Companion (pont local Stream Deck).",
        });

        pluginInterface.UiBuilder.Draw += windowSystem.Draw;
        pluginInterface.UiBuilder.OpenConfigUi += () => configWindow.IsOpen = true;
        framework.Update += OnFrameworkUpdate;

        if (config.EnableStreamDeckServer)
            streamDeckServer.Start(config.WebSocketPort);
    }

    private void OnCommand(string command, string args) => configWindow.IsOpen = !configWindow.IsOpen;

    private void OnFrameworkUpdate(IFramework _)
    {
        var loggedIn = clientState.IsLoggedIn;
        var currentJobId = loggedIn ? objectTable.LocalPlayer?.ClassJob.RowId ?? 0 : 0;

        if (!stateInitialized || loggedIn != lastLoggedIn || currentJobId != lastJobId)
        {
            stateInitialized = true;
            lastLoggedIn = loggedIn;
            lastJobId = currentJobId;
            latestState = BuildPlayerState();
            streamDeckServer.BroadcastState(latestState);
        }
    }

    private PlayerStatePayload BuildPlayerState()
    {
        var loggedIn = clientState.IsLoggedIn;
        var player = loggedIn ? objectTable.LocalPlayer : null;
        var jobId = player?.ClassJob.RowId ?? 0;
        var meta = JobCatalog.Jobs.FirstOrDefault(j => j.Id == jobId);
        var role = JobCatalog.GetRoleFromClassJobId(jobId);

        return new PlayerStatePayload(
            Type: "state",
            LoggedIn: loggedIn,
            JobId: jobId,
            JobAbbreviation: meta?.Abbreviation ?? string.Empty,
            JobName: meta?.Name ?? string.Empty,
            Role: role.ToString(),
            CharacterName: player?.Name.TextValue ?? string.Empty);
    }

    private unsafe void SwitchJobById(uint jobId, string jobAbbreviation)
    {
        framework.RunOnFrameworkThread(() =>
        {
            if (!clientState.IsLoggedIn) return;

            var gearsetModule = RaptureGearsetModule.Instance();
            if (gearsetModule == null) return;

            for (var i = 0; i < 100; i++)
            {
                if (!gearsetModule->IsValidGearset(i)) continue;
                var gs = gearsetModule->GetGearset(i);
                if (gs == null) continue;

                if (gs->ClassJob == jobId)
                {
                    gearsetModule->EquipGearset(i);
                    log.Information($"[StreamDeck] Equipped gearset #{i + 1} for jobId={jobId} ({jobAbbreviation})");
                    return;
                }
            }

            log.Warning($"[StreamDeck] No gearset found for jobId={jobId} ({jobAbbreviation})");
        });
    }

    private void OpenWindowById(string windowId)
    {
        if (JobCatalog.WindowCommands.TryGetValue(windowId, out var cmd))
            ExecuteGameCommand(cmd);
        else
            log.Warning($"[StreamDeck] Unknown windowId: {windowId}");
    }

    private void ExecuteGameCommand(string command)
    {
        framework.RunOnFrameworkThread(() =>
        {
            if (!clientState.IsLoggedIn || string.IsNullOrWhiteSpace(command)) return;
            var normalized = command.Trim();
            if (!normalized.StartsWith('/'))
                normalized = "/" + normalized;

            commandManager.ProcessCommand(normalized);
            log.Information($"[StreamDeck] Executed command: {normalized}");
        });
    }

    private void SaveConfig() => pluginInterface.SavePluginConfig(config);

    public void Dispose()
    {
        framework.Update -= OnFrameworkUpdate;
        pluginInterface.UiBuilder.Draw -= windowSystem.Draw;
        commandManager.RemoveHandler(CommandName);
        windowSystem.RemoveAllWindows();
        streamDeckServer.Dispose();
    }
}

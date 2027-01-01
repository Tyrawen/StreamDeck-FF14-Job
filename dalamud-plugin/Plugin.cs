using Dalamud.Game.ClientState.Conditions;
using Dalamud.Game.Command;
using Dalamud.Interface.Windowing;
using Dalamud.Plugin;
using Dalamud.Plugin.Services;
using FFXIVClientStructs.FFXIV.Client.Game;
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
    private readonly ICondition condition;
    private readonly IFramework framework;
    private readonly IPluginLog log;

    private readonly Configuration config;
    private readonly WindowSystem windowSystem = new("StaticCompanion");
    private readonly StreamDeckServer streamDeckServer;
    private readonly ConfigWindow configWindow;

    private uint lastJobId;
    private bool lastLoggedIn;
    private bool lastMounted;
    private bool stateInitialized;
    private volatile PlayerStatePayload latestState = new("state", false, 0, string.Empty, string.Empty, "Unknown", string.Empty);

    public Plugin(
        IDalamudPluginInterface pluginInterface,
        ICommandManager commandManager,
        IClientState clientState,
        IObjectTable objectTable,
        ICondition condition,
        IFramework framework,
        IPluginLog log)
    {
        this.pluginInterface = pluginInterface;
        this.commandManager = commandManager;
        this.clientState = clientState;
        this.objectTable = objectTable;
        this.condition = condition;
        this.framework = framework;
        this.log = log;

        config = pluginInterface.GetPluginConfig() as Configuration ?? new Configuration();

        streamDeckServer = new StreamDeckServer(
            log,
            () => latestState,
            SwitchJobById,
            OpenWindowById,
            ExecuteGameCommand,
            UseMount);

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
        var isMounted = loggedIn && (condition[ConditionFlag.Mounted] || condition[ConditionFlag.RidingPillion]);

        if (!stateInitialized || loggedIn != lastLoggedIn || currentJobId != lastJobId || isMounted != lastMounted)
        {
            stateInitialized = true;
            lastLoggedIn = loggedIn;
            lastJobId = currentJobId;
            lastMounted = isMounted;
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
        var isMounted = loggedIn && (condition[ConditionFlag.Mounted] || condition[ConditionFlag.RidingPillion]);

        return new PlayerStatePayload(
            Type: "state",
            LoggedIn: loggedIn,
            JobId: jobId,
            JobAbbreviation: meta?.Abbreviation ?? string.Empty,
            JobName: meta?.Name ?? string.Empty,
            Role: role.ToString(),
            CharacterName: player?.Name.TextValue ?? string.Empty,
            IsMounted: isMounted);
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

    private unsafe void UseMount(string mode, uint mountId)
    {
        framework.RunOnFrameworkThread(() =>
        {
            if (!clientState.IsLoggedIn) return;

            var actionManager = ActionManager.Instance();
            if (actionManager == null) return;

            if (mountId > 0)
            {
                actionManager->UseAction(ActionType.Mount, mountId);
                log.Information($"[StreamDeck] Used mountId={mountId}");
                return;
            }

            // GeneralAction: 9 = Mount Roulette, 24 = Favorite Mount Roulette, 23 = Dismount
            uint generalActionId = mode switch
            {
                "favorites" => 24,
                "dismount" => 23,
                _ => 9,
            };

            actionManager->UseAction(ActionType.GeneralAction, generalActionId);
            log.Information($"[StreamDeck] Used mount action mode={mode} (GeneralAction={generalActionId})");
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

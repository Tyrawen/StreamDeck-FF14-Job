using System.Collections.Concurrent;
using System.Net;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using Dalamud.Plugin.Services;

namespace StaticCompanion.StreamDeck;

public sealed record PlayerStatePayload(
    string Type,
    bool LoggedIn,
    uint JobId,
    string JobAbbreviation,
    string JobName,
    string Role,
    string CharacterName,
    bool IsMounted = false);

public sealed class StreamDeckServer : IDisposable
{
    private readonly IPluginLog log;
    private readonly Func<PlayerStatePayload> getState;
    private readonly Action<uint, string> onSwitchJob;
    private readonly Action<string> onOpenWindow;
    private readonly Action<string> onSendCommand;
    private readonly Action<string, uint> onUseMount;

    private readonly ConcurrentDictionary<Guid, WebSocket> clients = new();
    private readonly JsonSerializerOptions jsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
    };

    private HttpListener? listener;
    private CancellationTokenSource? cts;
    private Task? acceptLoop;

    public bool IsRunning => listener is { IsListening: true };
    public int ConnectedClients => clients.Count;
    public int Port { get; private set; }

    public StreamDeckServer(
        IPluginLog log,
        Func<PlayerStatePayload> getState,
        Action<uint, string> onSwitchJob,
        Action<string> onOpenWindow,
        Action<string> onSendCommand,
        Action<string, uint> onUseMount)
    {
        this.log = log;
        this.getState = getState;
        this.onSwitchJob = onSwitchJob;
        this.onOpenWindow = onOpenWindow;
        this.onSendCommand = onSendCommand;
        this.onUseMount = onUseMount;
    }

    public void Start(int port)
    {
        Stop();
        Port = port;

        try
        {
            listener = new HttpListener();
            listener.Prefixes.Add($"http://127.0.0.1:{port}/");
            listener.Start();

            cts = new CancellationTokenSource();
            acceptLoop = Task.Run(() => AcceptClientsAsync(cts.Token));
            log.Information($"[StreamDeck] WebSocket server listening on ws://127.0.0.1:{port}/");
        }
        catch (Exception ex)
        {
            log.Error(ex, $"[StreamDeck] Failed to start WebSocket server on port {port}");
            Stop();
        }
    }

    public void Stop()
    {
        try
        {
            cts?.Cancel();
        }
        catch { /* ignore */ }

        foreach (var (id, ws) in clients)
        {
            try
            {
                if (ws.State == WebSocketState.Open)
                    ws.CloseAsync(WebSocketCloseStatus.NormalClosure, "Server stopping", CancellationToken.None).Wait(500);
                ws.Dispose();
            }
            catch { /* ignore */ }
            clients.TryRemove(id, out _);
        }

        try
        {
            listener?.Stop();
            listener?.Close();
        }
        catch { /* ignore */ }

        listener = null;
        cts?.Dispose();
        cts = null;
        acceptLoop = null;
    }

    public void BroadcastState(PlayerStatePayload state)
    {
        if (clients.IsEmpty) return;

        var json = JsonSerializer.Serialize(state, jsonOptions);
        var bytes = Encoding.UTF8.GetBytes(json);

        foreach (var (id, ws) in clients)
        {
            if (ws.State != WebSocketState.Open)
            {
                clients.TryRemove(id, out _);
                ws.Dispose();
                continue;
            }

            _ = SendBytesAsync(id, ws, bytes);
        }
    }

    private async Task AcceptClientsAsync(CancellationToken token)
    {
        while (!token.IsCancellationRequested && listener is { IsListening: true })
        {
            HttpListenerContext ctx;
            try
            {
                ctx = await listener.GetContextAsync();
            }
            catch (HttpListenerException) { break; }
            catch (ObjectDisposedException) { break; }
            catch (Exception ex)
            {
                log.Error(ex, "[StreamDeck] Accept error");
                continue;
            }

            if (!ctx.Request.IsWebSocketRequest)
            {
                ctx.Response.StatusCode = 200;
                ctx.Response.ContentType = "application/json";
                var info = Encoding.UTF8.GetBytes("{\"service\":\"StaticCompanion\",\"status\":\"ok\"}");
                await ctx.Response.OutputStream.WriteAsync(info, token);
                ctx.Response.Close();
                continue;
            }

            _ = HandleClientAsync(ctx, token);
        }
    }

    private async Task HandleClientAsync(HttpListenerContext ctx, CancellationToken token)
    {
        var id = Guid.NewGuid();
        WebSocket? ws = null;
        try
        {
            var wsCtx = await ctx.AcceptWebSocketAsync(null);
            ws = wsCtx.WebSocket;
            clients[id] = ws;
            log.Information($"[StreamDeck] Client connected ({id})");

            // Send initial state immediately.
            var initial = JsonSerializer.Serialize(getState(), jsonOptions);
            await SendBytesAsync(id, ws, Encoding.UTF8.GetBytes(initial));

            var buffer = new byte[4096];
            while (ws.State == WebSocketState.Open && !token.IsCancellationRequested)
            {
                var result = await ws.ReceiveAsync(buffer, token);
                if (result.MessageType == WebSocketMessageType.Close)
                    break;

                if (result.MessageType != WebSocketMessageType.Text)
                    continue;

                var message = Encoding.UTF8.GetString(buffer, 0, result.Count);
                await ProcessMessageAsync(id, ws, message);
            }
        }
        catch (OperationCanceledException) { }
        catch (WebSocketException) { }
        catch (Exception ex)
        {
            log.Warning(ex, $"[StreamDeck] Client error ({id})");
        }
        finally
        {
            clients.TryRemove(id, out _);
            ws?.Dispose();
            log.Information($"[StreamDeck] Client disconnected ({id})");
        }
    }

    private async Task ProcessMessageAsync(Guid id, WebSocket ws, string rawJson)
    {
        try
        {
            using var doc = JsonDocument.Parse(rawJson);
            var root = doc.RootElement;
            var type = root.TryGetProperty("type", out var t) ? t.GetString() : null;

            switch (type)
            {
                case "getState":
                {
                    var stateJson = JsonSerializer.Serialize(getState(), jsonOptions);
                    await SendBytesAsync(id, ws, Encoding.UTF8.GetBytes(stateJson));
                    break;
                }
                case "switchJob":
                {
                    var jobId = root.TryGetProperty("jobId", out var jId) ? jId.GetUInt32() : 0;
                    var abbr = root.TryGetProperty("jobAbbreviation", out var ab) ? ab.GetString() ?? "" : "";
                    onSwitchJob(jobId, abbr);
                    break;
                }
                case "openWindow":
                {
                    var windowId = root.TryGetProperty("windowId", out var wId) ? wId.GetString() ?? "" : "";
                    if (!string.IsNullOrWhiteSpace(windowId))
                        onOpenWindow(windowId);
                    break;
                }
                case "sendCommand":
                {
                    var cmd = root.TryGetProperty("command", out var c) ? c.GetString() ?? "" : "";
                    if (!string.IsNullOrWhiteSpace(cmd))
                        onSendCommand(cmd);
                    break;
                }
                case "useMount":
                {
                    var mode = root.TryGetProperty("mode", out var m) ? m.GetString() ?? "roulette" : "roulette";
                    var mountId = root.TryGetProperty("mountId", out var mId) && mId.TryGetUInt32(out var parsedId) ? parsedId : 0;
                    onUseMount(mode, mountId);
                    break;
                }
            }
        }
        catch (Exception ex)
        {
            log.Warning(ex, $"[StreamDeck] Invalid JSON received: {rawJson}");
        }
    }

    private async Task SendBytesAsync(Guid id, WebSocket ws, byte[] bytes)
    {
        try
        {
            await ws.SendAsync(bytes, WebSocketMessageType.Text, true, CancellationToken.None);
        }
        catch
        {
            clients.TryRemove(id, out _);
        }
    }

    public void Dispose() => Stop();
}

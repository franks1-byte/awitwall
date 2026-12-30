using System.Reflection;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace AwitWall;

/// <summary>One borderless window per monitor. It stays hidden until music plays.</summary>
sealed class WallpaperWindow : Form
{
    static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    static readonly string Local = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AwitWall");
    static Task<CoreWebView2Environment>? shared;

    readonly WebView2 view = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.Black };
    public Screen Screen { get; }
    public bool Ready { get; private set; }
    public bool Shown2 { get; private set; }
    public event Action<WallpaperWindow>? BecameReady;

    public WallpaperWindow(Screen screen)
    {
        Screen = screen;
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        ShowInTaskbar = false;
        AutoScaleMode = AutoScaleMode.None;
        BackColor = Color.Black;
        // Loads off screen; it moves behind the icons when a song starts.
        Bounds = new Rectangle(-32000, -32000, screen.Bounds.Width, screen.Bounds.Height);
        Controls.Add(view);
    }

    protected override bool ShowWithoutActivation => true;
    protected override CreateParams CreateParams
    {
        get { var p = base.CreateParams; p.ExStyle |= 0x08000000 | 0x80; return p; } // no activation, not in Alt+Tab
    }

    public async Task Start()
    {
        shared ??= CoreWebView2Environment.CreateAsync(null, Path.Combine(Local, "browser"),
            new CoreWebView2EnvironmentOptions("--disable-features=CalculateNativeWinOcclusion --disable-background-timer-throttling --disable-renderer-backgrounding --autoplay-policy=no-user-gesture-required"));
        var env = await shared;
        Show();
        await view.EnsureCoreWebView2Async(env);
        var core = view.CoreWebView2;
        core.Settings.AreDefaultContextMenusEnabled = false;
        core.Settings.AreDevToolsEnabled = false;
        core.Settings.IsStatusBarEnabled = false;
        // A new address per version, so an update never shows files the browser kept from the last one.
        var host = $"v{Assembly.GetExecutingAssembly().GetName().Version!.ToString(3).Replace('.', '-')}.awitwall.app";
        core.SetVirtualHostNameToFolderMapping(host, Unpack(), CoreWebView2HostResourceAccessKind.Allow);
        core.WebMessageReceived += (_, e) =>
        {
            if (e.TryGetWebMessageAsString() != "ready") return;
            Ready = true;
            Log.Write($"page ready on {Screen.DeviceName}");
            BecameReady?.Invoke(this);
        };
        core.ProcessFailed += (_, e) =>
        {
            Log.Write("browser: " + e.ProcessFailedKind);
            Ready = false;
            if (e.ProcessFailedKind != CoreWebView2ProcessFailedKind.BrowserProcessExited) core.Reload();
        };
        core.Navigate($"https://{host}/index.html");
    }

    public void Send(object message)
    {
        if (Ready) view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(message, Json));
    }

    public void Reveal()
    {
        if (Shown2) return;
        Shown2 = true;
        Visible = true;
        if (!Desktop.Attach(Handle, Screen.Bounds)) Log.Write("could not attach to the desktop");
    }

    public void Conceal()
    {
        if (!Shown2) return;
        Shown2 = false;
        Visible = false;
    }

    public Task Capture(Stream to) => view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, to);

    static string? folder;
    static string Unpack()
    {
        if (folder is not null) return folder;
        var asm = Assembly.GetExecutingAssembly();
        folder = Path.Combine(Local, "web");
        foreach (var name in asm.GetManifestResourceNames().Where(n => n.StartsWith("web/") || n.StartsWith("web\\")))
        {
            var path = Path.Combine(folder, name[4..].Replace('/', Path.DirectorySeparatorChar));
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            using var from = asm.GetManifestResourceStream(name)!;
            using var to = File.Create(path);
            from.CopyTo(to);
        }
        return folder;
    }
}

using System.Diagnostics;
using Microsoft.Win32;

namespace AwitWall;

static class Program
{
    [STAThread]
    static void Main(string[] args)
    {
        // "--test <folder>" plays the sample song and saves pictures. The build uses it to check the app.
        var test = args.Length > 1 && args[0] == "--test" ? args[1] : null;
        using var show = new EventWaitHandle(false, EventResetMode.AutoReset, "AwitWall.Show");
        if (test is null && OtherCopyAnswers(show)) return;
        using var one = new Mutex(true, "AwitWall.OneCopy", out var first);
        if (!first) { show.Set(); return; }
        ApplicationConfiguration.Initialize();
        Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
        Application.ThreadException += (_, e) => Log.Write("error: " + e.Exception);
        Log.Write($"AwitWall {Application.ProductVersion} started");
        Application.Run(new App(test, show, quiet: args.Contains("--startup")));
    }

    /// <summary>The same version is already running: ask it to open its window. Another version: replace it.</summary>
    static bool OtherCopyAnswers(EventWaitHandle show)
    {
        var me = Process.GetCurrentProcess();
        var mine = FileVersionInfo.GetVersionInfo(Environment.ProcessPath!).FileVersion;
        foreach (var p in Process.GetProcesses().Where(p => p.Id != me.Id && p.SessionId == me.SessionId && p.ProcessName.StartsWith("AwitWall", StringComparison.OrdinalIgnoreCase)))
        {
            try
            {
                if (p.MainModule?.FileVersionInfo.FileVersion == mine) { show.Set(); return true; }
                p.Kill(true);
                p.WaitForExit(5000);
            }
            catch (Exception e) { Log.Write("other copy: " + e.Message); }
        }
        return false;
    }
}

sealed class App : ApplicationContext
{
    static readonly (string id, string name)[] Styles =
    {
        ("auto", "Auto (changes during the song)"), ("sticker", "Sticker"), ("paper", "Paper"),
        ("tower", "Tower"), ("deep", "Deep"), ("signboard", "Signboard"),
    };

    readonly Settings settings = Settings.Load();
    readonly NowPlaying player = new();
    readonly NotifyIcon tray;
    readonly System.Windows.Forms.Timer clock = new() { Interval = 400 };
    readonly Watcher watcher;
    readonly string? test;
    readonly bool quiet;
    readonly Icon icon;
    readonly RegisteredWaitHandle? showCalls;
    StatusWindow? panel;
    DateTime? preview;
    List<WallpaperWindow> windows = new();
    Track track = Track.None;
    object? song;
    string status = "Waiting for Spotify";
    bool busy, hidden, locked, retimed;
    DateTime lastPlaying = DateTime.MinValue;
    CancellationTokenSource search = new();

    public App(string? test, EventWaitHandle show, bool quiet)
    {
        this.test = test;
        this.quiet = quiet;
        using var file = typeof(App).Assembly.GetManifestResourceStream("icon.ico")!;
        icon = new Icon(file);
        tray = new NotifyIcon { Icon = icon, Text = "AwitWall", Visible = true, ContextMenuStrip = new ContextMenuStrip() };
        tray.ContextMenuStrip.Opening += (_, e) => { Menu(tray.ContextMenuStrip.Items); e.Cancel = false; };
        tray.MouseClick += (_, e) => { if (e.Button == MouseButtons.Left) OpenPanel(); };
        var ui = SynchronizationContext.Current ?? new WindowsFormsSynchronizationContext();
        showCalls = ThreadPool.RegisterWaitForSingleObject(show, (_, _) => ui.Post(_ => OpenPanel(), null), null, Timeout.Infinite, false);
        watcher = new Watcher(() => _ = Rebuild());
        SystemEvents.DisplaySettingsChanged += (_, _) => watcher.Later();
        SystemEvents.SessionSwitch += (_, e) => locked = e.Reason switch
        {
            SessionSwitchReason.SessionLock => true,
            SessionSwitchReason.SessionUnlock => false,
            _ => locked,
        };
        _ = Begin();
    }

    async Task Begin()
    {
        if (test is null && !quiet) OpenPanel();
        if (!await Rebuild()) return;
        if (test is not null) { await RunTest(); return; }
        if (!settings.Welcomed)
        {
            settings.Welcomed = true;
            settings.Save();
            Settings.StartsWithWindows = true;
        }
        Settings.RefreshStartup();
        clock.Tick += async (_, _) => await Tick();
        clock.Start();
    }

    void OpenPanel()
    {
        if (test is not null) return;
        if (panel is null)
        {
            panel = new StatusWindow(icon, Styles.Select(s => s.name));
            panel.Preview += StartPreview;
            panel.ExitApp += Quit;
            panel.StyleChosen += name => { foreach (var w in windows) settings.Styles[w.Screen.DeviceName] = Styles.First(s => s.name == name).id; Apply(); };
            panel.FormClosed += (_, _) => panel = null;
        }
        RefreshPanel();
        panel.Show();
        if (panel.WindowState == FormWindowState.Minimized) panel.WindowState = FormWindowState.Normal;
        panel.TopMost = true; // comes to the front, then behaves like any other window
        panel.TopMost = false;
        panel.Activate();
    }

    void RefreshPanel()
    {
        if (panel is null) return;
        var id = windows.Count > 0 ? settings.StyleFor(windows[0].Screen) : "auto";
        var detail = track.Title != "" ? $"{track.Title}, {track.Artist}" : "Play a song on the Spotify desktop app. Its lyrics appear on your desktop.";
        panel.Fill(preview is not null ? "Showing a preview" : status, detail, Styles.FirstOrDefault(s => s.id == id).name ?? Styles[0].name);
    }

    static readonly object Sample = new { type = "song", title = "Song for the Road", artist = "AwitWall", duration = 40, lrc = "[00:00.50]City lights on the window\n[00:03.00]rain along the road\n[00:05.50]jeepney radio singing\n[00:08.00]the only song I know\n[00:10.50]Sing along, sing along\n[00:13.00]all the way back home", cover = (string?)null };

    /// <summary>Plays the sample song on the desktop for a moment, without Spotify.</summary>
    void StartPreview()
    {
        preview = DateTime.UtcNow;
        track = Track.None;
        song = Sample;
        foreach (var w in windows) w.Send(Sample);
        try
        {
            // Clears the screen so the desktop can be seen.
            dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application")!)!;
            shell.MinimizeAll();
        }
        catch (Exception e) { Log.Write("minimise: " + e.Message); }
    }

    bool PreviewStep()
    {
        if (preview is not { } from) return false;
        var pos = (DateTime.UtcNow - from).TotalSeconds;
        if (pos > 16) { preview = null; song = null; return false; }
        foreach (var w in windows.Where(w => w.Ready))
        {
            w.Send(new { type = "sleep", on = false });
            w.Send(new { type = "time", position = pos, playing = true });
            w.Reveal();
        }
        return true;
    }

    async Task<bool> Rebuild()
    {
        foreach (var w in windows) w.Dispose();
        windows = Screen.AllScreens.OrderByDescending(s => s.Primary).ThenBy(s => s.Bounds.X).Select(s => new WallpaperWindow(s)).ToList();
        try
        {
            foreach (var w in windows.ToList())
            {
                w.BecameReady += x =>
                {
                    Configure(x);
                    if (song is not null) x.Send(song);
                    if (test is null) x.Send(new { type = "sleep", on = true }); // until music plays
                };
                await w.Start();
            }
            return true;
        }
        catch (Microsoft.Web.WebView2.Core.WebView2RuntimeNotFoundException)
        {
            if (MessageBox.Show("AwitWall needs the free Microsoft Edge WebView2 Runtime. Open the download page?", "AwitWall", MessageBoxButtons.YesNo) == DialogResult.Yes)
                Open("https://developer.microsoft.com/microsoft-edge/webview2/");
            Quit();
            return false;
        }
        catch (Exception e) { Log.Write("windows: " + e); return windows.Count > 0; }
    }

    async Task Tick()
    {
        if (busy) return;
        busy = true;
        try
        {
            if (PreviewStep()) return;
            await player.Update(settings.AnyPlayer);
            var on = player.Playing && player.Track.Title != "";
            if (on) lastPlaying = DateTime.UtcNow;
            // Bridge the short gap between two songs so the desktop does not flash.
            var keep = on || (player.Current is not null && track.Title != "" && DateTime.UtcNow - lastPlaying < TimeSpan.FromSeconds(4));

            if (on && (player.Track.Title != track.Title || player.Track.Artist != track.Artist)) { retimed = false; Change(player.Track); }
            else if (on && !retimed && player.Track.Duration > 0 && Math.Abs(player.Track.Duration - track.Duration) > 3)
            {
                // Spotify sent the title before the new length; look again with the right one.
                retimed = true;
                Change(player.Track);
            }
            foreach (var w in windows)
            {
                if (!w.Ready) continue;
                if (keep && !hidden && song is not null)
                {
                    w.Send(new { type = "sleep", on = locked || Desktop.Covered(w.Screen) });
                    w.Send(new { type = "time", position = player.Position + settings.Offset, playing = player.Playing });
                    w.Reveal();
                }
                else if (w.Shown2)
                {
                    w.Conceal();
                    w.Send(new { type = "sleep", on = true });
                    Desktop.Repaint();
                }
            }
            if (!keep) { status = player.Current is null ? "Waiting for Spotify" : "Paused"; }
            else if (status is "Paused" or "Waiting for Spotify") status = "Playing";
        }
        catch (Exception e) { Log.Write("tick: " + e.Message); }
        finally { busy = false; RefreshPanel(); }
    }

    /// <summary>New song: show its title at once, then bring in the lyrics and the cover.</summary>
    async void Change(Track t)
    {
        track = t;
        Log.Write($"song: {t.Title}, {t.Artist}, {t.Duration:0} s");
        search.Cancel();
        var mine = search = new CancellationTokenSource();
        status = "Looking for lyrics";
        Publish(t, "", null);
        // Title, length and cover do not always arrive together.
        try { await Task.Delay(700, mine.Token); } catch { return; }
        if (player.Track.Title == t.Title && player.Track.Artist == t.Artist) track = t = player.Track;
        string lrc = "";
        for (var tries = 0; tries < 3; tries++)
        {
            try
            {
                lrc = await Lyrics.Find(t, mine.Token);
                status = lrc == "" ? "No timed lyrics for this song" : "Lyrics on";
                Log.Write(status);
                break;
            }
            catch (Exception e)
            {
                if (mine.IsCancellationRequested) return;
                Log.Write("lyrics: " + e.Message);
                status = "Lyrics library not reachable";
                try { await Task.Delay(3000 * (tries + 1), mine.Token); } catch { return; }
            }
        }
        var cover = await player.Cover();
        if (!mine.IsCancellationRequested) Publish(t, lrc, cover);
    }

    void Publish(Track t, string lrc, string? cover)
    {
        song = new { type = "song", title = t.Title, artist = t.Artist, duration = t.Duration, lrc, cover };
        foreach (var w in windows) w.Send(song);
    }

    void Configure(WallpaperWindow w) => w.Send(new
    {
        type = "config", style = settings.StyleFor(w.Screen), screen = windows.IndexOf(w), fps = settings.Fps, coverColours = settings.CoverColours,
    });
    void Apply() { settings.Save(); foreach (var w in windows) Configure(w); }

    void Menu(ToolStripItemCollection m)
    {
        m.Clear();
        m.Add(new ToolStripMenuItem("Open AwitWall", null, (_, _) => OpenPanel()));
        m.Add(new ToolStripMenuItem(track.Title == "" ? "No song yet" : $"{track.Title}, {track.Artist}".Replace("&", "&&")) { Enabled = false });
        m.Add(new ToolStripMenuItem(status) { Enabled = false });
        m.Add(new ToolStripSeparator());
        for (var i = 0; i < windows.Count; i++)
        {
            var w = windows[i];
            var sub = new ToolStripMenuItem(windows.Count == 1 ? "Style" : $"Style on monitor {i + 1}");
            foreach (var (id, name) in Styles)
                sub.DropDownItems.Add(new ToolStripMenuItem(name, null, (_, _) => { settings.Styles[w.Screen.DeviceName] = id; Apply(); }) { Checked = settings.StyleFor(w.Screen) == id });
            m.Add(sub);
        }
        var sync = new ToolStripMenuItem($"Lyric timing ({settings.Offset:+0.00;-0.00;0} s)");
        sync.DropDownItems.Add("Show earlier (0.25 s)", null, (_, _) => { settings.Offset += 0.25; settings.Save(); });
        sync.DropDownItems.Add("Show later (0.25 s)", null, (_, _) => { settings.Offset -= 0.25; settings.Save(); });
        sync.DropDownItems.Add("Reset", null, (_, _) => { settings.Offset = 0; settings.Save(); });
        m.Add(sync);
        m.Add(new ToolStripMenuItem("Colours from the album cover", null, (_, _) => { settings.CoverColours = !settings.CoverColours; Apply(); }) { Checked = settings.CoverColours });
        m.Add(new ToolStripMenuItem("Limit to 30 frames per second", null, (_, _) => { settings.Fps = settings.Fps == 30 ? 60 : 30; Apply(); }) { Checked = settings.Fps == 30 });
        m.Add(new ToolStripMenuItem("Also follow browsers and other players", null, (_, _) => { settings.AnyPlayer = !settings.AnyPlayer; settings.Save(); }) { Checked = settings.AnyPlayer });
        m.Add(new ToolStripSeparator());
        m.Add(new ToolStripMenuItem("Hide the wallpaper", null, (_, _) => hidden = !hidden) { Checked = hidden });
        m.Add(new ToolStripMenuItem("Start with Windows", null, (_, _) => Settings.StartsWithWindows = !Settings.StartsWithWindows) { Checked = Settings.StartsWithWindows });
        m.Add(new ToolStripMenuItem("Project page", null, (_, _) => Open("https://github.com/franks1-byte/awitwall")));
        m.Add(new ToolStripMenuItem("Exit", null, (_, _) => Quit()));
    }

    static void Open(string url) => Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });

    void Quit()
    {
        showCalls?.Unregister(null);
        panel?.Dispose();
        clock.Stop();
        tray.Visible = false;
        foreach (var w in windows) w.Dispose();
        Desktop.Repaint();
        ExitThread();
    }

    async Task RunTest()
    {
        Directory.CreateDirectory(test!);
        for (var i = 0; i < 100 && !windows.All(w => w.Ready); i++) await Task.Delay(300);
        var ok = windows.All(w => w.Ready);
        Publish(new Track("Song for the Road", "AwitWall", "", 40), "[00:02.00]City lights on the window\n[00:05.00]jeepney radio singing\n[00:08.00]the only song I know\n[00:12.00]Sing along", null);
        var n = 0;
        foreach (var (id, _) in Styles.Skip(1))
        {
            foreach (var w in windows)
            {
                w.Send(new { type = "config", style = id, screen = 0, fps = 60, coverColours = true });
                w.Send(new { type = "time", position = 3.0, playing = true });
                w.Reveal();
            }
            await Task.Delay(1500);
            using (var f = File.Create(Path.Combine(test!, $"{++n}-{id}.png"))) await windows[0].Capture(f);
            var b = windows[0].Screen.Bounds;
            using var shot = new Bitmap(b.Width, b.Height);
            using (var g = Graphics.FromImage(shot)) g.CopyFromScreen(b.Location, Point.Empty, b.Size);
            shot.Save(Path.Combine(test!, $"{n}-{id}-desktop.png"));
        }
        var media = "ok";
        try { await player.Update(true); } catch (Exception e) { media = e.Message; }
        var lyrics = "not tried";
        try { lyrics = (await Lyrics.Find(new Track("Yellow", "Coldplay", "Parachutes", 267), default)).Length + " characters"; } catch (Exception e) { lyrics = e.Message; }
        File.WriteAllText(Path.Combine(test!, "result.txt"), $"ready={ok}\nmonitors={windows.Count}\nmedia={media}\nlyrics={lyrics}\n");
        Quit();
    }
}

/// <summary>Rebuilds the windows when a monitor changes or when Explorer restarts.</summary>
sealed class Watcher : NativeWindow
{
    readonly uint taskbar = RegisterWindowMessage("TaskbarCreated");
    readonly System.Windows.Forms.Timer delay = new() { Interval = 1500 };
    public Watcher(Action rebuild)
    {
        CreateHandle(new CreateParams());
        delay.Tick += (_, _) => { delay.Stop(); rebuild(); };
    }
    public void Later() { delay.Stop(); delay.Start(); }
    protected override void WndProc(ref Message m)
    {
        if (m.Msg == taskbar) Later();
        base.WndProc(ref m);
    }
    [System.Runtime.InteropServices.DllImport("user32.dll", CharSet = System.Runtime.InteropServices.CharSet.Unicode)]
    static extern uint RegisterWindowMessage(string s);
}

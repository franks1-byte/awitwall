using System.Text.Json;
using Microsoft.Win32;

namespace AwitWall;

/// <summary>Choices from the tray menu, kept in %AppData%\AwitWall\settings.json.</summary>
sealed class Settings
{
    public Dictionary<string, string> Styles { get; set; } = new();
    public bool CoverColours { get; set; } = true;
    public bool AnyPlayer { get; set; }
    public int Fps { get; set; } = 60;
    public double Offset { get; set; }
    public bool Welcomed { get; set; }

    static readonly string Folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "AwitWall");
    static readonly string FilePath = Path.Combine(Folder, "settings.json");
    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";

    public static Settings Load()
    {
        try { return JsonSerializer.Deserialize<Settings>(File.ReadAllText(FilePath)) ?? new(); }
        catch (FileNotFoundException) { return new(); }
        catch (DirectoryNotFoundException) { return new(); }
        catch (Exception e) { Log.Write("settings: " + e.Message); return new(); }
    }

    public void Save()
    {
        try
        {
            Directory.CreateDirectory(Folder);
            File.WriteAllText(FilePath, JsonSerializer.Serialize(this, new JsonSerializerOptions { WriteIndented = true }));
        }
        catch (Exception e) { Log.Write("settings: " + e.Message); }
    }

    public string StyleFor(Screen s) => Styles.GetValueOrDefault(s.DeviceName, "auto");

    public static bool StartsWithWindows
    {
        get { using var k = Registry.CurrentUser.OpenSubKey(RunKey); return k?.GetValue("AwitWall") is string; }
        set
        {
            using var k = Registry.CurrentUser.CreateSubKey(RunKey);
            if (value) k.SetValue("AwitWall", $"\"{Environment.ProcessPath}\" --startup");
            else k.DeleteValue("AwitWall", false);
        }
    }

    /// <summary>If the exe was moved, point the startup entry at its new place.</summary>
    public static void RefreshStartup() { if (StartsWithWindows) StartsWithWindows = true; }
}

static class Log
{
    static readonly string FilePath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AwitWall", "log.txt");
    static readonly object Gate = new();
    public static void Write(string line)
    {
        lock (Gate)
        {
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(FilePath)!);
                if (File.Exists(FilePath) && new FileInfo(FilePath).Length > 300_000) File.Delete(FilePath);
                File.AppendAllText(FilePath, $"{DateTime.Now:yyyy-MM-dd HH:mm:ss} {line}\n");
            }
            catch { /* logging must never stop the wallpaper */ }
        }
    }
}

using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace AwitWall;

/// <summary>Timed lyrics from LRCLIB, a free and open library. Every song is fetched once and then kept on disk.</summary>
static partial class Lyrics
{
    static readonly HttpClient Http = new() { BaseAddress = new Uri("https://lrclib.net/api/"), Timeout = TimeSpan.FromSeconds(20) };
    static readonly string Cache = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AwitWall", "lyrics");

    static Lyrics() => Http.DefaultRequestHeaders.UserAgent.ParseAdd("AwitWall/1.0 (https://github.com/franks1-byte/awitwall)");

    /// <summary>LRC text, or "" when the library has no timed lyrics. Throws when the library cannot be reached.</summary>
    public static async Task<string> Find(Track t, CancellationToken stop)
    {
        var id = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes($"{t.Title}\n{t.Artist}\n{Math.Round(t.Duration)}")))[..24];
        var file = Path.Combine(Cache, id + ".lrc");
        if (File.Exists(file)) return await File.ReadAllTextAsync(file, stop);

        var lrc = await Exact(t, stop) ?? await Search(t, stop) ?? "";
        if (lrc != "")
        {
            Directory.CreateDirectory(Cache);
            await File.WriteAllTextAsync(file, lrc, stop);
        }
        return lrc;
    }

    static async Task<string?> Exact(Track t, CancellationToken stop)
    {
        if (t.Duration <= 0) return null;
        var q = $"get?track_name={E(t.Title)}&artist_name={E(t.Artist)}&album_name={E(t.Album)}&duration={Math.Round(t.Duration)}";
        using var r = await Http.GetAsync(q, stop);
        if (r.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.BadRequest) return null;
        r.EnsureSuccessStatusCode();
        using var doc = JsonDocument.Parse(await r.Content.ReadAsStringAsync(stop));
        return Synced(doc.RootElement);
    }

    static async Task<string?> Search(Track t, CancellationToken stop)
    {
        // "Song - Remastered 2011" and "Song (feat. Someone)" are filed under the plain name.
        var plain = Extras().Replace(t.Title, "").Trim();
        if (plain == "") plain = t.Title;
        var lead = t.Artist.Split(new[] { ",", ";", " & ", " feat", " ft." }, StringSplitOptions.None)[0].Trim();
        foreach (var q in new[] { $"search?track_name={E(plain)}&artist_name={E(lead)}", $"search?q={E($"{plain} {lead}")}" })
        {
            using var r = await Http.GetAsync(q, stop);
            if (r.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.BadRequest) continue;
            r.EnsureSuccessStatusCode();
            using var doc = JsonDocument.Parse(await r.Content.ReadAsStringAsync(stop));
            var best = doc.RootElement.EnumerateArray()
                .Where(x => Synced(x) is not null)
                .Select(x => (lrc: Synced(x)!, off: t.Duration > 0 && x.TryGetProperty("duration", out var d) && d.ValueKind == JsonValueKind.Number ? Math.Abs(d.GetDouble() - t.Duration) : 0))
                .OrderBy(x => x.off).FirstOrDefault();
            // A very different length is another version, and its timing would be wrong.
            if (best.lrc is not null && best.off <= 6) return best.lrc;
        }
        return null;
    }

    static string? Synced(JsonElement e) =>
        e.TryGetProperty("syncedLyrics", out var v) && v.ValueKind == JsonValueKind.String && v.GetString() is { Length: > 0 } s ? s : null;
    static string E(string s) => Uri.EscapeDataString(s);

    [GeneratedRegex(@"\s*[\(\[](feat|ft|with|remaster|\d{4} remaster)[^\)\]]*[\)\]]|\s+-\s+.*(remaster|version|edit|live|mono|stereo).*$", RegexOptions.IgnoreCase)]
    private static partial Regex Extras();
}

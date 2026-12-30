using System.Text.RegularExpressions;
using Windows.Media.Control;
using Windows.Storage.Streams;
using Session = Windows.Media.Control.GlobalSystemMediaTransportControlsSession;
using Status = Windows.Media.Control.GlobalSystemMediaTransportControlsSessionPlaybackStatus;

namespace AwitWall;

record Track(string Title, string Artist, string Album, double Duration)
{
    public static readonly Track None = new("", "", "", 0);
}

/// <summary>
/// Reads what Windows shows in its own media controls. Spotify publishes the title, the artist,
/// the cover and the position there, so no Spotify login or API key is needed.
/// </summary>
sealed partial class NowPlaying
{
    GlobalSystemMediaTransportControlsSessionManager? manager;
    public Track Track { get; private set; } = Track.None;
    public bool Playing { get; private set; }
    public double Position { get; private set; }
    public Session? Current { get; private set; }
    string seen = "?";
    DateTime asked = DateTime.MinValue;

    public async Task Update(bool anyPlayer)
    {
        manager ??= await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
        var s = Choose(anyPlayer);
        if ((s is null || !IsPlaying(s)) && DateTime.UtcNow - asked > TimeSpan.FromSeconds(1.5))
        {
            // Windows can leave an old list behind; ask for a new one while nothing seems to play.
            asked = DateTime.UtcNow;
            manager = await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
            s = Choose(anyPlayer);
        }
        Current = s;
        if (s is null) { Playing = false; Track = Track.None; return; }

        var info = s.GetPlaybackInfo();
        var time = s.GetTimelineProperties();
        var media = await s.TryGetMediaPropertiesAsync();
        Playing = info?.PlaybackStatus == Status.Playing;

        double pos = time.Position.TotalSeconds, end = time.EndTime.TotalSeconds;
        // The position is a snapshot; add the time that has passed since it was taken.
        if (Playing && time.LastUpdatedTime.Year > 2000)
        {
            var since = (DateTimeOffset.Now - time.LastUpdatedTime).TotalSeconds;
            if (since is > 0 and < 7200) pos += since * (info?.PlaybackRate ?? 1);
        }
        Position = end > 0 ? Math.Min(pos, end) : pos;
        Track = Clean(media?.Title ?? "", media?.Artist ?? "", media?.AlbumTitle ?? "", end);
    }

    Session? Choose(bool anyPlayer)
    {
        var all = manager!.GetSessions();
        var now = string.Join(", ", all.Select(x => $"{x.SourceAppUserModelId} {(IsPlaying(x) ? "playing" : "not playing")}"));
        if (now != seen) Log.Write("players: " + ((seen = now) == "" ? "none" : now));
        var spotify = all.Where(x => x.SourceAppUserModelId.Contains("spotify", StringComparison.OrdinalIgnoreCase)).ToList();
        var pool = spotify.Count > 0 || !anyPlayer ? spotify : all.ToList();
        if (anyPlayer && !pool.Any(IsPlaying)) pool = all.ToList();
        return pool.FirstOrDefault(IsPlaying) ?? pool.FirstOrDefault();
    }

    static bool IsPlaying(Session s)
    {
        try { return s.GetPlaybackInfo()?.PlaybackStatus == Status.Playing; } catch { return false; }
    }

    static Track Clean(string title, string artist, string album, double length)
    {
        // Browser videos are often named "Artist - Song (Official Video)".
        title = VideoWords().Replace(title, "").Trim();
        artist = TopicWords().Replace(artist, "").Trim();
        var dash = title.IndexOf(" - ", StringComparison.Ordinal);
        if (album == "" && dash > 0) { artist = title[..dash].Trim(); title = title[(dash + 3)..].Trim(); }
        return new Track(title, artist, album, length);
    }

    /// <summary>The cover as a data URL, or null.</summary>
    public async Task<string?> Cover()
    {
        try
        {
            var media = Current is null ? null : await Current.TryGetMediaPropertiesAsync();
            if (media?.Thumbnail is null) return null;
            using var stream = await media.Thumbnail.OpenReadAsync();
            if (stream.Size is 0 or > 8_000_000) return null;
            using var reader = new DataReader(stream);
            await reader.LoadAsync((uint)stream.Size);
            var bytes = new byte[stream.Size];
            reader.ReadBytes(bytes);
            var type = bytes.Length > 3 && bytes[0] == 0x89 ? "image/png" : "image/jpeg";
            return $"data:{type};base64,{Convert.ToBase64String(bytes)}";
        }
        catch (Exception e) { Log.Write("cover: " + e.Message); return null; }
    }

    [GeneratedRegex(@"\s*[\(\[][^\)\]]*\b(official|lyrics?|lyric video|audio|visuali[sz]er|m/?v|hd|4k)\b[^\)\]]*[\)\]]", RegexOptions.IgnoreCase)]
    private static partial Regex VideoWords();
    [GeneratedRegex(@"\s*-\s*Topic$|VEVO$", RegexOptions.IgnoreCase)]
    private static partial Regex TopicWords();
}

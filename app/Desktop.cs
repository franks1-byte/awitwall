using System.Runtime.InteropServices;
using System.Text;

namespace AwitWall;

/// <summary>Puts a window between the Windows wallpaper and the desktop icons.</summary>
static class Desktop
{
    public static bool Attach(IntPtr window, Rectangle area)
    {
        var progman = FindWindow("Progman", null);
        if (progman == IntPtr.Zero) return false;
        // Asks Explorer to create the layer that it uses for wallpaper fades.
        SendMessageTimeout(progman, 0x052C, 0xD, 0x1, 0, 1000, out _);

        SetWindowLongPtr(window, GWL_STYLE, (nint)((GetWindowLongPtr(window, GWL_STYLE) & ~unchecked((long)WS_POPUP)) | WS_CHILD));
        var view = FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", null);
        var raised = (GetWindowLongPtr(progman, GWL_EXSTYLE) & WS_EX_NOREDIRECTIONBITMAP) != 0;
        IntPtr parent;

        if (raised && view != IntPtr.Zero)
        {
            // Windows 11 24H2 and later: icons and wallpaper are both children of Progman.
            SetWindowLongPtr(window, GWL_EXSTYLE, (nint)(GetWindowLongPtr(window, GWL_EXSTYLE) | WS_EX_LAYERED));
            SetLayeredWindowAttributes(window, 0, 255, LWA_ALPHA);
            parent = progman;
            if (SetParent(window, parent) == IntPtr.Zero) return false;
            Place(window, parent, area, view);
            var worker = FindWindowEx(progman, IntPtr.Zero, "WorkerW", null);
            if (worker != IntPtr.Zero) SetWindowPos(worker, window, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
        }
        else
        {
            // Earlier versions: the layer is the WorkerW right after the window that holds the icons.
            var layer = IntPtr.Zero;
            EnumWindows((top, _) =>
            {
                if (FindWindowEx(top, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero)
                    layer = FindWindowEx(IntPtr.Zero, top, "WorkerW", null);
                return true;
            }, 0);
            parent = layer != IntPtr.Zero ? layer : progman;
            if (SetParent(window, parent) == IntPtr.Zero) return false;
            Place(window, parent, area, layer != IntPtr.Zero ? IntPtr.Zero : view);
        }
        ShowWindow(window, 8); // shows it even if another program had hidden it
        Log.Write($"attached, raised={raised}, area={area}");
        return true;
    }

    static void Place(IntPtr window, IntPtr parent, Rectangle a, IntPtr after)
    {
        var p = new POINT { X = a.X, Y = a.Y };
        MapWindowPoints(IntPtr.Zero, parent, ref p, 1);
        SetWindowPos(window, after, p.X, p.Y, a.Width, a.Height, SWP_NOACTIVATE | (after == IntPtr.Zero ? SWP_NOZORDER : 0));
    }

    /// <summary>Paints the person's own wallpaper again after our windows are gone.</summary>
    public static void Repaint() => SystemParametersInfo(0x0014, 0, null, 0);

    /// <summary>True when a full-screen game or video hides the wallpaper on this screen.</summary>
    public static bool Covered(Screen s)
    {
        var w = GetForegroundWindow();
        if (w == IntPtr.Zero || !GetWindowRect(w, out var r)) return false;
        var name = new StringBuilder(64);
        GetClassName(w, name, 64);
        if (name.ToString() is "Progman" or "WorkerW" or "Shell_TrayWnd" or "XamlExplorerHostIslandWindow") return false;
        var b = s.Bounds;
        return r.Left <= b.Left && r.Top <= b.Top && r.Right >= b.Right && r.Bottom >= b.Bottom;
    }

    const int GWL_STYLE = -16, GWL_EXSTYLE = -20;
    const long WS_CHILD = 0x40000000, WS_POPUP = 0x80000000, WS_EX_LAYERED = 0x80000, WS_EX_NOREDIRECTIONBITMAP = 0x200000;
    const uint LWA_ALPHA = 2, SWP_NOSIZE = 1, SWP_NOMOVE = 2, SWP_NOZORDER = 4, SWP_NOACTIVATE = 0x10;
    [StructLayout(LayoutKind.Sequential)] struct POINT { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int Left, Top, Right, Bottom; }
    delegate bool EnumProc(IntPtr h, nint l);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string c, string? n);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string? n);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, nint l);
    [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr h, uint m, nint w, nint l, uint f, uint ms, out nint r);
    [DllImport("user32.dll")] static extern IntPtr SetParent(IntPtr c, IntPtr p);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint f);
    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern nint GetWindowLongPtr(IntPtr h, int i);
    [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] static extern nint SetWindowLongPtr(IntPtr h, int i, nint v);
    [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr h, uint k, byte a, uint f);
    [DllImport("user32.dll")] static extern int MapWindowPoints(IntPtr a, IntPtr b, ref POINT p, uint n);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int how);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool SystemParametersInfo(uint a, uint b, string? c, uint f);
}

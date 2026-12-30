namespace AwitWall;

/// <summary>The window that opens when someone starts AwitWall. Closing it leaves the wallpaper running.</summary>
sealed class StatusWindow : Form
{
    static readonly Color Yellow = Color.FromArgb(248, 231, 11), Ink = Color.FromArgb(28, 0, 255), Text1 = Color.FromArgb(24, 20, 32), Text2 = Color.FromArgb(84, 78, 96);
    readonly Label status = new(), song = new();
    readonly ComboBox style = new() { DropDownStyle = ComboBoxStyle.DropDownList };
    readonly CheckBox startup = new() { Text = "Start with Windows", AutoSize = true };
    bool filling;

    public event Action? Preview, ExitApp;
    public event Action<string>? StyleChosen;

    public StatusWindow(Icon icon, IEnumerable<string> styles)
    {
        AutoScaleDimensions = new SizeF(96, 96);
        AutoScaleMode = AutoScaleMode.Dpi;
        SuspendLayout();
        Text = "AwitWall";
        Icon = icon;
        Font = new Font("Segoe UI", 10f);
        BackColor = Color.White;
        ForeColor = Text1;
        ClientSize = new Size(440, 372);
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;

        var top = new Panel { Bounds = new Rectangle(0, 0, 440, 132), BackColor = Yellow };
        Set(status, new Rectangle(24, 22, 392, 40), new Font("Segoe UI", 17f, FontStyle.Bold), Ink, Yellow);
        Set(song, new Rectangle(26, 66, 390, 50), new Font("Segoe UI", 10.5f), Ink, Yellow);
        top.Controls.Add(status);
        top.Controls.Add(song);

        var preview = Button("Show a preview on my desktop", new Rectangle(24, 152, 392, 46), Ink, Color.White);
        preview.Click += (_, _) => Preview?.Invoke();

        var styleLabel = new Label { Text = "Style", Bounds = new Rectangle(24, 220, 80, 28), TextAlign = ContentAlignment.MiddleLeft };
        style.Bounds = new Rectangle(110, 220, 306, 28);
        style.AccessibleName = "Style";
        style.Items.AddRange(styles.ToArray<object>());
        style.SelectedIndexChanged += (_, _) => { if (!filling) StyleChosen?.Invoke((string)style.SelectedItem!); };
        startup.Location = new Point(110, 260);
        startup.CheckedChanged += (_, _) => { if (!filling) Settings.StartsWithWindows = startup.Checked; };

        var note = new Label { Text = "You can close this window. AwitWall keeps running.", Bounds = new Rectangle(24, 296, 392, 24), ForeColor = Text2 };
        var close = Button("Close window", new Rectangle(24, 324, 190, 36), Color.FromArgb(236, 234, 242), Text1);
        close.Click += (_, _) => Close();
        var exit = Button("Exit AwitWall", new Rectangle(226, 324, 190, 36), Color.FromArgb(236, 234, 242), Text1);
        exit.Click += (_, _) => ExitApp?.Invoke();

        Controls.AddRange(new Control[] { top, preview, styleLabel, style, startup, note, close, exit });
        AcceptButton = preview;
        ResumeLayout(true);
    }

    static void Set(Label l, Rectangle r, Font f, Color fore, Color back) { l.Bounds = r; l.Font = f; l.ForeColor = fore; l.BackColor = back; l.AutoEllipsis = true; l.UseMnemonic = false; }
    static Button Button(string text, Rectangle r, Color back, Color fore)
    {
        var b = new Button { Text = text, Bounds = r, BackColor = back, ForeColor = fore, FlatStyle = FlatStyle.Flat, Cursor = Cursors.Hand };
        b.FlatAppearance.BorderSize = 0;
        return b;
    }

    public void Fill(string state, string detail, string styleName)
    {
        filling = true;
        if (status.Text != state) status.Text = state;
        if (song.Text != detail) song.Text = detail;
        if (!style.DroppedDown && (string?)style.SelectedItem != styleName) style.SelectedItem = styleName;
        startup.Checked = Settings.StartsWithWindows;
        filling = false;
    }
}

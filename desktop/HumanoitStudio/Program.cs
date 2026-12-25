using System.Diagnostics;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace HumanoitStudio;

internal static class Program
{
    internal const string Title = "人偶工坊 · Humanoit Studio";
    internal const string PayloadVersion = "1.0.0";

    [STAThread]
    private static void Main()
    {
        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try { Application.SetDefaultFont(new Font("Microsoft YaHei UI", 9.5f)); } catch { }
        Application.Run(new MainForm());
    }
}

/// <summary>
/// 人偶工坊桌面壳：一个 WebView2（Edge 内核）窗口 + 内置 Node 本地服务。
/// 资源包（payload.zip）与应用自身都内嵌在单个 exe 中，首次启动时解压到
/// %LOCALAPPDATA%\HumanoitStudio\app\&lt;版本&gt;，之后直接复用。
/// </summary>
internal sealed class MainForm : Form
{
    private readonly WebView2 _web = new();
    private readonly Panel _splash = new();
    private readonly Label _status = new();
    private readonly StringBuilder _nodeErr = new();
    private Process? _node;
    private string _appRoot = "";
    private string _url = "";

    /// <summary>启动页（内联 HTML，无任何外部资源）：先显示品牌与进度文案，后台静默解压资源并拉起本地服务，就绪后直接进入工作台。</summary>
    private const string LoadingHtml = """
        <!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>人偶工坊</title><style>
        html,body{height:100%;margin:0}
        body{background:radial-gradient(1200px 600px at 50% 30%,#2a2118 0,#16130f 70%);color:#efe2cf;font-family:"Microsoft YaHei UI","PingFang SC",system-ui,sans-serif;display:flex;align-items:center;justify-content:center;overflow:hidden}
        .wrap{text-align:center;user-select:none}
        .mark{font-size:44px;letter-spacing:10px;padding-left:10px;color:#e6b877;text-shadow:0 2px 18px rgba(0,0,0,.6);font-weight:600}
        .sub{margin-top:8px;font-size:12px;letter-spacing:3px;color:#9c8c78}
        .bar{margin:34px auto 0;width:240px;height:3px;border-radius:3px;background:#2e251c;overflow:hidden;position:relative}
        .bar:after{content:"";position:absolute;left:-40%;top:0;width:40%;height:100%;border-radius:3px;background:linear-gradient(90deg,#8a5d2c,#e8b672,#8a5d2c);animation:slide 1.15s ease-in-out infinite}
        @keyframes slide{0%{left:-40%}100%{left:100%}}
        .msg{margin-top:16px;font-size:13px;letter-spacing:1px;color:#c9b79e;min-height:20px}
        .tip{margin-top:26px;font-size:11px;color:#6f6254;letter-spacing:.5px;line-height:1.7}
        </style></head><body><div class="wrap"><div class="mark">人偶工坊</div><div class="sub">HUMANOIT STUDIO</div><div class="bar"></div><div class="msg" id="msg">正在准备本地人偶工坊…</div><div class="tip">首次启动会在后台准备组件，通常只需十几秒；之后启动更快。</div></div>
        <script>window.__boot=function(t){var m=document.getElementById('msg');if(m)m.textContent=t}</script></body></html>
        """;

    public MainForm()
    {
        Text = Program.Title;
        Width = 1480;
        Height = 940;
        MinimumSize = new Size(1120, 720);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(0x16, 0x13, 0x0f);
        try
        {
            using var iconStream = Assembly.GetExecutingAssembly().GetManifestResourceStream("app.ico");
            if (iconStream != null) Icon = new Icon(iconStream);
        }
        catch { /* 使用系统默认图标 */ }
        // 自动化冒烟可请求隐藏窗口：服务、WebView2 与页面初始化均不变，只避免抢桌面焦点。
        if (Environment.GetEnvironmentVariable("HUMANOIT_HIDDEN_TEST") == "1")
        {
            ShowInTaskbar = false;
            Opacity = 0;
            StartPosition = FormStartPosition.Manual;
            Location = new Point(-32000, -32000);
        }

        _status.Dock = DockStyle.Fill;
        _status.TextAlign = ContentAlignment.MiddleCenter;
        _status.ForeColor = Color.FromArgb(0xe9, 0xdc, 0xc8);
        _status.Font = new Font("Microsoft YaHei UI", 14f, FontStyle.Bold);
        _status.Text = "正在启动人偶工坊…";
        _splash.Dock = DockStyle.Fill;
        _splash.BackColor = BackColor;
        _splash.Controls.Add(_status);

        _web.Dock = DockStyle.Fill;
        _web.Visible = false;
        _web.DefaultBackgroundColor = Color.FromArgb(0x16, 0x13, 0x0f);

        Controls.Add(_splash);
        Controls.Add(_web);

        Shown += async (_, _) => await StartAsync();
    }

    private void SetStatus(string text)
    {
        if (IsDisposed) return;
        try { _status.Text = text; } catch { }
    }

    private async Task StartAsync()
    {
        try
        {
            StartupLog("StartAsync begin");
            // 资源解压放到后台线程，同时先把 WebView2 与启动页准备好：
            // 用户双击后直接看到「人偶工坊」启动页（不再有单独的解压/控制台窗口），就绪后无缝进入工作台。
            var extractTask = Task.Run(ExtractPayload);
            await InitWebViewAsync();
            if (IsDisposed || _web.CoreWebView2 == null) return;
            StartupLog("WebView2 ready");
            _web.Visible = true;
            _splash.Visible = false;
            _web.CoreWebView2.NavigateToString(LoadingHtml);

            _appRoot = await extractTask;
            StartupLog("Payload ready: " + _appRoot);
            SetLoadingMessage("正在唤醒本地人偶服务…");
            _url = await StartNodeAsync();
            if (IsDisposed || Disposing || _web.CoreWebView2 == null)
            {
                // 用户在启动页期间关掉窗口：不要再操作已释放的 WebView2，也不能留下内嵌服务进程。
                try { if (_node != null && !_node.HasExited) _node.Kill(true); } catch { }
                return;
            }
            StartupLog("Node ready: " + _url);
            SetLoadingMessage("正在准备人偶工坊工作台…");
            _web.CoreWebView2.Navigate(_url);
            StartupLog("Navigate requested");
        }
        catch (Exception ex)
        {
            var log = "";
            lock (_nodeErr) log = _nodeErr.ToString();
            StartupLog("StartAsync failed: " + ex + (log.Length > 0 ? "\nNode stderr:\n" + Tail(log, 4000) : ""));
            if (IsDisposed || Disposing) return;
            var msg = "启动失败：\n" + ex.Message;
            if (log.Length > 0) msg += "\n\n服务日志：\n" + Tail(log, 1400);
            MessageBox.Show(this, msg, Program.Title, MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }

    private void SetLoadingMessage(string text)
    {
        try
        {
            if (_web.CoreWebView2 == null) return;
            _ = _web.CoreWebView2.ExecuteScriptAsync(
                "(function(){if(window.__boot)window.__boot(" + JsonSerializer.Serialize(text) + ")})()");
        }
        catch { }
    }

    private static string Tail(string text, int max)
    {
        return text.Length <= max ? text : text[^max..];
    }

    /// <summary>无控制台窗口的发布版排障记录：仅记录启动阶段、异常与关闭原因，不写用户数据。</summary>
    private static void StartupLog(string line)
    {
        try
        {
            var dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "HumanoitStudio");
            Directory.CreateDirectory(dir);
            File.AppendAllText(Path.Combine(dir, "startup.log"), $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss.fff}] {line}{Environment.NewLine}", Encoding.UTF8);
        }
        catch { }
    }

    /// <summary>把内嵌的 payload.zip 解压到本地应用目录；以载荷 ZIP 的 SHA-256 作戳，首次运行或载荷变化后自动重新解压。</summary>
    private static string ExtractPayload()
    {
        var baseDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "HumanoitStudio", "app", Program.PayloadVersion);
        var stamp = Path.Combine(baseDir, ".extracted");
        using var res = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip")
            ?? throw new InvalidOperationException("安装包缺少内嵌资源 payload.zip。");
        string hash;
        using (var sha = SHA256.Create()) hash = Convert.ToHexString(sha.ComputeHash(res));
        res.Position = 0;
        if (File.Exists(stamp) && File.Exists(Path.Combine(baseDir, "desktop", "server.mjs")) &&
            File.ReadAllText(stamp).Trim() == hash)
            return baseDir;

        Directory.CreateDirectory(Path.GetDirectoryName(baseDir)!);
        if (Directory.Exists(baseDir))
        {
            try { Directory.Delete(baseDir, true); }
            catch
            {
                // 例如用户连点两次 exe、上一份实例仍占用文件：换一个带载荷哈希的目录，互不影响。
                baseDir += "-" + hash[..8];
                if (Directory.Exists(baseDir)) Directory.Delete(baseDir, true);
            }
        }
        Directory.CreateDirectory(baseDir);
        using (var zip = new ZipArchive(res, ZipArchiveMode.Read))
        {
            zip.ExtractToDirectory(baseDir, true);
        }
        File.WriteAllText(stamp, hash);
        return baseDir;
    }

    /// <summary>启动随 exe 解压出来的 node.exe 运行 desktop/server.mjs，并等待它输出就绪握手。</summary>
    private async Task<string> StartNodeAsync()
    {
        var nodeExe = Path.Combine(_appRoot, "node", "node.exe");
        var server = Path.Combine(_appRoot, "desktop", "server.mjs");
        if (!File.Exists(nodeExe)) throw new InvalidOperationException("缺少 node.exe：" + nodeExe);
        if (!File.Exists(server)) throw new InvalidOperationException("缺少服务脚本：" + server);

        var psi = new ProcessStartInfo(nodeExe)
        {
            WorkingDirectory = _appRoot,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        };
        psi.ArgumentList.Add(server);
        psi.Environment["PORT"] = "0";
        psi.Environment["HUMANOIT_DESKTOP"] = "1";
        psi.Environment["HUMANOIT_PARENT_PID"] = Environment.ProcessId.ToString();

        var proc = new Process { StartInfo = psi, EnableRaisingEvents = true };
        var ready = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
        proc.OutputDataReceived += (_, e) =>
        {
            if (e.Data == null) return;
            const string marker = "HUMANOIT_READY ";
            if (!e.Data.StartsWith(marker, StringComparison.Ordinal)) return;
            try
            {
                using var doc = JsonDocument.Parse(e.Data[marker.Length..]);
                var port = doc.RootElement.GetProperty("port").GetInt32();
                ready.TrySetResult($"http://127.0.0.1:{port}/studio.html");
            }
            catch (Exception ex) { ready.TrySetException(ex); }
        };
        proc.ErrorDataReceived += (_, e) =>
        {
            if (e.Data == null) return;
            lock (_nodeErr) { if (_nodeErr.Length < 20000) _nodeErr.AppendLine(e.Data); }
        };

        if (!proc.Start()) throw new InvalidOperationException("无法启动本地人偶服务。");
        _node = proc;
        proc.BeginOutputReadLine();
        proc.BeginErrorReadLine();

        var exited = proc.WaitForExitAsync();
        var done = await Task.WhenAny(ready.Task, exited, Task.Delay(60000));
        if (done == ready.Task) return await ready.Task;
        if (done == exited) throw new InvalidOperationException($"本地人偶服务提前退出（退出码 {proc.ExitCode}）。");
        throw new TimeoutException("本地人偶服务启动超时（60 秒）。");
    }

    private async Task InitWebViewAsync()
    {
        var dataDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "HumanoitStudio", "WebView2");
        Directory.CreateDirectory(dataDir);

        CoreWebView2Environment env;
        try
        {
            env = await CoreWebView2Environment.CreateAsync(null, dataDir);
        }
        catch (Exception ex)
        {
            throw new InvalidOperationException(
                "无法初始化 Microsoft Edge WebView2 内核。请确认系统已安装 WebView2 Runtime（Windows 11 自带，Windows 10 可从微软官网安装 Evergreen Runtime）。\n" + ex.Message, ex);
        }
        await _web.EnsureCoreWebView2Async(env);
        var core = _web.CoreWebView2 ?? throw new InvalidOperationException("WebView2 初始化失败。");
        var s = core.Settings;
        s.AreDefaultContextMenusEnabled = true;
        s.IsStatusBarEnabled = false;
        s.IsZoomControlEnabled = false;
        s.AreBrowserAcceleratorKeysEnabled = true;
        s.IsPasswordAutosaveEnabled = false;
        s.IsGeneralAutofillEnabled = false;
        s.IsSwipeNavigationEnabled = false;

        core.DownloadStarting += OnDownloadStarting;
        core.WebMessageReceived += OnWebMessageReceived;
        core.ProcessFailed += (_, e) => StartupLog("WebView2 ProcessFailed: " + e.ProcessFailedKind + " reason=" + e.Reason);
        core.NewWindowRequested += (_, e) =>
        {
            e.Handled = true;
            try { Process.Start(new ProcessStartInfo(e.Uri) { UseShellExecute = true }); } catch { }
        };
        core.PermissionRequested += (_, e) =>
        {
            try
            {
                // 导航到工作台之前 _url 还是空的，这里按事件发生时的地址动态取 origin。
                if (!string.IsNullOrEmpty(_url) &&
                    e.Uri.StartsWith(new Uri(_url).GetLeftPart(UriPartial.Authority), StringComparison.OrdinalIgnoreCase) &&
                    e.PermissionKind == CoreWebView2PermissionKind.Microphone)
                    e.State = CoreWebView2PermissionState.Allow;
            }
            catch { }
        };
    }

    /// <summary>导出的 PNG / WebM 自动保存到「文档\人偶工坊导出」，保存完成后在页面里弹出提示。</summary>
    private void OnDownloadStarting(object? sender, CoreWebView2DownloadStartingEventArgs e)
    {
        try
        {
            var raw = "";
            try { raw = Path.GetFileName(e.ResultFilePath ?? ""); } catch { }
            var target = UniqueExportPath(raw);
            e.ResultFilePath = target;
            e.Handled = true;
            var operation = e.DownloadOperation;
            if (operation != null)
            {
                operation.StateChanged += (_, _) =>
                {
                    if (operation.State == CoreWebView2DownloadState.Completed) NotifySaved(target);
                };
            }
        }
        catch { /* 下载失败时 WebView2 会保持默认提示 */ }
    }

    /// <summary>工作台通过 window.chrome.webview.postMessage({type:'save', name, mime, base64}) 交付导出文件（PNG / WebM）。</summary>
    private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        try
        {
            using var doc = JsonDocument.Parse(e.WebMessageAsJson);
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object) return;
            if (!root.TryGetProperty("type", out var type) || type.GetString() != "save") return;
            var name = root.TryGetProperty("name", out var n) ? (n.GetString() ?? "") : "";
            var b64 = root.TryGetProperty("base64", out var b) ? (b.GetString() ?? "") : "";
            if (b64.Length == 0) return;
            var bytes = Convert.FromBase64String(b64);
            var target = UniqueExportPath(name);
            File.WriteAllBytes(target, bytes);
            NotifySaved(target);
        }
        catch (Exception ex)
        {
            try
            {
                var json = JsonSerializer.Serialize("保存失败：" + ex.Message);
                _ = _web.CoreWebView2.ExecuteScriptAsync(
                    "(function(){var t=document.getElementById('toast');if(t){t.textContent=" + json +
                    ";t.classList.add('show');setTimeout(function(){t.classList.remove('show')},6000)}})()");
            }
            catch { }
        }
    }

    private static string UniqueExportPath(string raw)
    {
        var dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "人偶工坊导出");
        Directory.CreateDirectory(dir);
        raw = Path.GetFileName(raw ?? "");
        if (string.IsNullOrWhiteSpace(raw)) raw = "人偶工坊导出";
        var name = string.Concat(raw.Split(Path.GetInvalidFileNameChars(), StringSplitOptions.RemoveEmptyEntries)).Trim();
        if (name.Length == 0) name = "人偶工坊导出";
        var target = Path.Combine(dir, name);
        var stem = Path.GetFileNameWithoutExtension(name);
        var ext = Path.GetExtension(name);
        for (var i = 1; File.Exists(target); i++) target = Path.Combine(dir, $"{stem} ({i}){ext}");
        return target;
    }

    private void NotifySaved(string path)
    {
        try
        {
            var json = JsonSerializer.Serialize("已保存到：" + path);
            var script = "(function(){var t=document.getElementById('toast');if(t){t.textContent=" + json +
                ";t.classList.add('show');setTimeout(function(){t.classList.remove('show')},6000)}})()";
            _ = _web.CoreWebView2.ExecuteScriptAsync(script);
        }
        catch { }
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        StartupLog("FormClosing: " + e.CloseReason);
        try { if (_node != null && !_node.HasExited) _node.Kill(true); } catch { }
        base.OnFormClosing(e);
    }
}

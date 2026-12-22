using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("MYCALC 580X EDU")]
[assembly: AssemblyDescription("May tinh khoa hoc hoc sinh MYCALC")]
[assembly: AssemblyProduct("MYCALC")]
[assembly: AssemblyVersion("1.3.1.0")]
[assembly: AssemblyFileVersion("1.3.1.0")]

namespace MyCalcApp
{
    internal static class Program
    {
        private static readonly Dictionary<string, string> MimeTypes = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            { ".html", "text/html; charset=utf-8" },
            { ".css", "text/css; charset=utf-8" },
            { ".js", "application/javascript; charset=utf-8" },
            { ".json", "application/json; charset=utf-8" },
            { ".webmanifest", "application/manifest+json; charset=utf-8" },
            { ".svg", "image/svg+xml" },
            { ".png", "image/png" },
            { ".ico", "image/x-icon" }
        };

        [STAThread]
        private static void Main()
        {
            Application.EnableVisualStyles();
            try
            {
                string appDataRoot = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "MYCALC"
                );
                string wwwDir = Path.Combine(appDataRoot, "www");
                string profileDir = Path.Combine(appDataRoot, "profile");

                ExtractEmbeddedWww(wwwDir);

                int port = FindFreePort();
                string baseUrl = "http://127.0.0.1:" + port + "/";

                using (var listener = new HttpListener())
                {
                    listener.Prefixes.Add(baseUrl);
                    listener.Start();

                    var stopEvent = new ManualResetEventSlim(false);
                    var serverThread = new Thread(() => ServeLoop(listener, wwwDir, stopEvent))
                    {
                        IsBackground = true
                    };
                    serverThread.Start();

                    string browserPath = FindChromiumBrowser();
                    if (!string.IsNullOrEmpty(browserPath))
                    {
                        Directory.CreateDirectory(profileDir);
                        var psi = new ProcessStartInfo
                        {
                            FileName = browserPath,
                            Arguments = string.Format(
                                "--app=\"{0}\" --window-size=430,820 --user-data-dir=\"{1}\" --no-first-run --no-default-browser-check --disable-features=TranslateUI",
                                baseUrl,
                                profileDir
                            ),
                            UseShellExecute = false
                        };

                        using (Process proc = Process.Start(psi))
                        {
                            if (proc != null)
                            {
                                proc.WaitForExit();
                            }
                        }
                    }
                    else
                    {
                        // Fallback: open in default browser and keep server alive via lightweight tray/dialog
                        Process.Start(new ProcessStartInfo(baseUrl) { UseShellExecute = true });
                        MessageBox.Show(
                            "MYCALC đang chạy tại " + baseUrl + "\nNhấn OK khi bạn muốn đóng MYCALC.",
                            "MYCALC 580X EDU",
                            MessageBoxButtons.OK,
                            MessageBoxIcon.Information
                        );
                    }

                    stopEvent.Set();
                    try { listener.Stop(); } catch { }
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Không thể khởi chạy MYCALC:\n" + ex.Message,
                    "MYCALC — Lỗi khởi chạy",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }

        private static void ExtractEmbeddedWww(string targetDir)
        {
            Assembly asm = Assembly.GetExecutingAssembly();
            using (Stream stream = asm.GetManifestResourceStream("mycalc_www.zip"))
            {
                if (stream == null)
                {
                    // Fallback: check sibling www directory
                    string localWww = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "www");
                    if (Directory.Exists(localWww))
                    {
                        CopyDirectory(localWww, targetDir);
                        return;
                    }
                    throw new FileNotFoundException("Không tìm thấy dữ liệu ứng dụng (mycalc_www.zip).");
                }

                if (Directory.Exists(targetDir))
                {
                    try { Directory.Delete(targetDir, true); } catch { }
                }
                Directory.CreateDirectory(targetDir);

                using (var archive = new ZipArchive(stream, ZipArchiveMode.Read))
                {
                    foreach (ZipArchiveEntry entry in archive.Entries)
                    {
                        string destPath = Path.GetFullPath(Path.Combine(targetDir, entry.FullName));
                        if (!destPath.StartsWith(Path.GetFullPath(targetDir), StringComparison.OrdinalIgnoreCase))
                            continue;
                        if (string.IsNullOrEmpty(entry.Name))
                        {
                            Directory.CreateDirectory(destPath);
                        }
                        else
                        {
                            Directory.CreateDirectory(Path.GetDirectoryName(destPath));
                            entry.ExtractToFile(destPath, true);
                        }
                    }
                }
            }
        }

        private static void CopyDirectory(string src, string dst)
        {
            Directory.CreateDirectory(dst);
            foreach (string file in Directory.GetFiles(src))
                File.Copy(file, Path.Combine(dst, Path.GetFileName(file)), true);
            foreach (string dir in Directory.GetDirectories(src))
                CopyDirectory(dir, Path.Combine(dst, Path.GetFileName(dir)));
        }

        private static int FindFreePort()
        {
            var tcp = new TcpListener(IPAddress.Loopback, 0);
            tcp.Start();
            int port = ((IPEndPoint)tcp.LocalEndpoint).Port;
            tcp.Stop();
            return port;
        }

        private static string FindChromiumBrowser()
        {
            string[] candidates =
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Google\Chrome\Application\chrome.exe")
            };
            foreach (string p in candidates)
            {
                if (!string.IsNullOrEmpty(p) && File.Exists(p)) return p;
            }
            return null;
        }

        private static void ServeLoop(HttpListener listener, string wwwRoot, ManualResetEventSlim stopEvent)
        {
            string rootFull = Path.GetFullPath(wwwRoot);
            while (!stopEvent.IsSet && listener.IsListening)
            {
                HttpListenerContext ctx;
                try
                {
                    ctx = listener.GetContext();
                }
                catch
                {
                    break;
                }

                try
                {
                    string reqPath = ctx.Request.Url.AbsolutePath;
                    if (string.IsNullOrEmpty(reqPath) || reqPath == "/") reqPath = "/index.html";
                    string rel = reqPath.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
                    string fullPath = Path.GetFullPath(Path.Combine(rootFull, rel));

                    if (!fullPath.StartsWith(rootFull, StringComparison.OrdinalIgnoreCase) || !File.Exists(fullPath))
                    {
                        ctx.Response.StatusCode = 404;
                        byte[] notFound = Encoding.UTF8.GetBytes("Not Found");
                        ctx.Response.OutputStream.Write(notFound, 0, notFound.Length);
                        ctx.Response.Close();
                        continue;
                    }

                    string ext = Path.GetExtension(fullPath);
                    string mime;
                    ctx.Response.ContentType = MimeTypes.TryGetValue(ext, out mime) ? mime : "application/octet-stream";
                    ctx.Response.Headers.Add("Cache-Control", "no-cache");

                    byte[] data = File.ReadAllBytes(fullPath);
                    ctx.Response.ContentLength64 = data.Length;
                    ctx.Response.OutputStream.Write(data, 0, data.Length);
                    ctx.Response.Close();
                }
                catch
                {
                    try { ctx.Response.Close(); } catch { }
                }
            }
        }
    }
}

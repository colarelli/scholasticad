// Windows classroom launcher, built with the .NET Framework compiler.
using System;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Diagnostics;
using System.Collections.Generic;
using System.Security.Cryptography;

class Aula {
    static readonly Dictionary<string,string> files = new Dictionary<string,string>();
    static string host;

    static void CheckKit() {
        var root = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "lab");
        using (var manifest = new StreamReader(typeof(Aula).Assembly.GetManifestResourceStream("files")))
        using (var hash = SHA256.Create()) {
            string row;
            while ((row = manifest.ReadLine()) != null) {
                var name = row.Substring(65);
                var path = Path.Combine(root, name);
                using (var input = File.OpenRead(path)) {
                    var digest = BitConverter.ToString(hash.ComputeHash(input)).Replace("-", "");
                    if (digest != row.Substring(0, 64)) throw new IOException("File alterato / changed: " + name);
                }
                files.Add("/" + name, path);
            }
        }
    }

    static string Mime(string path) {
        switch (Path.GetExtension(path)) {
            case ".html": return "text/html; charset=utf-8";
            case ".js": case ".mjs": return "text/javascript; charset=utf-8";
            case ".css": return "text/css; charset=utf-8";
            case ".json": return "application/json";
            case ".png": return "image/png";
            case ".ttf": return "font/ttf";
            case ".wasm": return "application/wasm";
            default: return "application/octet-stream";
        }
    }

    static void Reply(Stream stream, string status, string type, long length) {
        var headers = Encoding.ASCII.GetBytes("HTTP/1.1 " + status + "\r\nConnection: close\r\n" +
            "Cache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n" +
            "Cross-Origin-Resource-Policy: same-origin\r\n" +
            "Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; " +
            "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; " +
            "connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'\r\n" +
            "Content-Type: " + type + "\r\nContent-Length: " + length + "\r\n\r\n");
        stream.Write(headers, 0, headers.Length);
    }

    static void Serve(object client) {
        using (var socket = (TcpClient)client) {
            try {
                socket.ReceiveTimeout = 5000;
                socket.SendTimeout = 30000;
                using (var stream = socket.GetStream()) {
                    var bytes = new byte[16384];
                    int size = 0, read;
                    string header;
                    do {
                        read = stream.Read(bytes, size, bytes.Length - size);
                        if (read == 0) return;
                        size += read;
                        header = Encoding.ASCII.GetString(bytes, 0, size);
                    } while (!header.Contains("\r\n\r\n"));
                    var lines = header.Substring(0, header.IndexOf("\r\n\r\n", StringComparison.Ordinal))
                        .Split(new string[] {"\r\n"}, StringSplitOptions.None);
                    var request = lines[0].Split(' ');
                    bool local = false;
                    foreach (var line in lines) {
                        if (!line.StartsWith("Host:", StringComparison.OrdinalIgnoreCase)) continue;
                        if (local || line.Substring(5).Trim() != host) return;
                        local = true;
                    }
                    if (!local || request.Length != 3 || (request[0] != "GET" && request[0] != "HEAD")) {
                        Reply(stream, "403 Forbidden", "text/plain", 0);
                        return;
                    }
                    string name = request[1].Split('?')[0], file;
                    if (name == "/") name = "/index.html";
                    // No filesystem paths supplied by the browser.
                    if (!files.TryGetValue(name, out file)) {
                        Reply(stream, "404 Not Found", "text/plain", 0);
                        return;
                    }
                    using (var content = File.OpenRead(file)) {
                        Reply(stream, "200 OK", Mime(file), content.Length);
                        if (request[0] == "GET") content.CopyTo(stream);
                    }
                }
            } catch (IOException) {
                // A browser may cancel a request, for example when stopping inference.
            } catch (SocketException) {}
        }
    }

    static int Main(string[] args) {
        bool manual = Array.IndexOf(args, "--no-browser") >= 0;
        var server = new TcpListener(IPAddress.Loopback, 0);
        try {
            Console.WriteLine("ScholastiCAD | Bassorilievo AI | Verifica dei file / Checking files...");
            CheckKit();
            server.Start();
            host = server.LocalEndpoint.ToString();
            var url = "http://" + host + "/";
            Console.WriteLine(url);
            Console.WriteLine("Tieni aperta questa finestra. Chiudila a fine lezione.");
            Console.WriteLine("Keep this window open. Close it when finished.");
            if (!manual) {
                try { Process.Start(new ProcessStartInfo(url) {UseShellExecute = true}); }
                catch (System.ComponentModel.Win32Exception) { Console.WriteLine("Apri il link nel browser / Open the link in your browser."); }
            }
            while (true) ThreadPool.QueueUserWorkItem(Serve, server.AcceptTcpClient());
        } catch (Exception error) {
            Console.Error.WriteLine(error.Message);
            Console.Error.WriteLine("Estrai di nuovo il kit completo / Extract the complete kit again.");
            if (!manual) Console.ReadLine();
            return 1;
        } finally { server.Stop(); }
    }
}

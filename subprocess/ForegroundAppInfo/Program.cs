using System;
using System.Diagnostics;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Windows.Automation;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Threading;

internal static class NativeMethods
{
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);

    [DllImport("user32.dll")]
    public static extern int GetWindowTextLength(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out int lpdwProcessId);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool EnumChildWindows(IntPtr hWndParent, EnumWindowsProc lpEnumFunc, IntPtr lParam);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);

    [DllImport("dwmapi.dll")]
    public static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out int pvAttribute, int cbAttribute);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

    // Keyboard hook / message loop
    public const int WH_KEYBOARD_LL = 13;
    public const int WM_KEYDOWN = 0x0100;
    public const int WM_KEYUP = 0x0101;
    public const int WM_SYSKEYDOWN = 0x0104;
    public const int WM_SYSKEYUP = 0x0105;
    public const int VK_RCONTROL = 0xA3;

    public delegate IntPtr LowLevelKeyboardProc(int nCode, IntPtr wParam, IntPtr lParam);

    [StructLayout(LayoutKind.Sequential)]
    public struct KBDLLHOOKSTRUCT
    {
        public uint vkCode;
        public uint scanCode;
        public uint flags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct POINT { public int x; public int y; }

    [StructLayout(LayoutKind.Sequential)]
    public struct MSG
    {
        public IntPtr hwnd;
        public uint message;
        public IntPtr wParam;
        public IntPtr lParam;
        public uint time;
        public POINT pt;
    }

    [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    public static extern IntPtr SetWindowsHookEx(int idHook, LowLevelKeyboardProc lpfn, IntPtr hMod, uint dwThreadId);

    [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    public static extern bool UnhookWindowsHookEx(IntPtr hhk);

    [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    public static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    public static extern IntPtr GetModuleHandle(string? lpModuleName);

    [DllImport("user32.dll")]
    public static extern int GetMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);

    [DllImport("user32.dll")]
    public static extern bool TranslateMessage([In] ref MSG lpMsg);

    [DllImport("user32.dll")]
    public static extern IntPtr DispatchMessage([In] ref MSG lpMsg);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool PostThreadMessage(uint idThread, uint Msg, UIntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll")]
    public static extern uint GetCurrentThreadId();
}

public class WindowCandidate
{
    public IntPtr Handle { get; set; }
    public string ProcessName { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public int ProcessId { get; set; }
}

public class ForegroundInfo
{
    public string appName { get; set; } = string.Empty;
    public string windowTitle { get; set; } = string.Empty;
    public string appIcon { get; set; } = string.Empty;
    public string textContent { get; set; } = string.Empty;
    public string source { get; set; } = "native";
    public List<string>? candidates { get; set; }
}

public class Program
{
    public static int Main(string[] args)
    {
        try
        {
            if (args != null && args.Length > 0 && string.Equals(args[0], "keyboard-monitor", StringComparison.OrdinalIgnoreCase))
            {
                return KeyboardMonitorMode.Run(args);
            }

            Console.Error.WriteLine("ForegroundAppInfo: native helper running");
            var hwnd = NativeMethods.GetForegroundWindow();
            if (hwnd == IntPtr.Zero)
            {
                WriteJson(new ForegroundInfo());
                return 0;
            }

            var title = GetWindowTitle(hwnd);
            var (pid, procName) = GetWindowProcess(hwnd);

            // Resolve UWP windows hosted by ApplicationFrameHost/ApplicationFrameWindow
            var className = GetClassName(hwnd);
            if (string.Equals(procName, "ApplicationFrameHost", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(className, "ApplicationFrameWindow", StringComparison.OrdinalIgnoreCase))
            {
                var child = FindUwpChildWindow(hwnd, pid);
                if (child != IntPtr.Zero)
                {
                    var childInfo = GetWindowProcess(child);
                    if (childInfo.pid != 0 && !string.IsNullOrEmpty(childInfo.procName))
                    {
                        pid = childInfo.pid;
                        procName = childInfo.procName;
                        // Prefer root title if child has no title
                        var childTitle = GetWindowTitle(child);
                        if (!string.IsNullOrWhiteSpace(childTitle))
                        {
                            title = childTitle;
                        }
                        hwnd = child;
                    }
                }
            }

            // Host process list to skip
            var hostNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                "ApplicationFrameHost","ShellExperienceHost","TextInputHost","SearchHost","SystemSettings","StartMenuExperienceHost","electron"
            };

            // Parse optional --skip <procName> and --skip-pid <pid>
            int skipPid = 0;
            for (int i = 0; i < args.Length; i++)
            {
                if (string.Equals(args[i], "--skip", StringComparison.OrdinalIgnoreCase) && i + 1 < args.Length)
                {
                    var name = args[i + 1]?.Trim();
                    if (!string.IsNullOrEmpty(name)) hostNames.Add(name);
                    i++;
                }
                else if (string.Equals(args[i], "--skip-pid", StringComparison.OrdinalIgnoreCase) && i + 1 < args.Length)
                {
                    if (int.TryParse(args[i + 1], out var sp)) skipPid = sp;
                    i++;
                }
            }

            // Get all window candidates and select best one
            var tried = new List<string>();
            tried.Add($"{procName}:{title}");
            Console.Error.WriteLine($"Starting with window: {procName}:{title}");

            // If the foreground window is a host process, find the best alternative
            if (string.IsNullOrEmpty(procName) || hostNames.Contains(procName) || pid == skipPid || string.IsNullOrWhiteSpace(title))
            {
                var allCandidates = GetAllWindowCandidates(hostNames, skipPid);
                Console.Error.WriteLine($"Found {allCandidates.Count} non-host window candidates");
                
                foreach (var candidate in allCandidates)
                {
                    Console.Error.WriteLine($"Candidate: {candidate.ProcessName}:{candidate.Title}");
                    tried.Add($"{candidate.ProcessName}:{candidate.Title}");
                }

                // Select the best candidate (first non-host process)
                var bestCandidate = allCandidates.FirstOrDefault();
                if (bestCandidate != null)
                {
                    hwnd = bestCandidate.Handle;
                    title = bestCandidate.Title;
                    pid = bestCandidate.ProcessId;
                    procName = bestCandidate.ProcessName;
                    Console.Error.WriteLine($"Selected window: {procName}:{title}");
                }
            }

            string text = ExtractTextViaUIAutomation(hwnd);

            // Try to extract app icon
            string appIconBase64 = string.Empty;
            try
            {
                using var p = Process.GetProcessById(pid);
                string exePath = string.Empty;
                try { exePath = p.MainModule?.FileName ?? string.Empty; } catch { exePath = string.Empty; }
                if (string.IsNullOrWhiteSpace(exePath))
                {
                    try
                    {
                        exePath = GetExecutablePathFromHandle(p.Handle) ?? string.Empty;
                    }
                    catch { exePath = string.Empty; }
                }
                if (!string.IsNullOrWhiteSpace(exePath) && File.Exists(exePath))
                {
                    using Icon? icon = Icon.ExtractAssociatedIcon(exePath);
                    if (icon != null)
                    {
                        using var bmp = new Bitmap(icon.ToBitmap(), new Size(64, 64));
                        using var ms = new MemoryStream();
                        bmp.Save(ms, ImageFormat.Png);
                        appIconBase64 = Convert.ToBase64String(ms.ToArray());
                    }
                }
            }
            catch { }

            var info = new ForegroundInfo
            {
                appName = procName ?? string.Empty,
                windowTitle = title ?? string.Empty,
                appIcon = appIconBase64,
                textContent = text?.Trim() ?? string.Empty,
                source = "native",
                candidates = tried
            };

            WriteJson(info);
            return 0;
        }
        catch
        {
            WriteJson(new ForegroundInfo());
            return 0;
        }
    }

    private static bool IsCloaked(IntPtr hWnd)
    {
        try
        {
            const int DWMWA_CLOAKED = 14;
            int cloaked;
            var res = NativeMethods.DwmGetWindowAttribute(hWnd, DWMWA_CLOAKED, out cloaked, sizeof(int));
            if (res == 0) return cloaked != 0;
        }
        catch { }
        return false;
    }

    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern bool QueryFullProcessImageName(IntPtr hProcess, int dwFlags, StringBuilder lpExeName, ref int lpdwSize);

    private static string? GetExecutablePathFromHandle(IntPtr handle)
    {
        try
        {
            int size = 260;
            var sb = new StringBuilder(size);
            if (QueryFullProcessImageName(handle, 0, sb, ref size))
            {
                return sb.ToString();
            }
        }
        catch { }
        return null;
    }

    private static void WriteJson(ForegroundInfo info)
    {
        var json = JsonSerializer.Serialize(info, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase });
        Console.OutputEncoding = Encoding.UTF8;
        Console.WriteLine(json);
    }

    private static string GetWindowTitle(IntPtr hWnd)
    {
        int length = NativeMethods.GetWindowTextLength(hWnd);
        var builder = new StringBuilder(length + 1);
        NativeMethods.GetWindowText(hWnd, builder, builder.Capacity);
        return builder.ToString();
    }

    private static (int pid, string procName) GetWindowProcess(IntPtr hWnd)
    {
        try
        {
            NativeMethods.GetWindowThreadProcessId(hWnd, out int pid);
            if (pid == 0) return (0, string.Empty);
            using var proc = Process.GetProcessById(pid);
            return (pid, proc.ProcessName);
        }
        catch
        {
            return (0, string.Empty);
        }
    }

    private static string GetClassName(IntPtr hWnd)
    {
        var sb = new StringBuilder(256);
        NativeMethods.GetClassName(hWnd, sb, sb.Capacity);
        return sb.ToString();
    }

    private static IntPtr FindUwpChildWindow(IntPtr root, int hostPid)
    {
        var candidates = new List<IntPtr>();
        NativeMethods.EnumChildWindows(root, (h, l) =>
        {
            try
            {
                if (!NativeMethods.IsWindowVisible(h)) return true;
                NativeMethods.GetWindowThreadProcessId(h, out int pid);
                if (pid != 0 && pid != hostPid)
                {
                    candidates.Add(h);
                }
            }
            catch { }
            return true;
        }, IntPtr.Zero);

        // Prefer known UWP content classes
        foreach (var c in candidates)
        {
            var cls = GetClassName(c);
            if (string.Equals(cls, "Windows.UI.Core.CoreWindow", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(cls, "Windows.UI.Composition.DesktopWindowContentBridge", StringComparison.OrdinalIgnoreCase))
            {
                return c;
            }
        }

        return candidates.Count > 0 ? candidates[0] : IntPtr.Zero;
    }

    private static string ExtractTextViaUIAutomation(IntPtr hWnd)
    {
        try
        {
            var element = AutomationElement.FromHandle(hWnd);
            if (element == null) return string.Empty;

            // TextPattern
            if (element.TryGetCurrentPattern(TextPattern.Pattern, out var tpObj) && tpObj is TextPattern tp)
            {
                var range = tp.DocumentRange;
                if (range != null)
                {
                    return range.GetText(-1);
                }
            }

            // ValuePattern
            if (element.TryGetCurrentPattern(ValuePattern.Pattern, out var vpObj) && vpObj is ValuePattern vp)
            {
                return vp.Current.Value ?? string.Empty;
            }
        }
        catch { }

        return string.Empty;
    }

    private static List<WindowCandidate> GetAllWindowCandidates(HashSet<string> hostNames, int skipPid)
    {
        var candidates = new List<WindowCandidate>();
        
        NativeMethods.EnumWindows((hWnd, lParam) =>
        {
            try
            {
                if (!NativeMethods.IsWindowVisible(hWnd) || IsCloaked(hWnd))
                    return true;

                var title = GetWindowTitle(hWnd);
                if (string.IsNullOrWhiteSpace(title))
                    return true;

                var (pid, procName) = GetWindowProcess(hWnd);
                if (pid == 0 || string.IsNullOrWhiteSpace(procName))
                    return true;

                if (pid == skipPid)
                    return true;

                // Only include non-host processes with meaningful titles
                if (!hostNames.Contains(procName))
                {
                    candidates.Add(new WindowCandidate
                    {
                        Handle = hWnd,
                        ProcessName = procName,
                        Title = title,
                        ProcessId = pid
                    });
                }
            }
            catch { }
            return true; // Continue enumeration
        }, IntPtr.Zero);

        return candidates;
    }
}

internal static class KeyboardMonitorMode
{
    private static volatile bool _running = false;
    private static IntPtr _hook = IntPtr.Zero;
    private static NativeMethods.LowLevelKeyboardProc? _proc;
    private static uint _hookThreadId;
    private static HashSet<int> _downVk = new HashSet<int>();

    private class ShortcutCfg
    {
        public string action { get; set; } = string.Empty;
        public List<int> keyCodes { get; set; } = new List<int>();
        public bool requiresCmd { get; set; }
        public bool requiresShift { get; set; }
        public bool requiresFn { get; set; }
    }

    private static List<ShortcutCfg> _shortcuts = new List<ShortcutCfg>();

    public static int Run(string[]? args = null)
    {
        Console.OutputEncoding = Encoding.UTF8;
        Console.WriteLine("{\"status\":\"started\",\"message\":\"Keyboard monitoring started\"}");
        Console.Out.Flush();

        _running = true;

        // Optional: receive base64-encoded shortcuts config from args
        try
        {
            if (args != null)
            {
                for (int i = 0; i < args.Length; i++)
                {
                    if (string.Equals(args[i], "--config-b64", StringComparison.OrdinalIgnoreCase) && i + 1 < args.Length)
                    {
                        var b64 = args[i + 1] ?? string.Empty;
                        try
                        {
                            var json = Encoding.UTF8.GetString(Convert.FromBase64String(b64));
                            var list = System.Text.Json.JsonSerializer.Deserialize<List<ShortcutCfg>>(json);
                            if (list != null) _shortcuts = list;
                        }
                        catch { }
                        i++;
                    }
                }
            }
        }
        catch { }

        var hookThread = new Thread(HookThreadProc) { IsBackground = true };
        try { hookThread.SetApartmentState(ApartmentState.STA); } catch { }
        hookThread.Start();

        // Listen for stop on stdin (non-blocking of hook thread)
        while (true)
        {
            var line = Console.ReadLine();
            if (!_running) break;
            if (line != null && line.Trim().Equals("stop", StringComparison.OrdinalIgnoreCase))
            {
                _running = false;
                try
                {
                    NativeMethods.PostThreadMessage(_hookThreadId, 0x0012 /* WM_QUIT */, UIntPtr.Zero, IntPtr.Zero);
                }
                catch { }
                break;
            }
            Thread.Sleep(50);
        }

        // Wait a moment to allow hook thread to exit and unhook
        Thread.Sleep(100);
        Console.WriteLine("{\"status\":\"stopped\",\"message\":\"Keyboard monitoring stopped\"}");
        Console.Out.Flush();
        return 0;
    }

    private static void HookThreadProc()
    {
        _hookThreadId = NativeMethods.GetCurrentThreadId();
        _proc = HookCallback; // keep delegate alive
        var module = Process.GetCurrentProcess().MainModule;
        var hMod = module != null ? NativeMethods.GetModuleHandle(module.ModuleName) : IntPtr.Zero;
        _hook = NativeMethods.SetWindowsHookEx(NativeMethods.WH_KEYBOARD_LL, _proc, hMod, 0);

        // Message loop
        NativeMethods.MSG msg;
        while (_running && NativeMethods.GetMessage(out msg, IntPtr.Zero, 0, 0) != 0)
        {
            NativeMethods.TranslateMessage(ref msg);
            NativeMethods.DispatchMessage(ref msg);
        }

        // Cleanup
        try
        {
            if (_hook != IntPtr.Zero)
            {
                NativeMethods.UnhookWindowsHookEx(_hook);
                _hook = IntPtr.Zero;
            }
        }
        catch { }
    }

    private static IntPtr HookCallback(int nCode, IntPtr wParam, IntPtr lParam)
    {
        try
        {
            if (nCode >= 0 && _running)
            {
                int msg = wParam.ToInt32();
                if (msg == NativeMethods.WM_KEYDOWN || msg == NativeMethods.WM_SYSKEYDOWN || msg == NativeMethods.WM_KEYUP || msg == NativeMethods.WM_SYSKEYUP)
                {
                    var ks = Marshal.PtrToStructure<NativeMethods.KBDLLHOOKSTRUCT>(lParam);
                    bool isDownEvent = (msg == NativeMethods.WM_KEYDOWN || msg == NativeMethods.WM_SYSKEYDOWN);
                    bool isUpEvent = !isDownEvent;
                    int vk = unchecked((int)ks.vkCode);
                    long ts = DateTimeOffset.Now.ToUnixTimeMilliseconds();

                    // If no config provided, fall back to Right Ctrl for toggle-sidebar-or-record
                    if (_shortcuts == null || _shortcuts.Count == 0)
                    {
                        if (vk == NativeMethods.VK_RCONTROL)
                        {
                            if (isDownEvent)
                            {
                                if (!_downVk.Contains(vk))
                                {
                                    _downVk.Add(vk);
                                    var json = $"{{\"action\":\"toggle-sidebar-or-record\",\"state\":\"keydown\",\"keyCode\":{vk},\"timestamp\":{ts}}}";
                                    Console.WriteLine(json);
                                    Console.Out.Flush();
                                }
                            }
                            else if (isUpEvent)
                            {
                                if (_downVk.Contains(vk))
                                {
                                    _downVk.Remove(vk);
                                    var json = $"{{\"action\":\"toggle-sidebar-or-record\",\"state\":\"keyup\",\"keyCode\":{vk},\"timestamp\":{ts}}}";
                                    Console.WriteLine(json);
                                    Console.Out.Flush();
                                }
                            }
                        }
                    }
                    else
                    {
                        foreach (var sc in _shortcuts)
                        {
                            if (sc == null) continue;
                            if (sc.requiresFn) continue; // Fn unsupported on Windows
                            if (sc.keyCodes == null || sc.keyCodes.Count == 0) continue;

                            // Map common mac keyCodes to Windows VK if needed
                            bool match = false;
                            foreach (var kc in sc.keyCodes)
                            {
                                int expectedVk = MapKeyCodeToWindowsVk(kc);
                                if (expectedVk == vk) { match = true; break; }
                            }
                            if (!match) continue;

                            if (isDownEvent)
                            {
                                if (!_downVk.Contains(vk))
                                {
                                    _downVk.Add(vk);
                                    var json = $"{{\"action\":\"{sc.action}\",\"state\":\"keydown\",\"keyCode\":{vk},\"timestamp\":{ts}}}";
                                    Console.WriteLine(json);
                                    Console.Out.Flush();
                                }
                            }
                            else if (isUpEvent)
                            {
                                if (_downVk.Contains(vk))
                                {
                                    _downVk.Remove(vk);
                                    var json = $"{{\"action\":\"{sc.action}\",\"state\":\"keyup\",\"keyCode\":{vk},\"timestamp\":{ts}}}";
                                    Console.WriteLine(json);
                                    Console.Out.Flush();
                                }
                            }
                        }
                    }
                }
            }
        }
        catch { }

        return NativeMethods.CallNextHookEx(_hook, nCode, wParam, lParam);
    }

    private static int MapKeyCodeToWindowsVk(int code)
    {
        // If code already looks like a VK (>= 0xA0), return as-is
        if (code >= 0xA0 && code <= 0xFF) return code;
        // Map common mac key codes (as used in renderer) to Windows virtual keys
        switch (code)
        {
            case 62: return 0xA3; // Right Control -> VK_RCONTROL
            case 59: return 0xA2; // Left Control -> VK_LCONTROL
            case 61: return 0xA5; // Right Option -> VK_RMENU
            case 58: return 0xA4; // Left Option -> VK_LMENU
            default:
                return code;
        }
    }

    private static bool IsTextInputFocused()
    {
        try
        {
            var element = AutomationElement.FocusedElement;
            if (element == null) return false;

            var ct = element.Current.ControlType;

            // Standard editable text field
            if (ct == ControlType.Edit)
            {
                if (element.TryGetCurrentPattern(ValuePattern.Pattern, out var editValObj) && editValObj is ValuePattern editVal)
                {
                    try { if (!editVal.Current.IsReadOnly) return true; } catch { }
                }
                // Some edits might not expose ValuePattern; treat plain Edit as editable
                return true;
            }

            // Editable document (rich editors, contentEditable)
            if (ct == ControlType.Document)
            {
                bool hasEditableValue = element.TryGetCurrentPattern(ValuePattern.Pattern, out var dvpObj) && dvpObj is ValuePattern dvp && SafeNotReadOnly(dvp);
                if (hasEditableValue) return true;

                if (element.TryGetCurrentPattern(TextPattern.Pattern, out var tpObj) && tpObj is TextPattern tp)
                {
                    try
                    {
                        var range = tp.DocumentRange;
                        if (range != null)
                        {
                            object ro = range.GetAttributeValue(TextPattern.IsReadOnlyAttribute);
                            if (ro is bool b && b == false) return true;
                        }
                    }
                    catch { }
                }
                return false;
            }

            // Editable combo boxes
            if (ct == ControlType.ComboBox)
            {
                if (element.TryGetCurrentPattern(ValuePattern.Pattern, out var cvpObj) && cvpObj is ValuePattern cvp)
                {
                    try { if (!cvp.Current.IsReadOnly) return true; } catch { }
                }
            }

            // Generic: any control exposing non-readonly ValuePattern
            if (element.TryGetCurrentPattern(ValuePattern.Pattern, out var vpObj) && vpObj is ValuePattern vp)
            {
                try { if (!vp.Current.IsReadOnly) return true; } catch { }
            }
        }
        catch { }
        return false;
    }

    private static bool SafeNotReadOnly(ValuePattern vp)
    {
        try { return !vp.Current.IsReadOnly; } catch { return false; }
    }
}

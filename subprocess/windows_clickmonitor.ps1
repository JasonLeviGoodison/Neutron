# Windows Global Mouse Click Monitor
# This script monitors global mouse clicks and outputs JSON formatted events

Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Diagnostics;
using System.Threading;
using System.Collections.Generic;

public class MouseHook {
    private const int WH_MOUSE_LL = 14;
    private const int WM_LBUTTONDOWN = 0x0201;
    private const int WM_RBUTTONDOWN = 0x0204;
    private const int WM_MBUTTONDOWN = 0x0207;
    
    private delegate IntPtr LowLevelMouseProc(int nCode, IntPtr wParam, IntPtr lParam);
    private static LowLevelMouseProc _proc;
    private static IntPtr _hookID = IntPtr.Zero;
    private static bool _isRunning = false;
    private static Thread _hookThread;
    
    [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern IntPtr SetWindowsHookEx(int idHook, LowLevelMouseProc lpfn, IntPtr hMod, uint dwThreadId);
    
    [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern bool UnhookWindowsHookEx(IntPtr hhk);
    
    [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);
    
    [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern IntPtr GetModuleHandle(string lpModuleName);
    
    [DllImport("user32.dll")]
    private static extern int GetMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);
    
    [DllImport("user32.dll")]
    private static extern bool TranslateMessage([In] ref MSG lpMsg);
    
    [DllImport("user32.dll")]
    private static extern IntPtr DispatchMessage([In] ref MSG lpMsg);
    
    [StructLayout(LayoutKind.Sequential)]
    private struct POINT {
        public int x;
        public int y;
    }
    
    [StructLayout(LayoutKind.Sequential)]
    private struct MSLLHOOKSTRUCT {
        public POINT pt;
        public uint mouseData;
        public uint flags;
        public uint time;
        public IntPtr dwExtraInfo;
    }
    
    [StructLayout(LayoutKind.Sequential)]
    public struct MSG {
        public IntPtr hwnd;
        public uint message;
        public IntPtr wParam;
        public IntPtr lParam;
        public uint time;
        public POINT pt;
    }
    
    public static void StartHook() {
        if (_isRunning) return;
        
        _isRunning = true;
        _proc = HookCallback;
        
        _hookThread = new Thread(() => {
            using (Process curProcess = Process.GetCurrentProcess())
            using (ProcessModule curModule = curProcess.MainModule) {
                _hookID = SetWindowsHookEx(WH_MOUSE_LL, _proc, GetModuleHandle(curModule.ModuleName), 0);
            }
            
            // Message loop
            MSG msg;
            while (_isRunning && GetMessage(out msg, IntPtr.Zero, 0, 0) != 0) {
                TranslateMessage(ref msg);
                DispatchMessage(ref msg);
            }
            
            if (_hookID != IntPtr.Zero) {
                UnhookWindowsHookEx(_hookID);
                _hookID = IntPtr.Zero;
            }
        });
        
        _hookThread.SetApartmentState(ApartmentState.STA);
        _hookThread.Start();
    }
    
    public static void StopHook() {
        _isRunning = false;
        if (_hookThread != null && _hookThread.IsAlive) {
            _hookThread.Join(1000);
        }
    }
    
    private static IntPtr HookCallback(int nCode, IntPtr wParam, IntPtr lParam) {
        if (nCode >= 0) {
            int message = wParam.ToInt32();
            if (message == WM_LBUTTONDOWN || message == WM_RBUTTONDOWN || message == WM_MBUTTONDOWN) {
                MSLLHOOKSTRUCT hookStruct = (MSLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(MSLLHOOKSTRUCT));
                
                string button = "unknown";
                switch (message) {
                    case WM_LBUTTONDOWN:
                        button = "left";
                        break;
                    case WM_RBUTTONDOWN:
                        button = "right";
                        break;
                    case WM_MBUTTONDOWN:
                        button = "middle";
                        break;
                }
                
                long timestamp = DateTimeOffset.Now.ToUnixTimeMilliseconds();
                string json = String.Format("{{\"button\":\"{0}\",\"x\":{1},\"y\":{2},\"timestamp\":{3}}}",
                    button, hookStruct.pt.x, hookStruct.pt.y, timestamp);
                
                Console.WriteLine(json);
            }
        }
        
        return CallNextHookEx(_hookID, nCode, wParam, lParam);
    }
}
"@ -ReferencedAssemblies System.Runtime.InteropServices

# Handle command line arguments
$command = $args[0]

if ($command -eq "startClickMonitoring") {
    Write-Host '{"status":"started","message":"Click monitoring started"}'
    
    # Start the mouse hook
    [MouseHook]::StartHook()
    
    # Keep the script running and listen for stop command
    while ($true) {
        $input = [Console]::In.ReadLine()
        if ($input -eq "stop") {
            [MouseHook]::StopHook()
            Write-Host '{"status":"stopped","message":"Click monitoring stopped"}'
            break
        }
        Start-Sleep -Milliseconds 100
    }
} elseif ($command -eq "stopClickMonitoring") {
    Write-Host '{"status":"stopped","message":"Click monitoring stopped"}'
} else {
    Write-Host '{"status":"error","message":"Unknown command"}'
}
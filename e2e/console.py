"""Runs a command in a terminal of its own and presses Ctrl+C in it, for commands.spec.ts.

Node can't send a real Ctrl+C on Windows. Usage: console.py LOG_FILE COMMAND...
A line on standard input presses Ctrl+C. The exit code is printed when the command ends.
"""

import os
import signal
import subprocess
import sys
from typing import Any

STOP_TIMEOUT_SECONDS = 30


def press_ctrl_c(process: subprocess.Popen) -> None:
    if sys.platform != "win32":
        os.killpg(process.pid, signal.SIGINT)
        return
    import ctypes

    kernel = ctypes.windll.kernel32
    kernel.FreeConsole()
    if not kernel.AttachConsole(process.pid):
        raise ctypes.WinError()
    kernel.SetConsoleCtrlHandler(None, True)  # this process ignores it
    kernel.GenerateConsoleCtrlEvent(0, 0)


def stop_everything(process: subprocess.Popen) -> None:
    """If Ctrl+C didn't work, the test fails, but its servers must not be left running."""
    if sys.platform == "win32":
        subprocess.run(["taskkill", "/PID", str(process.pid), "/T", "/F"], capture_output=True, check=False)
    else:
        os.killpg(process.pid, signal.SIGKILL)


def main() -> None:
    log, *command = sys.argv[1:]
    options: dict[str, Any] = {"start_new_session": True}
    if sys.platform == "win32":
        import ctypes

        # Some launchers make their children ignore Ctrl+C. A person's terminal doesn't.
        ctypes.windll.kernel32.SetConsoleCtrlHandler(None, False)
        hidden = subprocess.STARTUPINFO(dwFlags=subprocess.STARTF_USESHOWWINDOW, wShowWindow=0)
        options = {"creationflags": subprocess.CREATE_NEW_CONSOLE, "startupinfo": hidden}
    with open(log, "wb") as output:
        # Sharing this process's input would block the command, because readline below is waiting on it
        process = subprocess.Popen(
            command, stdin=subprocess.DEVNULL, stdout=output, stderr=subprocess.STDOUT, **options
        )
        try:
            sys.stdin.readline()
            press_ctrl_c(process)
            print(process.wait(timeout=STOP_TIMEOUT_SECONDS), flush=True)
        except BaseException:
            stop_everything(process)
            raise


main()

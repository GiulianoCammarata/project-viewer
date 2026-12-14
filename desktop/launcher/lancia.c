/* PROJECT VIEWER - lanciatore Windows "Project Viewer.exe" - versione 2.0.0 (14/12/2026) - GPL-3.0-or-later
   Avvia python\pythonw.exe project_viewer.py dalla cartella in cui si trova l'exe (nessuna finestra nera).
   Si può trascinare una cartella sull'exe per aprirla subito. Sola lettura: non modifica nulla. */


#include <windows.h>
#include <wchar.h>

static int avvia(wchar_t *cmd, const wchar_t *dir) {
    STARTUPINFOW si; PROCESS_INFORMATION pi;
    ZeroMemory(&si, sizeof si); si.cb = sizeof si; ZeroMemory(&pi, sizeof pi);
    if (!CreateProcessW(NULL, cmd, NULL, NULL, FALSE, CREATE_NO_WINDOW, NULL, dir, &si, &pi)) return 0;
    CloseHandle(pi.hThread); CloseHandle(pi.hProcess); return 1;
}

static int italiano(void) { return (GetUserDefaultUILanguage() & 0x3FF) == 0x10; }

int WINAPI wWinMain(HINSTANCE h, HINSTANCE p, PWSTR args, int n) {
    wchar_t dir[MAX_PATH * 2], py[MAX_PATH * 2], script[MAX_PATH * 2], cmd[MAX_PATH * 8];
    DWORD l = GetModuleFileNameW(NULL, dir, MAX_PATH * 2);
    if (!l) return 1;
    wchar_t *s = wcsrchr(dir, L'\\'); if (s) *s = 0;
    swprintf(script, MAX_PATH * 2, L"%ls\\project_viewer.py", dir);
    if (GetFileAttributesW(script) == INVALID_FILE_ATTRIBUTES) {
        MessageBoxW(NULL, italiano() ? L"Manca project_viewer.py accanto a Project Viewer.exe.\nCopiare la cartella di Project Viewer completa."
                           : L"project_viewer.py is missing next to Project Viewer.exe.\nCopy the whole Project Viewer folder.", L"PROJECT VIEWER", MB_ICONERROR);
        return 1;
    }
    const wchar_t *a = (args && *args) ? args : L"";
    swprintf(py, MAX_PATH * 2, L"%ls\\python\\pythonw.exe", dir);
    if (GetFileAttributesW(py) != INVALID_FILE_ATTRIBUTES) {
        swprintf(cmd, MAX_PATH * 8, L"\"%ls\" \"%ls\" %ls", py, script, a);
        if (avvia(cmd, dir)) return 0;
    }
    swprintf(cmd, MAX_PATH * 8, L"pyw.exe -3 \"%ls\" %ls", script, a);
    if (avvia(cmd, dir)) return 0;
    swprintf(cmd, MAX_PATH * 8, L"pythonw.exe \"%ls\" %ls", script, a);
    if (avvia(cmd, dir)) return 0;
    MessageBoxW(NULL, italiano() ? L"Python non trovato: manca la sottocartella python.\nRicopiare la cartella di Project Viewer completa."
                           : L"Python not found: the python subfolder is missing.\nCopy the whole Project Viewer folder again.", L"PROJECT VIEWER", MB_ICONERROR);
    return 1;
}

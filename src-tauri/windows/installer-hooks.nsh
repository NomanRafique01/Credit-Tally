; Credit Tally — Tauri NSIS Installer Hooks
; Implements skill-matched MUI2 header/sidebar alignment, clean progress
; streaming, process cleanup, shortcut purging, and icon-cache busting.

!define MUI_UNICON "${TAURIDIR}\icons\icon.ico"
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP_STRETCH AspectFitHeight
!define MUI_HEADERIMAGE_UNBITMAP "${TAURIDIR}\windows\installer-header.bmp"
!define MUI_HEADERIMAGE_UNBITMAP_STRETCH AspectFitHeight
!define MUI_WELCOMEFINISHPAGE_BITMAP_STRETCH AspectFitHeight
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "${TAURIDIR}\windows\installer-sidebar.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP_STRETCH AspectFitHeight
!define MUI_ABORTWARNING
!define MUI_UNABORTWARNING
!define MUI_WELCOMEPAGE_TITLE_3LINES
!define MUI_FINISHPAGE_TITLE_3LINES
!define MUI_WELCOMEPAGE_TITLE "Welcome to the Credit Tally Setup Wizard"
!define MUI_WELCOMEPAGE_TEXT "This will install Credit Tally on your computer.$\r$\n$\r$\nLocal-first credit and renewal tracker.$\r$\n$\r$\nClick Next to continue, or Cancel to exit Setup."
!define MUI_FINISHPAGE_TITLE "Completing the Credit Tally Setup Wizard"
!define MUI_FINISHPAGE_TEXT "Setup has finished installing Credit Tally on your computer. The application may be launched by selecting the installed shortcuts.$\r$\n$\r$\nClick Finish to exit Setup."
!define MUI_UNWELCOMEPAGE_TITLE "Uninstall Credit Tally"
!define MUI_UNWELCOMEPAGE_TEXT "This wizard will remove Credit Tally from your computer.$\r$\n$\r$\nYour local Credit Tally application files and shortcuts will be removed."
!define MUI_UNFINISHPAGE_TITLE "Credit Tally has been removed"
!define MUI_UNFINISHPAGE_TEXT "Credit Tally was successfully removed from your computer."

ShowInstDetails nevershow
ShowUninstDetails nevershow

!macro _CreditTallyPurgeShortcuts
  SetShellVarContext current
  Delete "$SMPROGRAMS\Credit Tally.lnk"
  RMDir /r "$SMPROGRAMS\Credit Tally"
  Delete "$DESKTOP\Credit Tally.lnk"
  Delete "$STARTMENU\Credit Tally.lnk"
  Delete "$QUICKLAUNCH\Credit Tally.lnk"
  Delete "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Credit Tally.lnk"
  Delete "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\StartMenu\Credit Tally.lnk"

  System::Call 'shell32.dll::SHChangeNotify(i 0x00001000, i 0x0005, w "$SMPROGRAMS", p 0)'
  System::Call 'shell32.dll::SHChangeNotify(i 0x00001000, i 0x0005, w "$DESKTOP", p 0)'
!macroend

!macro _CreditTallyRefreshIconCache
  nsExec::Exec 'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "Get-ChildItem \"$$env:LOCALAPPDATA\Packages\Microsoft.Windows.Search_*\LocalState\AppIconCache\",\"$$env:LOCALAPPDATA\Packages\Microsoft.Windows.Cortana_*\LocalState\AppIconCache\" -Recurse -ErrorAction SilentlyContinue | Where-Object { -not $$_.PSIsContainer -and ($$_.Name -like \"*credit*tally*\") } | Remove-Item -Force -ErrorAction SilentlyContinue"'
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  nsExec::Exec 'ie4uinit.exe -show'
!macroend

!macro NSIS_HOOK_PREINSTALL
  SetDetailsView hide
  SetDetailsPrint textonly
  DetailPrint "Stopping running Credit Tally instances..."
  nsExec::Exec 'taskkill /F /IM "tally-desktop.exe" /T'
  nsExec::Exec 'taskkill /F /IM "Credit Tally.exe" /T'
  !insertmacro _CreditTallyPurgeShortcuts
  DetailPrint "Installing Credit Tally..."
!macroend

!macro NSIS_HOOK_POSTINSTALL
  SetDetailsView hide
  SetDetailsPrint textonly
  DetailPrint "Refreshing Windows shell icon cache..."

  ; Stamp a unique per-install icon filename to prevent stale Explorer icon caches
  Delete "$INSTDIR\app_icon_*.ico"
  System::Call 'kernel32::GetTickCount() i .r1'
  ${If} ${FileExists} "$INSTDIR\icons\icon.ico"
    CopyFiles /SILENT "$INSTDIR\icons\icon.ico" "$INSTDIR\app_icon_$1.ico"
  ${EndIf}

  !insertmacro _CreditTallyRefreshIconCache

  ; Register Credit Tally to start silently in the system tray on Windows login
  ; so the Alt+A global hotkey and renewal scheduler work even before opening the app.
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Credit Tally" '"$INSTDIR\tally-desktop.exe" --background'
  Exec '"$INSTDIR\tally-desktop.exe" --background'
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  SetDetailsView hide
  SetDetailsPrint textonly
  DetailPrint "Stopping running Credit Tally instances..."
  nsExec::Exec 'taskkill /F /IM "tally-desktop.exe" /T'
  nsExec::Exec 'taskkill /F /IM "Credit Tally.exe" /T'
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Credit Tally"
  !insertmacro _CreditTallyPurgeShortcuts
  DetailPrint "Removing Credit Tally..."
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  Delete "$INSTDIR\app_icon_*.ico"
  !insertmacro _CreditTallyRefreshIconCache
!macroend

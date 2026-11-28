; Androspect NSIS Installer & Uninstaller Hooks
; Ensures smooth, lock-free installation, upgrade, and clean uninstallation.

!macro NSIS_HOOK_PREINSTALL
  ; Gracefully close any running Androspect instance before replacing files
  nsExec::ExecToLog 'taskkill /F /IM "androspect.exe" /T'
  Sleep 400
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ; Attempt silent Windows Firewall inbound rules (succeeds if elevated)
  nsExec::ExecToLog 'netsh advfirewall firewall add rule name="Androspect C2 Receiver" dir=in action=allow protocol=TCP localport=42474 profile=any'
  nsExec::ExecToLog 'netsh advfirewall firewall add rule name="Androspect Build Server" dir=in action=allow protocol=TCP localport=3001 profile=any'
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  ; Ensure Androspect is not running before removing files
  nsExec::ExecToLog 'taskkill /F /IM "androspect.exe" /T'
  Sleep 400
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ; Clean up webview/app data directories on uninstall
  RMDir /r "$LOCALAPPDATA\com.androspect.desktop"
  RMDir /r "$APPDATA\com.androspect.desktop"
!macroend

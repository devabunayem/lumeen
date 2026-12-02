!macro NSIS_HOOK_POSTUNINSTALL
  ; Remove Windows startup autostart entry if present
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Lumen"

  ; Offer clean removal of %APPDATA%\Lumen on interactive uninstall
  IfSilent +4 0
  MessageBox MB_YESNO|MB_ICONQUESTION "Remove your local Lumen data, settings, and logs in $APPDATA\Lumen?" IDNO +2
  RMDir /r "$APPDATA\Lumen"
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ; Remove Windows startup autostart entry if present
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Lumen"

  ; Offer clean removal of %APPDATA%\io.etarnity.lumen and %LOCALAPPDATA%\io.etarnity.lumen on interactive uninstall
  IfSilent +5 0
  MessageBox MB_YESNO|MB_ICONQUESTION "Remove your local Lumen data, settings, and WebView cache in $APPDATA\io.etarnity.lumen?" IDNO +3
  RMDir /r "$APPDATA\io.etarnity.lumen"
  RMDir /r "$LOCALAPPDATA\io.etarnity.lumen"
!macroend

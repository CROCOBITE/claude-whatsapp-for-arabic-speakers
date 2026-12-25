; Salma Assistant — Windows installer (Inno Setup 6).
; Built by .github/workflows/windows-installer.yml:
;   ISCC.exe windows\installer.iss /DAppVersion=1.23.0 /DBuildDir=<staging>
; <staging> holds node\node.exe and app\ (the plugin with node_modules and ffmpeg\bin).

#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif
#ifndef BuildDir
  #define BuildDir "..\build"
#endif

[Setup]
AppId={{6B0F9C2E-6A57-4B8E-9D3A-5A1C2E7F4B10}
AppName=Salma Assistant
AppVersion={#AppVersion}
AppPublisher=claude-whatsapp-for-arabic-speakers (MIT, waqf)
AppPublisherURL=https://github.com/CROCOBITE/claude-whatsapp-for-arabic-speakers
DefaultDirName={localappdata}\Programs\SalmaAssistant
DefaultGroupName=Salma Assistant
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
LicenseFile=..\LICENSE
OutputDir={#BuildDir}\out
OutputBaseFilename=Salma-Assistant-Setup
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
; Native addons (better-sqlite3) are .node files: close whatever holds them too.
CloseApplicationsFilter=*.exe,*.dll,*.node
RestartApplications=no

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Shortcuts:"
Name: "startup"; Description: "Start Salma Assistant when Windows starts"; GroupDescription: "Startup:"; Flags: unchecked

[Files]
Source: "{#BuildDir}\node\node.exe"; DestDir: "{app}\node"; Flags: ignoreversion
Source: "{#BuildDir}\app\*"; DestDir: "{app}\app"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\Salma Assistant"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\app\windows\salma.vbs"""; WorkingDir: "{app}\app"; IconFilename: "{app}\node\node.exe"
Name: "{group}\Uninstall Salma Assistant"; Filename: "{uninstallexe}"
Name: "{userdesktop}\Salma Assistant"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\app\windows\salma.vbs"""; WorkingDir: "{app}\app"; IconFilename: "{app}\node\node.exe"; Tasks: desktopicon
Name: "{userstartup}\Salma Assistant"; Filename: "{sys}\wscript.exe"; Parameters: """{app}\app\windows\salma.vbs"" --no-browser"; WorkingDir: "{app}\app"; Tasks: startup

[Run]
Filename: "{sys}\wscript.exe"; Parameters: """{app}\app\windows\salma.vbs"""; WorkingDir: "{app}\app"; Description: "Start Salma Assistant now"; Flags: postinstall nowait skipifsilent
; After an update from the panel (silent mode), start the new version again.
Filename: "{sys}\wscript.exe"; Parameters: """{app}\app\windows\salma.vbs"""; WorkingDir: "{app}\app"; Flags: nowait; Check: WizardSilent

[UninstallDelete]
Type: filesandordirs; Name: "{app}\app"
; Your WhatsApp session, messages and settings stay in %LOCALAPPDATA%\SalmaAssistant.

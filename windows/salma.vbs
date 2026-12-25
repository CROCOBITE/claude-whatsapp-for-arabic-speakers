' CR-18: start Salma with no black console window.
' The panel opens by itself; Salma keeps running in the background.
' Usage (shortcuts): wscript.exe salma.vbs [--no-browser]
Option Explicit
Dim sh, fso, here, node, app, args, i
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)          ' {app}\app\windows
node = fso.BuildPath(fso.GetParentFolderName(fso.GetParentFolderName(here)), "node\node.exe")
app = fso.BuildPath(here, "app.mjs")
args = ""
For i = 0 To WScript.Arguments.Count - 1
  If WScript.Arguments(i) = "--no-browser" Then args = args & " --no-browser"
Next
sh.CurrentDirectory = fso.GetParentFolderName(here)              ' {app}\app
sh.Run """" & node & """ """ & app & """" & args, 0, False

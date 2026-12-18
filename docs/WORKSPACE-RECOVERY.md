# Workspace backup and recovery

In the editor, open the project menu, then **Backup & recovery**.

- **Download workspace backup** produces a verified, standalone SQLite copy of the workspace, including committed edits, all projects, revision history and named snapshots. Store this file separately from the active database. It can contain unpublished artwork and project/audit data; share it only deliberately.
- To recover a project, choose that backup, click **Inspect backup**, select the project and click **Recover as new project**. Inspection does not change the current workspace. Recovery creates a new project ID with the backed-up editable assets; active projects are not overwritten. The new copy begins a fresh history. The older history remains in the original backup.
- The browser supports workspace files up to 64 MiB; each restored copy is subject to the regular editable-project limits (12 MB of raw content and 18 MB of portable archive size). A regular editable project file has the same per-project limits and does not contain workspace history.

To use the full history or open a larger backup, keep the original backup untouched and start a **separate** Spriteforge instance with **a copy** of that SQLite file as its database. For example, on PowerShell:

~~~powershell
[IO.File]::Copy('C:\Backups\spriteforge-workspace.sqlite', 'C:\Recovery\working-copy.sqlite', $false)
$env:SPRITEFORGE_DB = 'C:\Recovery\working-copy.sqlite'
$env:PORT = '0'
npm start
~~~

Use a new working-copy filename in an existing recovery directory. Do not copy over the database of a running Studio. Use the URL printed by the separate instance.

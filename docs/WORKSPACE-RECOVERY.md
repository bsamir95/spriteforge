# Workspace backup and recovery

In the editor, open the project menu, then **Backup & recovery**.

- **Download workspace backup** produces a verified, standalone SQLite copy of the workspace, including committed edits, all projects, revision history and named snapshots. Store this file separately from the active database. It can contain unpublished artwork and project/audit data; share it only deliberately.
- To recover a project, choose that backup, click **Inspect backup**, select the project and click **Recover as new project**. Inspection does not change the current workspace. Recovery creates a new project ID with the backed-up editable assets; active projects are not overwritten. The new copy begins a fresh history. The older history remains in the original backup.
- The browser supports workspace files up to 64 MiB; each restored copy is subject to the regular editable-project limits (v1: 12 MB raw and 18 MB JSON; v2: 48 MiB decoded content and 24 MiB JSON). Recovery never truncates a project that exceeds this budget. A regular editable project file has the same per-project limits and does not contain workspace history.

## Large workspaces or full history: local CLI

The 64 MiB browser threshold limits only the browser backup/recovery transfer; it is **not** a workspace storage limit. Use the local CLI for larger databases, for a full-history recovery, or when a project exceeds the browser's portable archive limits. The CLI uses SQLite's online backup API, copying database pages to disk without collecting the file or its blobs into a JavaScript buffer. It validates the supported workspace schema and SQLite integrity before publishing a standalone file. Full restore also checks revision/audit JSON, revision identities, parent and redo links, and project head/named snapshot references across all retained history. These checks examine SQL rows rather than requiring a portable archive.

Examples (PowerShell, from the SpriteForge installation, with existing directories):

~~~powershell
# SPRITEFORGE_DB must be the same absolute path as the running Studio.
$env:SPRITEFORGE_DB = 'C:\Projects\spriteforge\data\studio.sqlite'
node cli.js workspace-backup 'C:\Backups\spriteforge-2026-12-24.sqlite'

# Optional: compact the copy only, removing free/unused SQLite pages.
node cli.js workspace-backup 'C:\Backups\spriteforge-compact.sqlite' --compact

# Restore the entire backup into a NEW file, including revisions and audit history.
node cli.js workspace-restore 'C:\Backups\spriteforge-2026-12-24.sqlite' 'C:\Recovery\working-copy.sqlite'
$env:SPRITEFORGE_DB = 'C:\Recovery\working-copy.sqlite'
$env:PORT = '0'
npm start
~~~

With a packaged command, replace `node cli.js` with `spriteforge`. On POSIX shells set `SPRITEFORGE_DB=/absolute/path/studio.sqlite` using an exported environment variable or immediately before the backup command.

- The backup reads the active file, including its committed SQLite WAL contents, without modifying project records. Concurrent SQLite writers are handled by SQLite's own backup mechanism; if heavy activity causes a lock/error, retry after pausing edits. Writes still in an uncommitted transaction are not included.
- The output contains everything in the workspace: projects, revisions, redo data, snapshots, audit records, and blobs. No portable-project size limit is applied. The restore uses a **new** database filename; existing DB files, symlinks and matching SQLite sidecars are refused. It does not replace the active database or merge project IDs.
- `--compact` runs SQLite VACUUM only on the independently created backup file. It reclaims already free pages; it does not prune orphan blobs, remove revisions/snapshots, delete projects or otherwise alter the source. A workspace with mostly live history may not shrink meaningfully.
- Budget disk space for the full copy plus temporary output (and additional free space for optional VACUUM). The destination directory must exist and support atomic same-filesystem hard-link publication (a regular local NTFS/ext4/APFS folder ordinarily does; certain removable, network or virtual filesystems may not). Unsupported destinations fail without publishing a partial file. If interrupted, a hidden `.spriteforge-workspace-*` staging directory can remain; inspect and remove only that aborted staging directory after the process stops, not the original DB.
- Use only a trusted SpriteForge backup; the CLI verifies the current known workspace schema and integrity, not the visual quality or semantic validity of every historical project. Unknown/modified schemas and standalone-looking files with matching sidecars are rejected. Full restore rejects malformed active or historical revision JSON, missing/cross-project/forward parent links, invalid redo/audit data, ambiguous top-level revision fields and dangling head/snapshot references without publishing a new working copy. It does not enforce today's richer asset schemas on older revisions or validate every pixel/SVG/blob. A page-integrity-valid backup can still be created from a workspace with such semantic history defects to preserve evidence for later repair; the backup does not make damaged history editable. Use the safe browser project extraction/import workflow for a project from an unfamiliar workspace, rather than opening an untrusted database directly. Backups are not encrypted by this command.
- A live database with WAL mode is not a standalone backup, even if its main file looks complete. Use `workspace-backup` to snapshot it; do not use `workspace-restore` on the live file. Never copy a backup over an active SQLite database.

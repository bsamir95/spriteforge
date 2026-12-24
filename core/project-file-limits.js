// Portable project files are JSON envelopes, transported as base64. V1 stays
// byte-compatible. V2 permits a complete native 2048² RGBA layer even when
// poorly compressible, without opening the decompressor to unlimited output.
export const legacyProjectRawLimit = 12000000
export const legacyProjectFileLimit = 18000000
export const projectRawLimit = 48 * 1024 * 1024
export const projectFileLimit = 24 * 1024 * 1024
export const projectBase64Limit = Math.ceil(projectFileLimit / 3) * 4
export const projectRequestLimit = 34 * 1024 * 1024
export const projectVectorLimit = 4000000
export const projectSizeHelp = 'Export fewer assets with their dependencies, or use Backup & recovery to preserve the original workspace.'

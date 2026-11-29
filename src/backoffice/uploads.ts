// Photo upload rules, shared by the upload action and the hints the shop sees in the backoffice.
// Keep MAX_UPLOAD_MB in step with `experimental.serverActions.bodySizeLimit` in next.config.ts
export const UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
export const UPLOAD_ACCEPT = UPLOAD_TYPES.join(',')
export const UPLOAD_EXTS = 'JPG, PNG, WebP, GIF, AVIF'
export const MAX_UPLOAD_MB = 10
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024

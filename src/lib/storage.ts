import { supabase } from './supabase'

const COURIER_DOCUMENTS_BUCKET = 'courier-documents'
const REQUEST_ATTACHMENTS_BUCKET = 'request-attachments'

function fileExtension(file: File): string {
  const parts = file.name.split('.')
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : 'jpg'
}

async function uploadToBucket(bucket: string, path: string, file: File): Promise<string> {
  const { error } = await supabase.storage.from(bucket).upload(path, file, { upsert: true })
  if (error) throw error
  return path
}

async function getSignedUrls(bucket: string, paths: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  if (paths.length === 0) return map

  const { data, error } = await supabase.storage.from(bucket).createSignedUrls(paths, 3600)
  if (error || !data) return map

  for (const item of data) {
    if (item.signedUrl && !item.error) map.set(item.path ?? '', item.signedUrl)
  }
  return map
}

/**
 * Uploads under a client-generated asset id rather than the courier's row
 * id, so the file can be uploaded (and its path known) *before* the
 * courier row exists — the courier INSERT can then include the path
 * directly instead of needing a follow-up UPDATE (which managers aren't
 * allowed to do; only admins can update an existing courier row).
 */
export async function uploadCourierFile(
  managerId: string,
  assetId: string,
  kind: 'document' | 'selfie',
  file: File,
): Promise<string> {
  return uploadToBucket(COURIER_DOCUMENTS_BUCKET, `${managerId}/${assetId}/${kind}.${fileExtension(file)}`, file)
}

export async function getCourierFileSignedUrls(paths: string[]): Promise<Map<string, string>> {
  return getSignedUrls(COURIER_DOCUMENTS_BUCKET, paths)
}

/** Same "upload before the row exists" reasoning as uploadCourierFile. */
export async function uploadRequestAttachment(managerId: string, assetId: string, file: File): Promise<string> {
  return uploadToBucket(REQUEST_ATTACHMENTS_BUCKET, `${managerId}/${assetId}.${fileExtension(file)}`, file)
}

export async function getRequestAttachmentSignedUrls(paths: string[]): Promise<Map<string, string>> {
  return getSignedUrls(REQUEST_ATTACHMENTS_BUCKET, paths)
}

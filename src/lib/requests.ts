import { supabase } from './supabase'
import { uploadRequestAttachment } from './storage'
import type { Platform, RequestStatus, RequestType } from '../types'

export type CreateRequestInput = {
  managerId: string
  type: RequestType
  courierId: string
  platform?: Platform
  notes?: string
  attachmentFile?: File
}

export async function createRequest(input: CreateRequestInput) {
  const attachmentPath = input.attachmentFile
    ? await uploadRequestAttachment(input.managerId, crypto.randomUUID(), input.attachmentFile)
    : null

  const { error } = await supabase.from('requests').insert({
    manager_id: input.managerId,
    type: input.type,
    courier_id: input.courierId,
    platform: input.platform ?? null,
    notes: input.notes ?? null,
    attachment_path: attachmentPath,
  })
  if (error) throw error
}

export async function updateRequestStatus(requestId: string, status: RequestStatus) {
  const { error } = await supabase.from('requests').update({ status }).eq('id', requestId)
  if (error) throw error
}

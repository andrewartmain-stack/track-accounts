import { supabase } from './supabase'
import { mapNoteRow, type NoteRow } from './realtimeMerge'
import type { CourierNote } from '../types'

export async function fetchCourierNotes(courierId: string): Promise<CourierNote[]> {
  const { data, error } = await supabase
    .from('courier_notes')
    .select('*')
    .eq('courier_id', courierId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data as NoteRow[]).map(mapNoteRow)
}

export async function addCourierNote(courierId: string, managerId: string, body: string): Promise<CourierNote> {
  const { data, error } = await supabase
    .from('courier_notes')
    .insert({ courier_id: courierId, manager_id: managerId, body: body.trim() })
    .select()
    .single()
  if (error || !data) throw error ?? new Error('Failed to add note')
  return mapNoteRow(data as NoteRow)
}

import type { Song, SongSource } from '../../types/song'
import type { MidiImport } from './midi'

export type FileSource = Extract<SongSource, 'midi' | 'musicxml'>

export interface FileImport {
  song: Song
  source: FileSource
  fileName: string
  /** MIDI files only: the melodic tracks and how many drum notes were left out. */
  midi?: Pick<MidiImport, 'tracks' | 'drumNotes'>
}

const MAX_BYTES = 5 * 1024 * 1024
export const ACCEPTED_EXTENSIONS = ['.mid', '.midi', '.musicxml', '.xml'] as const

/** Dropped / chosen file -> `Song`, picking the importer by extension. */
export async function importSongFile(file: File): Promise<FileImport> {
  const name = file.name
  const ext = name.slice(name.lastIndexOf('.')).toLowerCase()
  if (file.size > MAX_BYTES) throw new Error('That file is larger than 5 MB.')

  if (ext === '.mid' || ext === '.midi') {
    const { readMidiFile } = await import('./midi')
    const { song, tracks, drumNotes } = await readMidiFile(await file.arrayBuffer(), name)
    return { song, source: 'midi', fileName: name, midi: { tracks, drumNotes } }
  }
  if (ext === '.musicxml' || ext === '.xml') {
    const { parseMusicXml } = await import('./musicxml')
    return { song: parseMusicXml(await file.text(), name), source: 'musicxml', fileName: name }
  }
  if (ext === '.mxl') {
    throw new Error('Compressed .mxl files are not supported yet. Export uncompressed .musicxml.')
  }
  throw new Error('Choose a .mid or .musicxml file.')
}

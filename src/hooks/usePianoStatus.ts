import { useSyncExternalStore } from 'react'
import { getPianoStatus, subscribePianoStatus, type PianoStatus } from '../audio/engine'

/** Whether the sampled grand piano is loading, ready, or replaced by the synth. */
export function usePianoStatus(): PianoStatus {
  return useSyncExternalStore(subscribePianoStatus, getPianoStatus)
}

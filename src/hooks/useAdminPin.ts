import { useCallback, useState } from 'react'
import { checkPin, loadUnlocked, needsPinSetup, saveUnlocked, setDevicePin } from '../lib/adminPin'

/** Admin PIN lock state for the Add Song sheet (see `lib/adminPin.ts`). */
export function useAdminPin() {
  const [unlocked, setUnlocked] = useState(loadUnlocked)
  const [setupNeeded, setSetupNeeded] = useState(needsPinSetup)

  const set = useCallback((on: boolean) => {
    saveUnlocked(on)
    setUnlocked(on)
  }, [])

  /** True and unlocked when the PIN is right. */
  const unlock = useCallback(
    (pin: string) => {
      const ok = checkPin(pin)
      if (ok) set(true)
      return ok
    },
    [set],
  )

  /** First-time device PIN. Throws a readable error if it can't be stored. */
  const createPin = useCallback(
    (pin: string) => {
      setDevicePin(pin)
      setSetupNeeded(false)
      set(true)
    },
    [set],
  )

  const lock = useCallback(() => set(false), [set])

  return { unlocked, setupNeeded, unlock, createPin, lock }
}

export type AdminPin = ReturnType<typeof useAdminPin>

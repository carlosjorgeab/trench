'use client'

export function useSingleSession(enabled: boolean = false) {
  return {
    validateSession: async () => {},
    registerSession: async () => {},
    revokeSession: async () => {},
  }
}

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Settings, ThemeChoice } from '@/types'

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  weekStartsOn: 0,
  use24Hour: false,
  defaultView: 'month',
  dayStartHour: 7,
  dayEndHour: 22,
  dailyGoal: 3,
  stalePeriodDays: 14,
  autoScheduleInterviews: true,
  showWeekNumbers: false,
  displayName: '',
}

/** Copy just the data fields out of the store, leaving its actions behind. */
export function pickSettings(state: Settings): Settings {
  return {
    theme: state.theme,
    weekStartsOn: state.weekStartsOn,
    use24Hour: state.use24Hour,
    defaultView: state.defaultView,
    dayStartHour: state.dayStartHour,
    dayEndHour: state.dayEndHour,
    dailyGoal: state.dailyGoal,
    stalePeriodDays: state.stalePeriodDays,
    autoScheduleInterviews: state.autoScheduleInterviews,
    showWeekNumbers: state.showWeekNumbers,
    displayName: state.displayName,
  }
}

interface SettingsStore extends Settings {
  update: <K extends keyof Settings>(key: K, value: Settings[K]) => void
  replaceAll: (settings: Settings) => void
  reset: () => void
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      update: (key, value) => set({ [key]: value } as Pick<Settings, typeof key>),
      replaceAll: (settings) => set({ ...DEFAULT_SETTINGS, ...settings }),
      reset: () => set({ ...DEFAULT_SETTINGS }),
    }),
    {
      name: 'questboard.settings.v1',
      version: 1,
      // Only persist data — never the action functions.
      partialize: (state) => pickSettings(state),
    },
  ),
)

/** Resolve `system` against the OS preference. */
export function resolveTheme(choice: ThemeChoice): 'light' | 'dark' {
  if (choice !== 'system') return choice
  if (typeof window === 'undefined' || !window.matchMedia) return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

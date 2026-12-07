import type { SettingValue } from '../../server/types/settings'

interface BaseSetting {
  key: string
  label: string
  get?: () => Promise<SettingValue>
  save?: (value: SettingValue) => void
}

export interface StringSetting extends BaseSetting {
  type: 'string'
  value: string
  placeholder?: string
}

export interface EmailSetting extends BaseSetting {
  type: 'email'
  value: string
  placeholder?: string
}

export interface ColourSetting extends BaseSetting {
  type: 'colour'
  value: string
}

export interface IntSetting extends BaseSetting {
  type: 'int'
  value: number
  min?: number
  max?: number
  step?: number
}

export interface BooleanSetting extends BaseSetting {
  type: 'boolean'
  value: boolean
}

export type Setting = StringSetting | EmailSetting | ColourSetting | IntSetting | BooleanSetting

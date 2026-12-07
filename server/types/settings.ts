// Shared types for the JSON settings stored in user_settings and project_settings.

export type SettingValue = string | number | boolean

// The stored settings: a map from setting key to its value, e.g. { darkMode: true }
export type SettingsValues = Record<string, SettingValue>

// One setting definition, e.g. { label: 'Dark mode', type: 'boolean', value: false }.
// `type` matches the field types the frontend renders in src/types/settings.ts.
export interface FieldDef {
  label: string
  type: 'string' | 'email' | 'colour' | 'int' | 'boolean'
  value: SettingValue
}

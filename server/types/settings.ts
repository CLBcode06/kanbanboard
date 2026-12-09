// Shared types for the JSON settings stored in user_settings and project_settings.

// A single stored setting value, e.g. true, '#ef4444' or ['To Do', 'Done'].
export type SettingValue = string | number | boolean | string[]

// The stored settings: a map from setting key to its value, e.g. { canBeAddedToTeams: true }.
export type SettingsValues = Record<string, SettingValue>

// One setting definition, e.g. { label: 'Overdue Card Colour', type: 'colour', value: '#ef4444' }.
// `type` matches the field types the frontend renders in src/types/settings.ts.
export interface FieldDef {
  label: string
  type: 'string' | 'email' | 'colour' | 'int' | 'boolean' | 'stringList'
  value: SettingValue
  placeholder?: string
}

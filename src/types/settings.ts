interface BaseSetting {
    key: string
    label: string
<<<<<<< HEAD
    get?: () => any
=======
    get?: () => Promise<any>
>>>>>>> 239f36b986274c0d5cd168009bcd862280e91be0
    save?: (value: any) => void
}

export interface StringSetting extends BaseSetting {
    type: 'string'
    value: string
    placeholder?: string
}

export interface EmailSetting extends StringSetting {
    type: 'email'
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

export type Setting = StringSetting | IntSetting | BooleanSetting
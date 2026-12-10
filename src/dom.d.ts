import type { PhoneField, PhoneFieldOptions } from './index'
export function attachPhoneInput(input: HTMLInputElement, options: PhoneFieldOptions): { field: PhoneField; destroy(): void }

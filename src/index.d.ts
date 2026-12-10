export interface CountryData {
  id: string
  cc: string
  np?: string
  npp?: string
  npt?: string
  rule?: string
  ld?: string
  main?: 1
  len: number[]
  gen: string
  t: Record<string, string>
  fmt: Array<[string, string, string[], (string | 0)?, (string | 0)?]>
}
/** f=fixed line, m=mobile, t=toll free, p=premium rate, s=shared cost, v=voip, n=personal, g=pager, u=uan, x=voicemail */
export type NumberType = 'f' | 'm' | 't' | 'p' | 's' | 'v' | 'n' | 'g' | 'u' | 'x'
export type PhoneError =
  | 'empty' | 'too-short' | 'too-long' | 'invalid-length' | 'invalid' | 'unsupported-country'
export type FormatStyle = 'national' | 'international' | 'e164'
export interface ParseResult {
  country: string | null
  countryCode?: string
  national: string
  e164: string
  possible: boolean
  valid: boolean
  type: NumberType | null
  error: PhoneError | null
  format(style?: FormatStyle): string
}
type Countries = CountryData | CountryData[]
export function parse(input: string, countries: Countries, defaultCountry?: string | CountryData): ParseResult
export const validate: typeof parse
export function isValid(input: string, countries: Countries, defaultCountry?: string | CountryData): boolean
export function format(national: string, country: CountryData, style?: FormatStyle): string
export function formatAsYouType(raw: string, countries: Countries, defaultCountry?: string | CountryData): { value: string; country: string | null; national: string }
export function isPossiblePrefix(national: string, country: CountryData): boolean
export function canContinue(text: string, countries: Countries, defaultCountry?: string | CountryData): boolean
export function mapCaret(oldValue: string, oldCaret: number, newValue: string): number
export function countryName(id: string, locale?: string): string
export function flag(id: string): string

export interface FieldState {
  country: string | null
  defaultCountry: string
  value: string
  e164: string
  national: string
  valid: boolean
  possible: boolean
  type: NumberType | null
  error: PhoneError | null
  empty: boolean
  /** true after the field has been blurred (or setTouched(true)) */
  touched: boolean
  format(style?: FormatStyle): string
}
export interface CountryOption { id: string; name: string; dial: string; flag: string }
export interface PhoneFieldOptions {
  countries: CountryData[]
  defaultCountry?: string
  value?: string
  locale?: string
  onChange?: (state: FieldState) => void
  /** Block digits that can never lead to a valid number (e.g. a Saudi mobile can't start with 2). */
  strict?: boolean
  onBlock?: (info: { attempted: string; value: string }) => void
}
export interface PhoneField {
  getState(): FieldState
  isValid(): boolean
  getCountry(): { id: string; name: string; flag: string; dial: string }
  setValue(raw: string, caret?: number): { value: string; caret: number; blocked?: boolean }
  setStrict(on: boolean): void
  setTouched(touched?: boolean): void
  setCountry(id: string): string | undefined
  countryOptions(): CountryOption[]
  subscribe(fn: (s: FieldState) => void): () => void
  getInputProps(): Record<string, unknown>
}
export function createPhoneField(options: PhoneFieldOptions): PhoneField

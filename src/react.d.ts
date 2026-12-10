import type { PhoneField, PhoneFieldOptions, FieldState, CountryOption } from './index'
export function usePhoneInput(options: PhoneFieldOptions): {
  state: FieldState
  field: PhoneField
  country: string | null
  setCountry(id: string): string | undefined
  countryOptions: CountryOption[]
  inputProps: Record<string, unknown> & { ref: unknown; onChange: (e: any) => void }
}

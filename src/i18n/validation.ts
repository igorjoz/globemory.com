import type { FormEvent } from 'react'
import { tr } from './index'

// The browser's default messages follow its own UI language, even after an
// explicit language change in the atlas. Keep native constraints and focus.
export function localizeValidation(event: FormEvent<HTMLFormElement>) {
  const input = event.target
  if (!(input instanceof HTMLInputElement)) return
  const { valueMissing, tooShort, typeMismatch, rangeOverflow, rangeUnderflow, badInput } =
    input.validity
  input.setCustomValidity('')
  if (valueMissing) input.setCustomValidity(tr('validation.required'))
  else if (typeMismatch && input.type === 'email') input.setCustomValidity(tr('validation.email'))
  else if (tooShort) input.setCustomValidity(tr('auth.atLeast8Characters'))
  else if (rangeOverflow || rangeUnderflow || badInput) {
    if (input.type === 'date') input.setCustomValidity(tr('validation.date'))
    if (input.type === 'number')
      input.setCustomValidity(tr('validation.coordinate', { min: input.min, max: input.max }))
  }
}

export function clearValidation(event: FormEvent<HTMLFormElement>) {
  // Changing the start date can also make the end date valid.
  for (const input of event.currentTarget.querySelectorAll('input')) {
    if (input.validity.customError) input.setCustomValidity('')
  }
}

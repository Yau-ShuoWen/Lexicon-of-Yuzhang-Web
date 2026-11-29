export const LAC_KEYBOARD_SCHEME_KEY = 'lac-keyboard-scheme'

export function getLocalLacKeyboardScheme() {
  return localStorage.getItem(LAC_KEYBOARD_SCHEME_KEY) === 'yzc' ? 'yzc' : 'gon'
}

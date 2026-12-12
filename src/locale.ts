export type Language = 'tr' | 'en'

export function bindLocale(root: HTMLElement, english: Readonly<Record<string, string>>, storageKey: string, changed: () => void) {
  const bindings: ((language: Language) => void)[] = []
  function bind(original: string, write: (value: string) => void) {
    const content = original.trim()
    const label = content.replace(/\s+/g, ' ')
    if (Object.hasOwn(english, label)) {
      bindings.push(language => write(language === 'en' ? original.replace(content, english[label]) : original))
    }
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const text = walker.currentNode as Text
    bind(text.data, value => { text.data = value })
  }
  for (const el of root.querySelectorAll('[aria-label], [title]')) {
    for (const attr of ['aria-label', 'title']) {
      const original = el.getAttribute(attr)
      if (original) bind(original, value => el.setAttribute(attr, value))
    }
  }
  const buttons = root.querySelectorAll<HTMLButtonElement>('[data-language]')
  function apply(language: Language) {
    document.documentElement.lang = language
    for (const binding of bindings) binding(language)
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.language === language))
    }
    changed()
  }
  for (const button of buttons) {
    button.onclick = () => {
      const language = button.dataset.language === 'en' ? 'en' : 'tr'
      try { localStorage.setItem(storageKey, language) } catch { /* Storage is optional. */ }
      apply(language)
    }
  }
  let saved: Language = 'tr'
  try { if (localStorage.getItem(storageKey) === 'en') saved = 'en' } catch { /* Storage is optional. */ }
  apply(saved)
}


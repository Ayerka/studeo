const ALLOWED_TAGS = new Set([
  'A', 'B', 'BR', 'CODE', 'DIV', 'EM', 'I', 'LI', 'MARK', 'OL', 'P', 'SPAN', 'STRONG', 'U', 'UL',
]);

const ALLOWED_ATTRIBUTES: Record<string, Set<string>> = {
  A: new Set(['href', 'title']),
};

/**
 * Usuwa niebezpieczne znaczniki i atrybuty z fragmentów treści kursu.
 * Treść lekcji może pochodzić z publicznych kursów w bazie, więc nie
 * renderujemy jej przez dangerouslySetInnerHTML bez oczyszczenia.
 */
export function sanitizeHtml(html: string): string {
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]*>/g, '');
  }

  const document = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = document.body.firstElementChild;
  if (!root) return '';

  for (const element of root.querySelectorAll('*')) {
    const tag = element.tagName;

    if (!ALLOWED_TAGS.has(tag)) {
      element.replaceWith(...element.childNodes);
      continue;
    }

    const allowed = ALLOWED_ATTRIBUTES[tag] ?? new Set<string>();
    for (const attribute of Array.from(element.attributes)) {
      if (!allowed.has(attribute.name.toLowerCase())) element.removeAttribute(attribute.name);
    }

    if (tag === 'A') {
      const href = element.getAttribute('href') || '';
      if (!/^(https?:|mailto:|#|\/)/i.test(href)) element.removeAttribute('href');
      element.setAttribute('rel', 'noopener noreferrer');
    }
  }

  return root.innerHTML;
}

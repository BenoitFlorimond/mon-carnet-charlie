export const byId = (id) => document.getElementById(id);

export function element(tag, className = '', text = null) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  // Never interpret user-supplied book or item names as HTML.
  if (text !== null && text !== undefined) node.textContent = text;
  return node;
}

export function button(label, className, action) {
  const node = element('button', 'btn ' + className, label);
  node.onclick = action;
  return node;
}

export function dialog(title) {
  const node = byId('dialog');
  node.replaceChildren(element('h2', '', title));
  return node;
}

export function field(container, label, type, value, placeholder = '') {
  const input = element('input');
  input.type = type;
  input.id = 'field-' + container.querySelectorAll('input').length;
  input.value = value;
  input.placeholder = placeholder;
  const labelNode = element('label', '', label);
  labelNode.htmlFor = input.id;
  container.append(labelNode, input);
  return input;
}

// Decorative thumbnail: the adjacent title and edition supply its accessible name.
export function bookIcon(book) {
  const icon = element('img', 'book-icon');
  icon.src = book.icon;
  icon.alt = '';
  icon.setAttribute('aria-hidden', 'true');
  icon.width = 48;
  icon.height = 64;
  return icon;
}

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

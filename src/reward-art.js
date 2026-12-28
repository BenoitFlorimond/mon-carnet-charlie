import { element } from './dom.js?v=notebook11';

// Small original, CSS-drawn reward illustrations shared by the shelf and finale.
// No font-dependent emoji, external asset or music is required.
export function rewardEmblem(kind) {
  const emblem = element('span', 'reward-emblem emblem-' + kind);
  emblem.setAttribute('aria-hidden', 'true');
  if (kind === 'medal') {
    emblem.append(element('span', 'medal-ribbon'),
      element('span', 'medal-disc', '★'));
  } else if (kind === 'trophy') {
    emblem.append(element('span', 'cup-handle left'),
      element('span', 'cup-handle right'),
      element('span', 'trophy-cup', '★'),
      element('span', 'trophy-stem'),
      element('span', 'trophy-plinth'));
  } else {
    emblem.append(element('span', 'star-sticker collected'));
  }
  return emblem;
}

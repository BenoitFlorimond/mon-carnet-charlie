import { byId as $, element } from './dom.js?v=notebook11';
import { phrase } from './i18n.js?v=notebook11';

let timer;

export function clearCelebration() {
  clearTimeout(timer);
  $('celebration').hidden = true;
  $('celebrationConfetti').replaceChildren();
  $('celebrationAnnouncement').textContent = '';
}

export function celebrateReward(kind, rewards) {
  clearCelebration();
  const messages = {
    star: ['⭐', phrase('Bravo, une étoile !', 'Well done, a star!'),
      phrase('Double page terminée !', 'Spread complete!')],
    medal: ['🏅', phrase('Médaille débloquée !', 'Medal unlocked!'),
      phrase('Tu as terminé la moitié du livre !', 'You finished half the book!')],
    trophy: ['🏆', phrase('Tu es un champion !', 'You are a champion!'),
      phrase('Livre terminé ! Toutes les étoiles sont à toi.', 'Book complete! All the stars are yours.')],
  };
  if (!messages[kind]) return;
  const [icon, title, caption] = messages[kind];
  const progress = phrase(rewards.stars + ' / ' + rewards.total + ' étoiles', rewards.stars + ' / ' + rewards.total + ' stars');
  const box = $('celebration');
  box.setAttribute('data-reward', kind);
  $('celebrationIcon').textContent = icon;
  $('celebrationTitle').textContent = title;
  $('celebrationCaption').textContent = caption;
  $('celebrationProgress').textContent = progress;
  // Confetti is decorative; omit it entirely for reduced-motion preferences.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const count = kind === 'trophy' ? 36 : kind === 'medal' ? 26 : 16;
    for (let i = 0; i < count; i++) {
      const piece = element('i', 'confetti-piece');
      piece.style.setProperty('--x', ((i * 37 + 13) % 97) + '%');
      piece.style.setProperty('--delay', ((i % 7) * 55) + 'ms');
      piece.style.setProperty('--drift', ((i * 53 % 181) - 90) + 'px');
      piece.style.setProperty('--color', ['#edb82e','#e24e4b','#529aca','#5fa96c','#a97bd0'][i % 5]);
      $('celebrationConfetti').append(piece);
    }
  }
  box.hidden = false;
  $('celebrationAnnouncement').textContent = title + ' ' + caption + ' ' + progress;
  timer = setTimeout(clearCelebration, kind === 'trophy' ? 5200 : 3600);
}

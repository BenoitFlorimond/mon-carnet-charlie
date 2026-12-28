import { byId as $, element } from './dom.js?v=notebook11';
import { phrase } from './i18n.js?v=notebook25';
import { rewardEmblem } from './reward-art.js?v=notebook16';

let timer;

function clearFireworks() {
  $('fireworks').replaceChildren();
}

export function clearCelebration() {
  clearTimeout(timer);
  $('celebration').hidden = true;
  $('celebrationConfetti').replaceChildren();
  $('celebrationAnnouncement').textContent = '';
  const finale = $('trophyCelebration');
  if (finale.open) finale.close();
  clearFireworks();
}

function addConfetti(container, count) {
  for (let i = 0; i < count; i++) {
    const piece = element('i', 'confetti-piece');
    piece.style.setProperty('--x', ((i * 37 + 13) % 97) + '%');
    piece.style.setProperty('--delay', ((i % 7) * 55) + 'ms');
    piece.style.setProperty('--drift', ((i * 53 % 181) - 90) + 'px');
    piece.style.setProperty('--color', ['#edb82e','#e24e4b','#529aca','#5fa96c','#a97bd0'][i % 5]);
    container.append(piece);
  }
}

function addFireworks(container) {
  const bursts = [[19,23,0,'#ffd966'],[82,23,280,'#74e3f3'],
    [15,73,650,'#ff93b9'],[84,70,1050,'#ffcc58'],
    [48,11,1550,'#b4a1ff'],[9,40,2200,'#99ecaf'],
    [91,42,2550,'#ff9b7a'],[50,83,3200,'#ffd966']];
  for (const [x,y,delay,color] of bursts) {
    const burst = element('span','firework-burst');
    burst.style.setProperty('--x',x+'%');
    burst.style.setProperty('--y',y+'%');
    burst.style.setProperty('--delay',delay+'ms');
    burst.style.setProperty('--spark-color',color);
    for (let i=0;i<16;i++) {
      const spark = element('i','firework-spark');
      spark.style.setProperty('--angle', (i * 360 / 16) + 'deg');
      spark.style.setProperty('--distance', (i % 3 === 0 ? 0.68 : 1));
      burst.append(spark);
    }
    container.append(burst);
  }
}

function celebrateTrophy(progress, reducedMotion) {
  const finale = $('trophyCelebration');
  $('finaleEmblem').replaceChildren(rewardEmblem('trophy'));
  $('finaleTitle').textContent = phrase('Livre terminé !', 'Book complete!');
  $('finaleCaption').textContent = phrase('Bravo, tu as trouvé toutes les recherches !', 'Well done, you found every target!');
  $('finaleProgress').textContent = '★ ' + progress;
  const next = $('finaleContinue');
  next.textContent = phrase('Continuer', 'Continue');
  next.onclick = () => finale.close();
  finale.onclose = () => {
    // A previous close event may be queued when a new celebration opens.
    if (!finale.open) clearFireworks();
  };
  if (!reducedMotion) {
    addFireworks($('fireworks'));
    addConfetti($('fireworks'), 32);
  }
  finale.showModal();
  next.focus();
}

export function celebrateReward(kind, rewards) {
  clearCelebration();
  const progress = phrase(rewards.stars + ' / ' + rewards.total + ' étoiles', rewards.stars + ' / ' + rewards.total + ' stars');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (kind === 'trophy') {
    celebrateTrophy(progress, reducedMotion);
    return;
  }
  const messages = {
    star: [phrase('Bravo, une étoile !', 'Well done, a star!'), phrase('Double page terminée !', 'Spread complete!')],
    medal: [phrase('Médaille débloquée !', 'Medal unlocked!'), phrase('Tu as terminé la moitié du livre !', 'You finished half the book!')],
  };
  if (!messages[kind]) return;
  const [title, caption] = messages[kind];
  const box = $('celebration');
  box.setAttribute('data-reward', kind);
  $('celebrationIcon').replaceChildren(rewardEmblem(kind));
  $('celebrationTitle').textContent = title;
  $('celebrationCaption').textContent = caption;
  $('celebrationProgress').textContent = progress;
  if (!reducedMotion) addConfetti($('celebrationConfetti'), kind === 'medal' ? 26 : 16);
  box.hidden = false;
  $('celebrationAnnouncement').textContent = title + ' ' + caption + ' ' + progress;
  timer = setTimeout(clearCelebration, 3600);
}

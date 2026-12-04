/* =========================================================
   POP CULTURE – game data (balloons, levels, tips)
   ========================================================= */
window.GAME_DATA = (function () {
  'use strict';

  // BLAST THESE – negative emotions. Popping = releasing pressure (points).
  // Order matters: later ones are introduced in later levels.
  const NEGATIVE = [
    { id: 'stress',      label: 'Stress',          color: '#ff5a36', face: '😫', pts: 10 },
    { id: 'anxiety',     label: 'Anxiety',         color: '#9b5de5', face: '😰', pts: 10 },
    { id: 'anger',       label: 'Anger',           color: '#e5243b', face: '😠', pts: 12 },
    { id: 'sadness',     label: 'Sadness',         color: '#3a7bd5', face: '😢', pts: 10 },
    { id: 'frustration', label: 'Frustration',     color: '#ff9f1c', face: '😤', pts: 12 },
    { id: 'overwhelm',   label: 'Overwhelm',       color: '#14b8a6', face: '😵', pts: 14 },
    { id: 'selfdoubt',   label: 'Self-Doubt',      color: '#64748b', face: '😟', pts: 15 },
    { id: 'procrast',    label: 'Procrastination', color: '#a0522d', face: '🥱', pts: 15 }
  ];

  // POP THESE – good vibes. Each one is a power-up (they are never "destroyed").
  const POSITIVE = [
    { id: 'happy',       label: 'Happy',       color: '#ffd60a', face: '😄', power: 'time',   desc: '+3 seconds (up to +15 s per level)' },
    { id: 'achievement', label: 'Achievement', color: '#f59e0b', face: '🏆', power: 'double', desc: '2× points for 6 seconds' },
    { id: 'inspiration', label: 'Inspiration', color: '#ff4fa3', face: '💡', power: 'slow',   desc: 'Slow-motion for 4 seconds' },
    { id: 'gratitude',   label: 'Gratitude',   color: '#22c55e', face: '🙏', power: 'bonus',  desc: '+50 bonus points' },
    { id: 'calm',        label: 'Calm',        color: '#7dd3fc', face: '😌', power: 'zen',    desc: 'Zen blast – pops every stress balloon on screen' },
    { id: 'teamwork',    label: 'Teamwork',    color: '#38bdf8', face: '🤝', power: 'frenzy', desc: 'Balloon frenzy: lots of balloons, no hazards for 3.5 s' }
  ];

  // AVOID THESE – the "bombs".
  const HAZARDS = [
    { id: 'deadline', label: 'Deadline', face: '⏰', effect: 'time',   desc: 'Lose 5 seconds & your boosts' },
    { id: 'burnout',  label: 'Burnout',  face: '🔥', effect: 'points', desc: 'Lose 100 points, your combo & boosts' }
  ];

  // 10 levels = one office week that gets busier.
  // interval: seconds between waves | wave: balloons per wave [min,max]
  // speed: throw speed | hazard/positive: chance per balloon | goal: score to pass
  const LEVELS = [
    { name: 'Monday Morning',     interval: 1.15, wave: [1, 2], speed: 0.85, hazard: 0.03, positive: 0.13, goal: 600 },
    { name: 'Inbox Overload',     interval: 1.05, wave: [1, 2], speed: 0.90, hazard: 0.05, positive: 0.13, goal: 750 },
    { name: 'Daily Stand-up',     interval: 0.95, wave: [1, 3], speed: 0.95, hazard: 0.06, positive: 0.12, goal: 900 },
    { name: 'Client Call',        interval: 0.90, wave: [1, 3], speed: 1.00, hazard: 0.08, positive: 0.12, goal: 1050 },
    { name: 'Lunch Rush',         interval: 0.85, wave: [2, 3], speed: 1.05, hazard: 0.09, positive: 0.12, goal: 1200 },
    { name: 'Performance Review', interval: 0.80, wave: [2, 3], speed: 1.10, hazard: 0.10, positive: 0.11, goal: 2000 },
    { name: 'Deadline Day',       interval: 0.75, wave: [2, 4], speed: 1.15, hazard: 0.12, positive: 0.11, goal: 1500 },
    { name: 'Quarter-End Crunch', interval: 0.70, wave: [2, 4], speed: 1.20, hazard: 0.13, positive: 0.10, goal: 1650 },
    { name: 'Product Launch',     interval: 0.66, wave: [2, 4], speed: 1.25, hazard: 0.14, positive: 0.10, goal: 1800 },
    { name: 'Friday 5 PM',        interval: 0.62, wave: [2, 5], speed: 1.30, hazard: 0.15, positive: 0.10, goal: 1350 }
  ];

  const TIPS = [
    'Micro-break: roll your shoulders back 5 times before the next level.',
    'Try box breathing: in for 4, hold 4, out 4, hold 4.',
    'Send a quick thank-you message to a teammate today.',
    'Hydration check! When did you last drink water?',
    '20-20-20: look 20 feet away for 20 seconds to rest your eyes.',
    'Name one small win from this week. It counts!',
    'Stand up and stretch for 30 seconds.',
    'Unclench your jaw and drop your shoulders. Better?',
    'Block 15 minutes of focus time on your calendar tomorrow.',
    'Step outside for some daylight at your next break.'
  ];

  const PASS_TITLES = ['Shift complete!', 'Nailed it!', 'Stress-free zone!', 'Crushing it!', 'Vibes restored!'];
  const FAIL_TITLES = ['So close!', 'Almost there!', 'One more try?', 'Shake it off!'];

  return { NEGATIVE, POSITIVE, HAZARDS, LEVELS, TIPS, PASS_TITLES, FAIL_TITLES };
})();

import { AssessmentQuestion } from '@/types/profile';

// 16-type personality questions. Not a validated instrument.
// Organized by dimension, 15 questions each (short mode uses first 5 per dimension)
// 7-point Likert scale: 1 = Strongly Disagree, 7 = Strongly Agree
// direction: 'positive' means agreement → higher score on that dimension

const personalityQuestions: AssessmentQuestion[] = [
  // === EXTRAVERSION (positive = more extraverted) ===
  { id: 'e1', text: 'I feel energized after spending time with a large group of people.', dimension: 'extraversion', direction: 'positive', category: 'personality' },
  { id: 'e2', text: 'I tend to initiate conversations with strangers.', dimension: 'extraversion', direction: 'positive', category: 'personality' },
  { id: 'e3', text: 'I prefer working in a team rather than alone.', dimension: 'extraversion', direction: 'positive', category: 'personality' },
  { id: 'e4', text: 'I enjoy being the center of attention at social events.', dimension: 'extraversion', direction: 'positive', category: 'personality' },
  { id: 'e5', text: 'I need significant alone time to recharge after socializing.', dimension: 'extraversion', direction: 'negative', category: 'personality' },
  { id: 'e6', text: 'I think out loud and process ideas through conversation.', dimension: 'extraversion', direction: 'positive', category: 'personality' },
  { id: 'e7', text: 'I am comfortable taking the lead in group discussions.', dimension: 'extraversion', direction: 'positive', category: 'personality' },
  { id: 'e8', text: 'I prefer to observe and listen before sharing my thoughts.', dimension: 'extraversion', direction: 'negative', category: 'personality' },
  { id: 'e9', text: 'I find small talk easy and enjoyable.', dimension: 'extraversion', direction: 'positive', category: 'personality' },
  { id: 'e10', text: 'I have a wide circle of acquaintances and friends.', dimension: 'extraversion', direction: 'positive', category: 'personality' },
  { id: 'e11', text: 'I prefer deep one-on-one conversations over group settings.', dimension: 'extraversion', direction: 'negative', category: 'personality' },
  { id: 'e12', text: 'I get restless when I spend too much time alone.', dimension: 'extraversion', direction: 'positive', category: 'personality' },
  { id: 'e13', text: 'I express my enthusiasm openly and visibly.', dimension: 'extraversion', direction: 'positive', category: 'personality' },
  { id: 'e14', text: 'I find networking events draining rather than stimulating.', dimension: 'extraversion', direction: 'negative', category: 'personality' },
  { id: 'e15', text: 'My best ideas come from brainstorming with others.', dimension: 'extraversion', direction: 'positive', category: 'personality' },

  // === INTUITION (positive = more intuitive) ===
  { id: 'n1', text: 'I am more interested in future possibilities than current realities.', dimension: 'intuition', direction: 'positive', category: 'personality' },
  { id: 'n2', text: 'I often see patterns and connections that others miss.', dimension: 'intuition', direction: 'positive', category: 'personality' },
  { id: 'n3', text: 'I prefer dealing with concrete facts rather than abstract theories.', dimension: 'intuition', direction: 'negative', category: 'personality' },
  { id: 'n4', text: 'I enjoy exploring hypothetical scenarios and "what if" questions.', dimension: 'intuition', direction: 'positive', category: 'personality' },
  { id: 'n5', text: 'I trust my gut instincts even when I cannot explain them logically.', dimension: 'intuition', direction: 'positive', category: 'personality' },
  { id: 'n6', text: 'I pay close attention to specific details and precise measurements.', dimension: 'intuition', direction: 'negative', category: 'personality' },
  { id: 'n7', text: 'I am drawn to metaphors and analogies when explaining things.', dimension: 'intuition', direction: 'positive', category: 'personality' },
  { id: 'n8', text: 'I prefer step-by-step instructions over general guidelines.', dimension: 'intuition', direction: 'negative', category: 'personality' },
  { id: 'n9', text: 'I get excited by new ideas even before understanding all the details.', dimension: 'intuition', direction: 'positive', category: 'personality' },
  { id: 'n10', text: 'I value practical experience more than theoretical knowledge.', dimension: 'intuition', direction: 'negative', category: 'personality' },
  { id: 'n11', text: 'I often think about the deeper meaning behind everyday events.', dimension: 'intuition', direction: 'positive', category: 'personality' },
  { id: 'n12', text: 'I notice when something is out of place in my physical environment.', dimension: 'intuition', direction: 'negative', category: 'personality' },
  { id: 'n13', text: 'I enjoy philosophical discussions more than practical problem-solving.', dimension: 'intuition', direction: 'positive', category: 'personality' },
  { id: 'n14', text: 'I learn best through hands-on experience rather than reading.', dimension: 'intuition', direction: 'negative', category: 'personality' },
  { id: 'n15', text: 'I often imagine how things could be different from how they are.', dimension: 'intuition', direction: 'positive', category: 'personality' },

  // === THINKING (positive = more thinking-oriented) ===
  { id: 't1', text: 'I make decisions based on logic and objective analysis.', dimension: 'thinking', direction: 'positive', category: 'personality' },
  { id: 't2', text: 'I believe honesty is more important than tactfulness.', dimension: 'thinking', direction: 'positive', category: 'personality' },
  { id: 't3', text: 'I am more affected by others\' feelings than by logical arguments.', dimension: 'thinking', direction: 'negative', category: 'personality' },
  { id: 't4', text: 'I can easily set aside personal feelings when making tough choices.', dimension: 'thinking', direction: 'positive', category: 'personality' },
  { id: 't5', text: 'I prioritize fairness and consistency over individual circumstances.', dimension: 'thinking', direction: 'positive', category: 'personality' },
  { id: 't6', text: 'I am naturally empathetic and feel what others are going through.', dimension: 'thinking', direction: 'negative', category: 'personality' },
  { id: 't7', text: 'I prefer to critique ideas rather than validate feelings.', dimension: 'thinking', direction: 'positive', category: 'personality' },
  { id: 't8', text: 'Harmony in relationships matters more to me than being right.', dimension: 'thinking', direction: 'negative', category: 'personality' },
  { id: 't9', text: 'I enjoy debating ideas even if it creates tension.', dimension: 'thinking', direction: 'positive', category: 'personality' },
  { id: 't10', text: 'I seek consensus and try to make everyone comfortable.', dimension: 'thinking', direction: 'negative', category: 'personality' },
  { id: 't11', text: 'I value competence and accuracy above personal warmth.', dimension: 'thinking', direction: 'positive', category: 'personality' },
  { id: 't12', text: 'I am often told I am too sensitive or emotional.', dimension: 'thinking', direction: 'negative', category: 'personality' },
  { id: 't13', text: 'I find it easy to give critical feedback without sugar-coating.', dimension: 'thinking', direction: 'positive', category: 'personality' },
  { id: 't14', text: 'I tend to consider the impact on people before the impact on efficiency.', dimension: 'thinking', direction: 'negative', category: 'personality' },
  { id: 't15', text: 'I approach problems by analyzing data rather than consulting feelings.', dimension: 'thinking', direction: 'positive', category: 'personality' },

  // === JUDGING (positive = more judging-oriented) ===
  { id: 'j1', text: 'I prefer having a clear plan before starting any project.', dimension: 'judging', direction: 'positive', category: 'personality' },
  { id: 'j2', text: 'I feel uncomfortable when things are left unresolved or open-ended.', dimension: 'judging', direction: 'positive', category: 'personality' },
  { id: 'j3', text: 'I enjoy being spontaneous and going with the flow.', dimension: 'judging', direction: 'negative', category: 'personality' },
  { id: 'j4', text: 'I make to-do lists and follow them consistently.', dimension: 'judging', direction: 'positive', category: 'personality' },
  { id: 'j5', text: 'I adapt easily when plans change at the last minute.', dimension: 'judging', direction: 'negative', category: 'personality' },
  { id: 'j6', text: 'I like to finish one task completely before starting another.', dimension: 'judging', direction: 'positive', category: 'personality' },
  { id: 'j7', text: 'I often start projects late because I keep exploring options.', dimension: 'judging', direction: 'negative', category: 'personality' },
  { id: 'j8', text: 'Having a routine makes me feel secure and productive.', dimension: 'judging', direction: 'positive', category: 'personality' },
  { id: 'j9', text: 'I prefer keeping my options open rather than committing early.', dimension: 'judging', direction: 'negative', category: 'personality' },
  { id: 'j10', text: 'I feel satisfied when I can check items off a list.', dimension: 'judging', direction: 'positive', category: 'personality' },
  { id: 'j11', text: 'I do my best work under pressure and close to deadlines.', dimension: 'judging', direction: 'negative', category: 'personality' },
  { id: 'j12', text: 'I believe rules and structure are essential for productivity.', dimension: 'judging', direction: 'positive', category: 'personality' },
  { id: 'j13', text: 'I enjoy exploring multiple approaches before choosing one.', dimension: 'judging', direction: 'negative', category: 'personality' },
  { id: 'j14', text: 'I am punctual and expect the same from others.', dimension: 'judging', direction: 'positive', category: 'personality' },
  { id: 'j15', text: 'I find strict schedules stifling rather than helpful.', dimension: 'judging', direction: 'negative', category: 'personality' },

  // === ASSERTIVE (positive = more assertive) ===
  { id: 'a1', text: 'I remain calm and composed even under significant stress.', dimension: 'assertive', direction: 'positive', category: 'personality' },
  { id: 'a2', text: 'I rarely second-guess decisions I have already made.', dimension: 'assertive', direction: 'positive', category: 'personality' },
  { id: 'a3', text: 'I worry frequently about whether I am doing a good enough job.', dimension: 'assertive', direction: 'negative', category: 'personality' },
  { id: 'a4', text: 'I feel confident in my abilities even when facing new challenges.', dimension: 'assertive', direction: 'positive', category: 'personality' },
  { id: 'a5', text: 'Criticism affects me deeply and lingers in my mind.', dimension: 'assertive', direction: 'negative', category: 'personality' },
  { id: 'a6', text: 'I am generally satisfied with where I am in life.', dimension: 'assertive', direction: 'positive', category: 'personality' },
  { id: 'a7', text: 'I tend to overthink and analyze my mistakes.', dimension: 'assertive', direction: 'negative', category: 'personality' },
  { id: 'a8', text: 'I believe things will work out even when the situation looks difficult.', dimension: 'assertive', direction: 'positive', category: 'personality' },
  { id: 'a9', text: 'I compare myself to others and often feel I fall short.', dimension: 'assertive', direction: 'negative', category: 'personality' },
  { id: 'a10', text: 'I handle unexpected problems without becoming anxious.', dimension: 'assertive', direction: 'positive', category: 'personality' },
  { id: 'a11', text: 'I am my own harshest critic.', dimension: 'assertive', direction: 'negative', category: 'personality' },
  { id: 'a12', text: 'I do not need external validation to feel good about my work.', dimension: 'assertive', direction: 'positive', category: 'personality' },
  { id: 'a13', text: 'Small setbacks can throw off my whole day.', dimension: 'assertive', direction: 'negative', category: 'personality' },
  { id: 'a14', text: 'I approach difficult conversations with confidence.', dimension: 'assertive', direction: 'positive', category: 'personality' },
  { id: 'a15', text: 'I frequently feel anxious about things I cannot control.', dimension: 'assertive', direction: 'negative', category: 'personality' },
];

export function getPersonalityQuestions(mode: 'short' | 'full'): AssessmentQuestion[] {
  if (mode === 'full') return personalityQuestions;
  // Short mode: first 5 per dimension
  const dimensions = ['extraversion', 'intuition', 'thinking', 'judging', 'assertive'];
  const short: AssessmentQuestion[] = [];
  for (const dim of dimensions) {
    const dimQuestions = personalityQuestions.filter(q => q.dimension === dim);
    short.push(...dimQuestions.slice(0, 5));
  }
  return short;
}

export default personalityQuestions;

import { AssessmentQuestion } from '@/types/profile';

// Original items written for PsycheAgent. They ask about the six themes of Moral
// Foundations Theory (Graham, Haidt, and colleagues) but do not reproduce the
// researchers' Moral Foundations Questionnaire, and they have not been validated.
// 6 foundations × 6 questions each = 36 total (short mode uses 3 per foundation, one of them reversed)
// Two question types per foundation: relevance + judgment
// 7-point Likert: 1 = Strongly Disagree / Not at all relevant, 7 = Strongly Agree / Extremely relevant

const moralQuestions: AssessmentQuestion[] = [
  // === CARE / HARM ===
  { id: 'c1', text: 'When I judge what someone did, I first ask who got hurt.', dimension: 'care', direction: 'positive', category: 'moral' },
  { id: 'c2', text: 'I am deeply moved when I see someone in distress.', dimension: 'care', direction: 'positive', category: 'moral' },
  { id: 'c3', text: 'Being kind to people who are struggling matters more than almost anything else.', dimension: 'care', direction: 'positive', category: 'moral' },
  { id: 'c4', text: 'It troubles me when people are insensitive to others\' pain.', dimension: 'care', direction: 'positive', category: 'moral' },
  { id: 'c5', text: 'I believe protecting vulnerable people should be a top priority for society.', dimension: 'care', direction: 'positive', category: 'moral' },
  { id: 'c6', text: 'I think people sometimes need to toughen up rather than expect sympathy.', dimension: 'care', direction: 'negative', category: 'moral' },

  // === FAIRNESS / CHEATING ===
  { id: 'f1', text: 'It bothers me when two people do the same thing and only one of them is held to account.', dimension: 'fairness', direction: 'positive', category: 'moral' },
  { id: 'f2', text: 'I believe everyone deserves to be treated equally regardless of their background.', dimension: 'fairness', direction: 'positive', category: 'moral' },
  { id: 'f3', text: 'A community cannot be good unless its rules work the same for everyone.', dimension: 'fairness', direction: 'positive', category: 'moral' },
  { id: 'f4', text: 'When people cheat or game the system, it bothers me more than most things.', dimension: 'fairness', direction: 'positive', category: 'moral' },
  { id: 'f5', text: 'I think rights and fair procedures matter more than outcomes.', dimension: 'fairness', direction: 'positive', category: 'moral' },
  { id: 'f6', text: 'Sometimes unequal treatment is necessary to achieve a greater good.', dimension: 'fairness', direction: 'negative', category: 'moral' },

  // === LOYALTY / BETRAYAL ===
  { id: 'l1', text: 'I believe loyalty to one\'s group is an important virtue.', dimension: 'loyalty', direction: 'positive', category: 'moral' },
  { id: 'l2', text: 'I would put up with a plan I dislike to keep my group united.', dimension: 'loyalty', direction: 'positive', category: 'moral' },
  { id: 'l3', text: 'Betraying your community or team is one of the worst things a person can do.', dimension: 'loyalty', direction: 'positive', category: 'moral' },
  { id: 'l4', text: 'I feel a strong sense of pride in the groups I belong to.', dimension: 'loyalty', direction: 'positive', category: 'moral' },
  { id: 'l5', text: 'I would back a close friend in public and save my criticism for later.', dimension: 'loyalty', direction: 'positive', category: 'moral' },
  { id: 'l6', text: 'Personal principles matter more to me than group solidarity.', dimension: 'loyalty', direction: 'negative', category: 'moral' },

  // === AUTHORITY / SUBVERSION ===
  { id: 'au1', text: 'Young people should learn to take guidance from parents, teachers, and leaders.', dimension: 'authority', direction: 'positive', category: 'moral' },
  { id: 'au2', text: 'I believe people should defer to those with more experience or expertise.', dimension: 'authority', direction: 'positive', category: 'moral' },
  { id: 'au3', text: 'I would follow a legitimate instruction from someone in charge even if I thought it was a mistake.', dimension: 'authority', direction: 'positive', category: 'moral' },
  { id: 'au4', text: 'Social hierarchies reflect natural differences in competence or responsibility.', dimension: 'authority', direction: 'positive', category: 'moral' },
  { id: 'au5', text: 'Traditions and established customs should be respected and preserved.', dimension: 'authority', direction: 'positive', category: 'moral' },
  { id: 'au6', text: 'Questioning authority is a sign of a healthy and engaged mind.', dimension: 'authority', direction: 'negative', category: 'moral' },

  // === SANCTITY / DEGRADATION ===
  { id: 's1', text: 'I believe some things are sacred and should not be treated casually.', dimension: 'sanctity', direction: 'positive', category: 'moral' },
  { id: 's2', text: 'People should strive to live in a way that is pure and dignified.', dimension: 'sanctity', direction: 'positive', category: 'moral' },
  { id: 's3', text: 'I am disgusted by people who act in degrading or undignified ways.', dimension: 'sanctity', direction: 'positive', category: 'moral' },
  { id: 's4', text: 'There are certain natural boundaries that should never be crossed.', dimension: 'sanctity', direction: 'positive', category: 'moral' },
  { id: 's5', text: 'Taking care of your body and mind is a moral responsibility.', dimension: 'sanctity', direction: 'positive', category: 'moral' },
  { id: 's6', text: 'I believe morality is about actions and consequences, not about purity.', dimension: 'sanctity', direction: 'negative', category: 'moral' },

  // === LIBERTY / OPPRESSION ===
  { id: 'li1', text: 'People should be free to make their own choices, even if others disagree.', dimension: 'liberty', direction: 'positive', category: 'moral' },
  { id: 'li2', text: 'Government or institutional overreach is one of the biggest threats to a good society.', dimension: 'liberty', direction: 'positive', category: 'moral' },
  { id: 'li3', text: 'I resist any attempt by others to control or dominate me.', dimension: 'liberty', direction: 'positive', category: 'moral' },
  { id: 'li4', text: 'Individual autonomy is more important than collective security.', dimension: 'liberty', direction: 'positive', category: 'moral' },
  { id: 'li5', text: 'I would rather accept some disorder than impose strict control on people.', dimension: 'liberty', direction: 'positive', category: 'moral' },
  { id: 'li6', text: 'Sometimes restricting individual freedoms is necessary for the common good.', dimension: 'liberty', direction: 'negative', category: 'moral' },
];

export function getMoralQuestions(mode: 'short' | 'full'): AssessmentQuestion[] {
  if (mode === 'full') return moralQuestions;
  // The reversed item balances out a habit of agreeing with everything.
  const foundations = ['care', 'fairness', 'loyalty', 'authority', 'sanctity', 'liberty'];
  const short: AssessmentQuestion[] = [];
  for (const f of foundations) {
    const fQuestions = moralQuestions.filter(q => q.dimension === f);
    short.push(...fQuestions.slice(0, 2), fQuestions.find(q => q.direction === 'negative')!);
  }
  return short;
}

export default moralQuestions;

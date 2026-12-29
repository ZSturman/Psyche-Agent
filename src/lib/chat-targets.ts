import { blueprintName, buildDefaultBlueprint, buildPresetBlueprint, generatePersona, SELF_BLUEPRINT } from '@/lib/transformer';
import { createEmptyProfile, deriveTypeCode, getAvailableAssessmentIds } from '@/lib/profile';
import {
  AgentPersona,
  ChatTargetKind,
  PersonaAvatar,
  PersonaPersonalityType,
  PRESET_AGENT_DEFINITIONS,
  PRESET_DISCLAIMER,
  SavedPersona,
  UserProfile,
} from '@/types/profile';

export interface ChatTargetOption {
  targetId: string;
  sourceId: string;
  kind: ChatTargetKind;
  label: string;
  subtitle?: string;
  summaryTag: string;
  description: string;
  tags?: string[];
  disclaimer?: string;
  starterPrompts: string[];
  persona: AgentPersona;
  avatar: PersonaAvatar | null;
  personalityType: PersonaPersonalityType | null;
}

export function buildChatTargetId(kind: ChatTargetKind, sourceId: string): string {
  return `${kind}:${sourceId}`;
}

function buildPresetProfile(): UserProfile {
  const profile = createEmptyProfile('Premade Persona Library');
  return {
    ...profile,
    metadata: {
      ...profile.metadata,
      id: 'preset-library-profile',
      name: 'Premade Persona Library',
      source: 'import',
    },
  };
}

export function getPremadeChatTargets(): ChatTargetOption[] {
  const presetProfile = buildPresetProfile();

  return PRESET_AGENT_DEFINITIONS.map((preset) => ({
    targetId: buildChatTargetId('preset', preset.id),
    sourceId: preset.id,
    kind: 'preset' as const,
    label: preset.label,
    subtitle: preset.subtitle,
    summaryTag: preset.summaryTag,
    description: preset.description,
    tags: preset.tags,
    disclaimer: PRESET_DISCLAIMER,
    starterPrompts: preset.starterPrompts,
    persona: generatePersona(presetProfile, buildPresetBlueprint(preset.id)),
    avatar: preset.avatar,
    personalityType: preset.personalityType,
  }));
}

export function getProfileChatTarget(
  profile: UserProfile,
  savedPersona: AgentPersona | null
): ChatTargetOption {
  const persona = savedPersona && savedPersona.profileId === profile.metadata.id
    ? savedPersona
    : generatePersona(profile, buildDefaultBlueprint(profile));

  const typeCode = deriveTypeCode(profile);
  const moduleCount = getAvailableAssessmentIds(profile).length;

  return {
    targetId: buildChatTargetId('profile', profile.metadata.id),
    sourceId: profile.metadata.id,
    kind: 'profile',
    label: 'Your Persona',
    summaryTag: typeCode === 'Not yet available' ? `${moduleCount} module${moduleCount === 1 ? '' : 's'}` : typeCode,
    description: persona.blueprint.label === SELF_BLUEPRINT
      ? 'Generated from the profile data you have already added.'
      : `Uses your saved ${persona.blueprint.label.toLowerCase()} setup.`,
    starterPrompts: [
      'Help me make a decision using the profile data I have already added.',
      'Explain how my current persona might approach this situation.',
      'What parts of my saved profile are shaping your advice right now?',
    ],
    persona,
    avatar: null,
    personalityType: null,
  };
}

export function getChatTargets(
  profile: UserProfile | null,
  savedPersona: AgentPersona | null,
  savedCopies: SavedPersona[] = []
): ChatTargetOption[] {
  // People's own personas come first, so they need not be hunted for behind the premade ones.
  const targets: ChatTargetOption[] = [];

  if (profile) {
    targets.push(getProfileChatTarget(profile, savedPersona));
  }
  for (const { id, name, persona } of savedCopies) {
    targets.push({
      targetId: buildChatTargetId('saved', id),
      sourceId: id,
      kind: 'saved',
      label: name,
      summaryTag: blueprintName(persona.blueprint.label),
      description: 'A persona you saved in the workbench.',
      starterPrompts: ['Help me think through a decision.', 'What matters most to you, and why?'],
      persona,
      avatar: null,
      personalityType: null,
    });
  }

  return [...targets, ...getPremadeChatTargets()];
}

export function pickRandomPremadeTargetId(): string {
  const targets = getPremadeChatTargets();
  return targets[Math.floor(Math.random() * targets.length)]?.targetId ?? buildChatTargetId('preset', PRESET_AGENT_DEFINITIONS[0].id);
}

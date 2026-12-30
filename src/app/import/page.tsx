'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import ClientOnly from '@/components/ui/ClientOnly';
import DraftField from '@/components/ui/DraftField';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  FileJson,
  PencilLine,
  RefreshCcw,
  Save,
  TextCursorInput,
  Upload,
} from 'lucide-react';
import {
  ASSESSMENT_DEFINITIONS_ARRAY,
  AssessmentFieldValue,
  AssessmentStatus,
  AssessmentSystemId,
  UserProfile,
} from '@/types/profile';
import {
  buildPersonalityPlaceholderFromTypeCode,
  clearAssessment,
  createEmptyProfile,
  describeAssessmentSummary,
  getAssessmentStatusLabel,
  getEffectiveWorldviewValue,
  updateAssessment,
  updateWorldviewSignal,
} from '@/lib/profile';
import { importProfileJSON, loadProfile, saveProfile } from '@/lib/storage';

const MANUAL_GROUPS: {
  id: string;
  title: string;
  description: string;
  assessmentIds: AssessmentSystemId[];
}[] = [
  {
    id: 'traits',
    title: 'Traits & values',
    description: 'Core personality and moral dimensions.',
    assessmentIds: ['personality16', 'moralFoundations', 'bigFive', 'hexaco'],
  },
  {
    id: 'strengths',
    title: 'Strengths & interests',
    description: 'Motivators, strengths, and career-interest signals.',
    assessmentIds: ['viaStrengths', 'riasec'],
  },
  {
    id: 'wellbeing',
    title: 'Relationships & wellbeing',
    description: 'Scores from tests you took elsewhere. They are not a mental-health check. If you chat with a character built from your profile, they go to the AI provider with it, so leave out anything you want to keep private.',
    assessmentIds: ['attachment', 'perma', 'basicNeeds'],
  },
];

function badgeClass(status: AssessmentStatus) {
  if (status === 'measured') return 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300';
  if (status === 'placeholder') return 'bg-amber-500/10 text-amber-800 dark:text-amber-300';
  return 'bg-muted text-muted-foreground';
}

function getFieldChipLabels(assessmentId: AssessmentSystemId) {
  const definition = ASSESSMENT_DEFINITIONS_ARRAY.find((item) => item.id === assessmentId);
  return definition?.fieldDefinitions.map((field) => field.label) || [];
}

function ImportWorkspace() {
  const router = useRouter();
  const [draftProfile, setDraftProfile] = useState<UserProfile>(() => loadProfile() || createEmptyProfile('Imported Profile'));
  const [entryMode, setEntryMode] = useState<'import' | 'manual'>('import');
  const [expandedGroupIds, setExpandedGroupIds] = useState<string[]>([]);
  const [expandedModuleIds, setExpandedModuleIds] = useState<AssessmentSystemId[]>([]);
  const [typeCode, setTypeCode] = useState('');
  const [jsonText, setJsonText] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const worldview = useMemo(() => ({
    political: getEffectiveWorldviewValue(draftProfile.worldview.political),
    religious: getEffectiveWorldviewValue(draftProfile.worldview.religious),
  }), [draftProfile]);

  function openManualEditor(assessmentId: AssessmentSystemId) {
    const group = MANUAL_GROUPS.find((candidate) => candidate.assessmentIds.includes(assessmentId));
    setEntryMode('manual');
    if (group) {
      setExpandedGroupIds((current) => (
        current.includes(group.id) ? current : [...current, group.id]
      ));
    }
    setExpandedModuleIds((current) => (
      current.includes(assessmentId) ? current : [...current, assessmentId]
    ));
  }

  function handleTypeCodeImport() {
    const cleaned = typeCode.trim().toUpperCase().replace(/[-\s]/g, '');
    if (!/^[EI][SN][TF][JP][AT]?$/.test(cleaned)) {
      setMessage({ type: 'error', text: 'Use a four-letter type code such as INTJ or ENFP.' });
      return;
    }

    const placeholder = buildPersonalityPlaceholderFromTypeCode(cleaned);
    setDraftProfile((current) =>
      updateAssessment(current, 'personality16', placeholder.values, 'type-code', {
        fieldStatuses: placeholder.fieldStatuses,
        summary: placeholder.summary,
        note: 'These values were scaffolded from a type code, so they remain placeholder data until replaced with measured scores.',
      })
    );
    setMessage({
      type: 'success',
      text: 'Your type code was added as placeholder data. It can shape chat right away, but it is not counted as measured scores.',
    });
  }

  function updateModuleField(
    assessmentId: AssessmentSystemId,
    fieldKey: string,
    value: AssessmentFieldValue
  ) {
    setDraftProfile((current) => {
      const fields = Object.entries(current.assessments[assessmentId].fields);
      const currentValues = Object.fromEntries(fields.map(([key, field]) => [key, field.value]));
      // Editing one field must not turn the module's other placeholders into measured scores.
      const fieldStatuses = Object.fromEntries(
        fields.filter(([key]) => key !== fieldKey).map(([key, field]) => [key, field.provenance.status])
      );

      return updateAssessment(
        current,
        assessmentId,
        {
          ...currentValues,
          [fieldKey]: value,
        },
        'manual',
        {
          fieldStatuses,
          summary: `Manually entered ${current.assessments[assessmentId].title} details`,
          note: 'These values were entered manually from an existing report or personal notes.',
        }
      );
    });
  }

  function handleWorldviewChange(channel: 'political' | 'religious', value: string) {
    setDraftProfile((current) => updateWorldviewSignal(current, channel, value));
  }

  function handleJsonImport() {
    try {
      const imported = importProfileJSON(jsonText);
      setDraftProfile(imported);
      setMessage({ type: 'success', text: 'The JSON profile was loaded into the add-data workspace.' });
    } catch (error) {
      const text = error instanceof Error ? error.message : 'Invalid JSON import.';
      setMessage({ type: 'error', text });
    }
  }

  function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      try {
        const imported = importProfileJSON(String(loadEvent.target?.result ?? ''));
        setDraftProfile(imported);
        setMessage({ type: 'success', text: `Loaded ${file.name} into the add-data workspace.` });
      } catch (error) {
        const text = error instanceof Error ? error.message : 'Invalid JSON upload.';
        setMessage({ type: 'error', text });
      }
    };
    reader.readAsText(file);
  }

  function handleSave() {
    saveProfile(draftProfile);
    router.push('/profile');
  }

  return (
    <div className="flex flex-1 flex-col px-4 py-10">
      <div className="mx-auto w-full max-w-3xl">
        <h1 className="text-xl font-semibold">Add Data</h1>
        <p className="mt-1 text-sm text-muted-foreground">Import existing results or enter fields manually. Placeholder, measured, and missing data stay clearly separate.</p>

        <div className="mt-8 inline-flex rounded-2xl border border-border bg-card p-1">
          <button
            aria-pressed={entryMode === 'import'}
            onClick={() => setEntryMode('import')}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
              entryMode === 'import' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Import existing results
          </button>
          <button
            aria-pressed={entryMode === 'manual'}
            onClick={() => setEntryMode('manual')}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
              entryMode === 'manual' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Enter manually
          </button>
        </div>

        {message ? (
          <div
            role="status"
            className={`mt-6 rounded-2xl px-5 py-4 text-sm ${
              message.type === 'error' ? 'bg-destructive/10 text-destructive' : 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
            }`}
          >
            {message.text}
          </div>
        ) : null}

        {entryMode === 'import' ? (
          <div className="mt-8 space-y-8">
            <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="rounded-[1.75rem] border border-border bg-card p-6 shadow-sm">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                  <TextCursorInput className="h-4 w-4" />
                  Quick shortcut
                </div>
                <h2 className="mt-2 text-xl font-semibold">Type code</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Use this when you know your four-letter type but not the scores behind it. The scores the app fills in are labeled as placeholder data.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <input
                    value={typeCode}
                    onChange={(event) => setTypeCode(event.target.value.toUpperCase())}
                    placeholder="INTJ"
                    aria-label="Type code"
                    size={4}
                    className="min-w-0 flex-1 rounded-2xl border border-border bg-background px-4 py-3 text-lg font-mono tracking-[0.2em] focus:border-primary focus:outline-none"
                  />
                  <button
                    onClick={handleTypeCodeImport}
                    className="rounded-2xl bg-primary px-5 py-3 font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                  >
                    Import
                  </button>
                </div>
              </div>

              <div className="rounded-[1.75rem] border border-border bg-card p-6 shadow-sm">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                  <FileJson className="h-4 w-4" />
                  Restore or merge a saved profile
                </div>
                <h2 className="mt-2 text-xl font-semibold">JSON import</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Paste a PsycheAgent export, or upload a legacy file and let the app migrate it into the current modular format.
                </p>
                <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
                  <textarea
                    aria-label="Profile JSON"
                    value={jsonText}
                    onChange={(event) => setJsonText(event.target.value)}
                    rows={8}
                    className="rounded-2xl border border-border bg-background p-4 font-mono text-sm focus:border-primary focus:outline-none"
                    placeholder={`{\n  "version": 2,\n  "assessments": { ... },\n  "worldview": { ... },\n  "metadata": { ... }\n}`}
                  />
                  <div className="flex flex-col gap-3">
                    <button
                      onClick={handleJsonImport}
                      className="rounded-2xl bg-primary px-5 py-3 font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                    >
                      Load JSON
                    </button>
                    <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-border px-5 py-4 text-sm font-medium transition-colors hover:border-primary">
                      <Upload className="h-4 w-4" />
                      Upload file
                      <input type="file" accept=".json" onChange={handleFileUpload} className="sr-only" />
                    </label>
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-[1.75rem] border border-border bg-card p-6 shadow-sm">
              <h2 className="text-xl font-semibold">Use external sources, then bring back what you have</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                This path is for importing existing results. Open the outside questionnaire or resource, then return here only with the fields you actually want to store.
              </p>

              <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {ASSESSMENT_DEFINITIONS_ARRAY.map((definition) => (
                  <div
                    key={definition.id}
                    className="rounded-3xl border border-border bg-background p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-foreground">{definition.title}</div>
                        <p className="mt-2 text-sm leading-6 text-muted-foreground">{definition.description}</p>
                      </div>
                      <span className={`rounded-full px-3 py-1 text-xs font-medium ${badgeClass(draftProfile.assessments[definition.id].status)}`}>
                        {getAssessmentStatusLabel(draftProfile.assessments[definition.id].status)}
                      </span>
                    </div>

                    <div className="mt-4 text-xs text-muted-foreground">
                      You can bring back: {getFieldChipLabels(definition.id).slice(0, 4).join(', ')}
                      {definition.fieldDefinitions.length > 4 ? ', and more.' : '.'}
                    </div>

                    <div className="mt-5 flex flex-col gap-3">
                      {definition.externalLinks?.map((link) => (
                        <a
                          key={link.url}
                          href={link.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 text-sm font-medium transition-colors hover:bg-muted"
                        >
                          <span>{link.label}</span>
                          <ArrowUpRight className="h-4 w-4" />
                        </a>
                      ))}
                      <button
                        onClick={() => openManualEditor(definition.id)}
                        className="inline-flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 text-sm font-medium transition-colors hover:bg-muted"
                      >
                        <span>Enter details manually</span>
                        <PencilLine className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        ) : (
          <div className="mt-8 space-y-8">
            <section className="rounded-[1.75rem] border border-border bg-card p-6 shadow-sm">
              <h2 className="text-xl font-semibold">Manual entry</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Use this path when you are typing values in directly. Each module shows exactly which fields you can provide before you open the form.
              </p>

              <div className="mt-6 space-y-4">
                {MANUAL_GROUPS.map((group) => {
                  const isGroupExpanded = expandedGroupIds.includes(group.id);

                  return (
                    <section key={group.id} className="rounded-3xl border border-border bg-background">
                      <button
                        aria-expanded={isGroupExpanded}
                        onClick={() => setExpandedGroupIds((current) => (
                          current.includes(group.id)
                            ? current.filter((item) => item !== group.id)
                            : [...current, group.id]
                        ))}
                        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                      >
                        <div>
                          <div className="text-sm font-semibold text-foreground">{group.title}</div>
                          <p className="mt-1 text-sm text-muted-foreground">{group.description}</p>
                        </div>
                        {isGroupExpanded ? <ChevronUp className="h-5 w-5 text-muted-foreground" /> : <ChevronDown className="h-5 w-5 text-muted-foreground" />}
                      </button>

                      {isGroupExpanded ? (
                        <div className="border-t border-border px-5 py-5">
                          <div className="space-y-4">
                            {group.assessmentIds.map((assessmentId) => {
                              const definition = ASSESSMENT_DEFINITIONS_ARRAY.find((item) => item.id === assessmentId)!;
                              const assessmentModule = draftProfile.assessments[assessmentId];
                              const isModuleExpanded = expandedModuleIds.includes(assessmentId);

                              return (
                                <section key={assessmentId} className="rounded-3xl border border-border bg-card">
                                  <button
                                    aria-expanded={isModuleExpanded}
                                    onClick={() => setExpandedModuleIds((current) => (
                                      current.includes(assessmentId)
                                        ? current.filter((item) => item !== assessmentId)
                                        : [...current, assessmentId]
                                    ))}
                                    className="flex w-full items-start justify-between gap-4 px-5 py-5 text-left"
                                  >
                                    <div className="max-w-3xl">
                                      <div className="flex items-center gap-3">
                                        <div className="text-sm font-semibold text-foreground">{definition.title}</div>
                                        <span className={`rounded-full px-3 py-1 text-xs font-medium ${badgeClass(assessmentModule.status)}`}>
                                          {getAssessmentStatusLabel(assessmentModule.status)}
                                        </span>
                                      </div>
                                      <p className="mt-2 text-sm leading-6 text-muted-foreground">
                                        {describeAssessmentSummary(assessmentModule)}
                                      </p>
                                      <div className="mt-3 flex flex-wrap gap-2">
                                        {definition.fieldDefinitions.map((field) => (
                                          <span
                                            key={field.key}
                                            className="rounded-full border border-border bg-background px-3 py-1 text-xs text-muted-foreground"
                                          >
                                            {field.label}
                                          </span>
                                        ))}
                                      </div>
                                    </div>
                                    {isModuleExpanded ? <ChevronUp className="h-5 w-5 shrink-0 text-muted-foreground" /> : <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground" />}
                                  </button>

                                  {isModuleExpanded ? (
                                    <div className="border-t border-border px-5 py-5">
                                      {definition.externalLinks?.length ? (
                                        <div className="mb-5 flex flex-wrap gap-2">
                                          {definition.externalLinks.map((link) => (
                                            <a
                                              key={link.url}
                                              href={link.url}
                                              target="_blank"
                                              rel="noreferrer"
                                              className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                            >
                                              {link.label}
                                              <ArrowUpRight className="h-3.5 w-3.5" />
                                            </a>
                                          ))}
                                        </div>
                                      ) : null}

                                      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                                        {definition.fieldDefinitions.map((fieldDefinition) => {
                                          const field = assessmentModule.fields[fieldDefinition.key];
                                          const currentValue = field?.value;
                                          const commonClassName = 'w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none';

                                          return (
                                            <div key={fieldDefinition.key} className="rounded-2xl border border-border/80 bg-background/60 p-4">
                                              <div className="flex items-start justify-between gap-3">
                                                <div>
                                                  <div className="font-medium text-foreground">{fieldDefinition.label}</div>
                                                  <p className="mt-1 text-xs leading-5 text-muted-foreground">{fieldDefinition.description}</p>
                                                </div>
                                                <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${badgeClass(field.provenance.status)}`}>
                                                  {field.provenance.status}
                                                </span>
                                              </div>

                                              <div className="mt-4">
                                                {fieldDefinition.kind === 'number' ? (
                                                  <input
                                                    type="number"
                                                    aria-label={fieldDefinition.label}
                                                    min={fieldDefinition.min ?? 0}
                                                    max={fieldDefinition.max ?? 100}
                                                    value={typeof currentValue === 'number' ? currentValue : ''}
                                                    onChange={(event) => {
                                                      const value = event.target.value === '' ? null : Number(event.target.value);
                                                      updateModuleField(definition.id, fieldDefinition.key, value);
                                                    }}
                                                    className={commonClassName}
                                                  />
                                                ) : fieldDefinition.kind === 'list' ? (
                                                  <DraftField
                                                    label={fieldDefinition.label}
                                                    value={Array.isArray(currentValue) ? currentValue : []}
                                                    onChange={(text) => updateModuleField(definition.id, fieldDefinition.key, text)}
                                                    placeholder={fieldDefinition.placeholder}
                                                    rows={3}
                                                    className={`${commonClassName} resize-y`}
                                                  />
                                                ) : fieldDefinition.options?.length ? (
                                                  <select
                                                    aria-label={fieldDefinition.label}
                                                    value={typeof currentValue === 'string' ? currentValue : ''}
                                                    onChange={(event) => updateModuleField(definition.id, fieldDefinition.key, event.target.value || null)}
                                                    className={commonClassName}
                                                  >
                                                    <option value="">Not provided</option>
                                                    {fieldDefinition.options.map((option) => (
                                                      <option key={option} value={option}>{option}</option>
                                                    ))}
                                                  </select>
                                                ) : (
                                                  <DraftField
                                                    label={fieldDefinition.label}
                                                    value={typeof currentValue === 'string' ? currentValue : ''}
                                                    onChange={(text) => updateModuleField(definition.id, fieldDefinition.key, text)}
                                                    placeholder={fieldDefinition.placeholder}
                                                    className={commonClassName}
                                                  />
                                                )}
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>

                                      <div className="mt-5 flex flex-wrap gap-3">
                                        <button
                                          onClick={() => setDraftProfile((current) => clearAssessment(current, definition.id))}
                                          className="rounded-2xl border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
                                        >
                                          Clear module
                                        </button>
                                      </div>
                                    </div>
                                  ) : null}
                                </section>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}
                    </section>
                  );
                })}
              </div>
            </section>

            <section className="rounded-[1.75rem] border border-border bg-card p-6 shadow-sm">
              <h2 className="text-xl font-semibold">Worldview details</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Political and religious details sit outside the assessment modules. They are optional and sensitive. Only a view you type here is used in prompts; suggestions are never sent.
              </p>
              <div className="mt-5 grid gap-5 lg:grid-cols-2">
                {(['political', 'religious'] as const).map((channel) => {
                  const signal = draftProfile.worldview[channel];
                  const effective = worldview[channel];

                  return (
                    <div key={channel} className="rounded-3xl border border-border bg-background p-5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="font-medium capitalize text-foreground">{channel} worldview</div>
                        <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                          effective.source === 'manual'
                            ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                            : effective.source === 'inferred'
                            ? 'bg-sky-500/10 text-sky-800 dark:text-sky-300'
                            : 'bg-muted text-muted-foreground'
                        }`}>
                          {effective.source === 'manual' ? 'Stated by you' : effective.source === 'inferred' ? 'Suggestion' : 'Not stated'}
                        </span>
                      </div>
                      <DraftField
                        label={`${channel === 'political' ? 'Political' : 'Religious'} worldview`}
                        value={signal.manualValue}
                        onChange={(text) => handleWorldviewChange(channel, text)}
                        placeholder={channel === 'political' ? 'e.g. center-left, libertarian, communitarian' : 'e.g. secular humanist, Catholic, spiritually eclectic'}
                        className="mt-4 w-full rounded-2xl border border-border bg-card px-4 py-3 text-sm focus:border-primary focus:outline-none"
                      />
                      <div className="mt-4 rounded-2xl border border-border bg-card px-4 py-3 text-sm">
                        <div className="font-medium text-foreground">
                          {effective.source === 'inferred' ? 'Suggestion, not used' : 'Used in prompts'}
                        </div>
                        <p className="mt-1 text-muted-foreground">
                          {effective.value ?? 'Nothing yet.'}
                          {effective.source === 'inferred' && effective.reason ? `. ${effective.reason}` : ''}
                        </p>
                        {effective.source === 'inferred' && effective.value ? (
                          <button
                            type="button"
                            onClick={() => handleWorldviewChange(channel, effective.value!)}
                            className="mt-2 rounded-full border border-border px-3 py-1 text-xs font-medium hover:bg-muted"
                          >
                            Use this as my view
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-4 flex flex-wrap gap-2 text-sm">
                {draftProfile.worldview.externalLinks.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    {link.label}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                ))}
              </div>
            </section>
          </div>
        )}

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm leading-6 text-muted-foreground">
            Saving keeps measured results, placeholders, missing modules, and worldview signals distinct so the rest of the app can treat them honestly.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setDraftProfile(createEmptyProfile('Imported Profile'))}
              className="inline-flex items-center gap-2 rounded-2xl border border-border px-5 py-3 font-medium transition-colors hover:bg-muted"
            >
              <RefreshCcw className="h-4 w-4" />
              Reset draft
            </button>
            <button
              onClick={handleSave}
              className="inline-flex items-center gap-2 rounded-2xl bg-primary px-6 py-3 font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              <Save className="h-4 w-4" />
              Save profile
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ImportPage() {
  return (
    <ClientOnly>
      <ImportWorkspace />
    </ClientOnly>
  );
}

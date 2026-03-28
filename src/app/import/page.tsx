'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ASSESSMENT_DEFINITIONS_ARRAY,
  AssessmentStatus,
  AssessmentFieldValue,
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

function badgeClass(status: AssessmentStatus) {
  if (status === 'measured') return 'bg-emerald-500/10 text-emerald-700';
  if (status === 'placeholder') return 'bg-amber-500/10 text-amber-700';
  return 'bg-muted text-muted-foreground';
}

export default function ImportPage() {
  const router = useRouter();
  const [draftProfile, setDraftProfile] = useState<UserProfile>(() => loadProfile() || createEmptyProfile('Imported Profile'));
  const [typeCode, setTypeCode] = useState('');
  const [jsonText, setJsonText] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const worldview = useMemo(() => ({
    political: getEffectiveWorldviewValue(draftProfile.worldview.political),
    religious: getEffectiveWorldviewValue(draftProfile.worldview.religious),
  }), [draftProfile]);

  const handleTypeCodeImport = () => {
    const cleaned = typeCode.trim().toUpperCase().replace(/[-\s]/g, '');
    if (!/^[EI][SN][TF][JP][AT]?$/.test(cleaned)) {
      setMessage({ type: 'error', text: 'Use a valid 16P type code such as INTJ, ENFP-A, or ISTP-T.' });
      return;
    }

    const placeholder = buildPersonalityPlaceholderFromTypeCode(cleaned);
    setDraftProfile((current) =>
      updateAssessment(current, 'personality16', placeholder.values, 'type-code', {
        fieldStatuses: placeholder.fieldStatuses,
        summary: placeholder.summary,
        note: 'Numeric dimensions were scaffolded from an imported type code rather than measured directly.',
      })
    );
    setMessage({
      type: 'success',
      text: '16 Personalities placeholder values were generated from the imported type code. They will stay marked as default-only until you replace them with measured scores.',
    });
  };

  const updateModuleField = (
    assessmentId: AssessmentSystemId,
    fieldKey: string,
    value: AssessmentFieldValue
  ) => {
    setDraftProfile((current) => {
      const currentValues = Object.fromEntries(
        Object.entries(current.assessments[assessmentId].fields).map(([key, field]) => [key, field.value])
      );

      return updateAssessment(
        current,
        assessmentId,
        {
          ...currentValues,
          [fieldKey]: value,
        },
        'import',
        {
          summary: `Imported ${current.assessments[assessmentId].title} results`,
          note: 'Results were manually imported or copied into the modular profile editor.',
        }
      );
    });
  };

  const handleWorldviewChange = (channel: 'political' | 'religious', value: string) => {
    setDraftProfile((current) => updateWorldviewSignal(current, channel, value));
  };

  const handleJsonImport = () => {
    try {
      const imported = importProfileJSON(jsonText);
      setDraftProfile(imported);
      setMessage({ type: 'success', text: 'Imported JSON loaded into the modular profile editor.' });
    } catch (error) {
      const text = error instanceof Error ? error.message : 'Invalid JSON import.';
      setMessage({ type: 'error', text });
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      try {
        const imported = importProfileJSON(String(loadEvent.target?.result ?? ''));
        setDraftProfile(imported);
        setMessage({ type: 'success', text: `Loaded ${file.name} into the modular profile editor.` });
      } catch (error) {
        const text = error instanceof Error ? error.message : 'Invalid JSON upload.';
        setMessage({ type: 'error', text });
      }
    };
    reader.readAsText(file);
  };

  const handleSave = () => {
    saveProfile(draftProfile);
    router.push('/profile');
  };

  return (
    <div className="flex flex-1 flex-col px-4 py-10">
      <div className="mx-auto max-w-6xl w-full">
        <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <p className="text-sm uppercase tracking-[0.25em] text-primary mb-3">Import & Tune</p>
            <h1 className="text-3xl font-bold sm:text-4xl mb-3">Modular profile editor</h1>
            <p className="text-muted-foreground text-base sm:text-lg">
              Every assessment is optional and independent. Measured results, placeholder scaffolds, missing modules, and inferred worldview hints all stay visibly separate.
            </p>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
            <div className="text-sm uppercase tracking-[0.2em] text-muted-foreground mb-3">Quick import</div>
            <h2 className="text-xl font-semibold mb-2">16P type code</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Importing a type code creates default-only dimension values. They are useful for agent generation, but they do not count as measured numeric scores.
            </p>
            <div className="flex gap-3">
              <input
                value={typeCode}
                onChange={(event) => setTypeCode(event.target.value.toUpperCase())}
                placeholder="INTJ-A"
                className="flex-1 rounded-2xl border border-border bg-background px-4 py-3 text-lg font-mono tracking-[0.25em] focus:border-primary focus:outline-none"
              />
              <button
                onClick={handleTypeCodeImport}
                className="rounded-2xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
              >
                Add
              </button>
            </div>
          </div>
        </div>

        {message && (
          <div className={`mt-6 rounded-2xl px-5 py-4 text-sm ${
            message.type === 'error' ? 'bg-destructive/10 text-destructive' : 'bg-emerald-500/10 text-emerald-700'
          }`}>
            {message.text}
          </div>
        )}

        <div className="mt-8 grid gap-5">
          {ASSESSMENT_DEFINITIONS_ARRAY.map((definition) => {
            const assessmentModule = draftProfile.assessments[definition.id];

            return (
              <section key={definition.id} className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="max-w-3xl">
                    <div className="flex items-center gap-3 mb-3">
                      <span className="text-3xl">{definition.icon}</span>
                      <div>
                        <h2 className="text-xl font-semibold">{definition.title}</h2>
                        <p className="text-sm text-muted-foreground">{definition.description}</p>
                      </div>
                    </div>
                    <div className="rounded-2xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
                      <div className="font-medium text-foreground mb-1">{getAssessmentStatusLabel(assessmentModule.status)}</div>
                      <p>{describeAssessmentSummary(assessmentModule)}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className={`rounded-full px-3 py-1 text-xs font-medium ${badgeClass(assessmentModule.status)}`}>
                      {getAssessmentStatusLabel(assessmentModule.status)}
                    </span>
                    <button
                      onClick={() => setDraftProfile((current) => clearAssessment(current, definition.id))}
                      className="rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                {definition.externalLinks?.length ? (
                  <div className="mt-4 flex flex-wrap gap-2 text-sm">
                    {definition.externalLinks.map((link) => (
                      <a
                        key={link.url}
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-full bg-muted px-3 py-1.5 text-muted-foreground hover:text-foreground"
                      >
                        {link.label}
                      </a>
                    ))}
                  </div>
                ) : null}

                <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {definition.fieldDefinitions.map((fieldDefinition) => {
                    const field = assessmentModule.fields[fieldDefinition.key];
                    const commonClassName = 'w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none';
                    const currentValue = field?.value;

                    return (
                      <div key={fieldDefinition.key} className="rounded-2xl border border-border/70 bg-background/50 p-4">
                        <div className="flex items-start justify-between gap-3 mb-2">
                          <div>
                            <div className="font-medium">{fieldDefinition.label}</div>
                            <p className="text-xs text-muted-foreground mt-1">{fieldDefinition.description}</p>
                          </div>
                          <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${badgeClass(field.provenance.status)}`}>
                            {field.provenance.status}
                          </span>
                        </div>

                        {fieldDefinition.kind === 'number' ? (
                          <input
                            type="number"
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
                          <textarea
                            value={Array.isArray(currentValue) ? currentValue.join(', ') : ''}
                            onChange={(event) => updateModuleField(definition.id, fieldDefinition.key, event.target.value)}
                            placeholder={fieldDefinition.placeholder}
                            rows={3}
                            className={`${commonClassName} resize-y`}
                          />
                        ) : fieldDefinition.options?.length ? (
                          <select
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
                          <input
                            type="text"
                            value={typeof currentValue === 'string' ? currentValue : ''}
                            onChange={(event) => updateModuleField(definition.id, fieldDefinition.key, event.target.value)}
                            placeholder={fieldDefinition.placeholder}
                            className={commonClassName}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        <section className="mt-8 rounded-3xl border border-border bg-card p-6 shadow-sm">
          <h2 className="text-xl font-semibold mb-2">Worldview overrides</h2>
          <p className="text-sm text-muted-foreground mb-5">
            Political and religious differences live outside the assessment modules. They can be inferred softly from known data, then replaced with explicit manual values whenever you want.
          </p>
          <div className="grid gap-5 lg:grid-cols-2">
            {(['political', 'religious'] as const).map((channel) => {
              const signal = draftProfile.worldview[channel];
              const effective = worldview[channel];

              return (
                <div key={channel} className="rounded-2xl border border-border/70 bg-background/50 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-medium capitalize">{channel} worldview</h3>
                    <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                      effective.source === 'manual'
                        ? 'bg-emerald-500/10 text-emerald-700'
                        : effective.source === 'inferred'
                        ? 'bg-sky-500/10 text-sky-700'
                        : 'bg-muted text-muted-foreground'
                    }`}>
                      {effective.source === 'manual' ? 'Manual' : effective.source === 'inferred' ? 'Inferred' : 'Unknown'}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={signal.manualValue ?? ''}
                    onChange={(event) => handleWorldviewChange(channel, event.target.value)}
                    placeholder={channel === 'political' ? 'e.g. center-left, libertarian, communitarian' : 'e.g. secular humanist, Catholic, spiritually eclectic'}
                    className="mt-4 w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                  />
                  <div className="mt-4 rounded-2xl bg-muted/60 px-4 py-3 text-sm">
                    <div className="font-medium mb-1">Current effective signal</div>
                    <p className="text-muted-foreground">
                      {effective.value ?? 'No signal yet.'}
                      {effective.source === 'inferred' && effective.reason ? ` ${effective.reason}` : ''}
                    </p>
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
                className="rounded-full bg-muted px-3 py-1.5 text-muted-foreground hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
          </div>
        </section>

        <section className="mt-8 rounded-3xl border border-border bg-card p-6 shadow-sm">
          <h2 className="text-xl font-semibold mb-2">Import or restore JSON</h2>
          <p className="text-sm text-muted-foreground mb-5">
            Paste a modular export, or drop in an older two-assessment export and the app will migrate it for you.
          </p>
          <div className="grid gap-5 lg:grid-cols-[1fr_auto]">
            <textarea
              value={jsonText}
              onChange={(event) => setJsonText(event.target.value)}
              rows={10}
              className="rounded-2xl border border-border bg-background p-4 font-mono text-sm focus:border-primary focus:outline-none"
              placeholder={`{\n  "version": 2,\n  "assessments": { ... },\n  "worldview": { ... },\n  "metadata": { ... }\n}`}
            />
            <div className="flex flex-col gap-3">
              <button
                onClick={handleJsonImport}
                className="rounded-2xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
              >
                Load JSON
              </button>
              <label className="rounded-2xl border border-dashed border-border px-5 py-6 text-center text-sm font-medium cursor-pointer hover:border-primary/40 transition-colors">
                Upload file
                <input type="file" accept=".json" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>
          </div>
        </section>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Saving keeps measured results, placeholders, missing modules, and worldview signals distinct so the rest of the app can treat them correctly.
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => setDraftProfile(createEmptyProfile('Imported Profile'))}
              className="rounded-2xl border border-border px-5 py-3 font-medium hover:bg-muted transition-colors"
            >
              Reset draft
            </button>
            <button
              onClick={handleSave}
              className="rounded-2xl bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
            >
              Save modular profile
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

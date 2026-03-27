'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  PersonalityProfile,
  MoralProfile,
  PERSONALITY_DIMENSIONS,
  MORAL_FOUNDATIONS,
  typeCodeToProfile,
  PersonalityDimension,
  MoralFoundation,
} from '@/types/profile';
import { saveProfile, loadProfile, importProfileJSON, generateId } from '@/lib/storage';

type Tab = 'type-code' | 'sliders' | 'paste' | 'upload';

export default function ImportPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab>('type-code');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Type code state
  const [typeCode, setTypeCode] = useState('');

  // Slider state
  const [personality, setPersonality] = useState<PersonalityProfile>({
    extraversion: 50, intuition: 50, thinking: 50, judging: 50, assertive: 50,
  });
  const [moral, setMoral] = useState<MoralProfile>({
    care: 50, fairness: 50, loyalty: 50, authority: 50, sanctity: 50, liberty: 50,
  });

  // Paste state
  const [pastedText, setPastedText] = useState('');

  const tabs: { id: Tab; label: string }[] = [
    { id: 'type-code', label: 'Type Code' },
    { id: 'sliders', label: 'Sliders' },
    { id: 'paste', label: 'Paste JSON' },
    { id: 'upload', label: 'Upload File' },
  ];

  const saveAndNavigate = (p: PersonalityProfile, m: MoralProfile) => {
    const existing = loadProfile();
    saveProfile({
      personality: p,
      moral: m,
      metadata: {
        id: existing?.metadata.id || generateId(),
        name: existing?.metadata.name || 'Imported Profile',
        source: 'import',
        createdAt: existing?.metadata.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });
    router.push('/profile');
  };

  const handleTypeCode = () => {
    const cleaned = typeCode.trim().toUpperCase().replace(/[-\s]/g, '');
    if (!/^[EI][SN][TF][JP][AT]?$/.test(cleaned)) {
      setMessage({ type: 'error', text: 'Invalid type code. Expected format: INTJ, ENFP-A, ISTP-T, etc.' });
      return;
    }
    const p = typeCodeToProfile(typeCode);
    saveAndNavigate(p, moral);
  };

  const handleSliders = () => {
    saveAndNavigate(personality, moral);
  };

  const handlePaste = () => {
    try {
      const profile = importProfileJSON(pastedText);
      saveProfile(profile);
      router.push('/profile');
    } catch (e: unknown) {
      const errMsg = e instanceof Error ? e.message : 'Invalid JSON format';
      setMessage({ type: 'error', text: errMsg });
    }
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const profile = importProfileJSON(ev.target?.result as string);
        saveProfile(profile);
        router.push('/profile');
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : 'Invalid file format';
        setMessage({ type: 'error', text: errMsg });
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex flex-1 flex-col items-center px-4 py-12">
      <div className="mx-auto max-w-2xl w-full">
        <h1 className="mb-2 text-3xl font-bold text-center">Import Results</h1>
        <p className="mb-8 text-center text-muted-foreground">
          Enter your existing personality and moral foundations scores.
        </p>

        {/* Tabs */}
        <div className="flex gap-1 rounded-xl bg-muted p-1 mb-8">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => { setActiveTab(tab.id); setMessage(null); }}
              className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Message */}
        {message && (
          <div className={`mb-6 rounded-lg p-4 text-sm ${
            message.type === 'error' ? 'bg-destructive/10 text-destructive' : 'bg-green-500/10 text-green-600'
          }`}>
            {message.text}
          </div>
        )}

        {/* Type Code Tab */}
        {activeTab === 'type-code' && (
          <div className="rounded-xl border border-border bg-card p-8">
            <h2 className="mb-4 text-lg font-semibold">Enter Your 16 Personalities Type Code</h2>
            <p className="mb-6 text-sm text-muted-foreground">
              Enter a 4 or 5-letter type code (e.g., INTJ, ENFP-A, ISTP-T). Default scores of 65/35 will be assigned to each dimension, which you can fine-tune on the profile page.
            </p>
            <input
              type="text"
              value={typeCode}
              onChange={e => setTypeCode(e.target.value.toUpperCase())}
              placeholder="INTJ-A"
              maxLength={6}
              className="w-full rounded-lg border border-border bg-background px-4 py-3 text-2xl font-mono text-center tracking-widest focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
            <button
              onClick={handleTypeCode}
              disabled={typeCode.length < 4}
              className="mt-6 w-full rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40 transition-opacity"
            >
              Import Type Code
            </button>
          </div>
        )}

        {/* Sliders Tab */}
        {activeTab === 'sliders' && (
          <div className="space-y-8">
            <div className="rounded-xl border border-border bg-card p-8">
              <h2 className="mb-6 text-lg font-semibold">Personality Dimensions (0–100)</h2>
              <div className="space-y-6">
                {PERSONALITY_DIMENSIONS.map(dim => (
                  <div key={dim.key}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm text-muted-foreground">{dim.left}</span>
                      <span className="text-sm font-medium">{personality[dim.key]}</span>
                      <span className="text-sm text-muted-foreground">{dim.right}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={personality[dim.key]}
                      onChange={e => setPersonality(prev => ({ ...prev, [dim.key]: Number(e.target.value) }))}
                      className="w-full"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-8">
              <h2 className="mb-6 text-lg font-semibold">Moral Foundations (0–100)</h2>
              <div className="space-y-6">
                {MORAL_FOUNDATIONS.map(f => (
                  <div key={f.key}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium">{f.label}</span>
                      <span className="text-sm font-medium">{moral[f.key]}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={moral[f.key]}
                      onChange={e => setMoral(prev => ({ ...prev, [f.key]: Number(e.target.value) }))}
                      className="w-full"
                    />
                    <p className="text-xs text-muted-foreground mt-1">{f.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={handleSliders}
              className="w-full rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
            >
              Save Profile
            </button>
          </div>
        )}

        {/* Paste JSON Tab */}
        {activeTab === 'paste' && (
          <div className="rounded-xl border border-border bg-card p-8">
            <h2 className="mb-4 text-lg font-semibold">Paste Profile JSON</h2>
            <p className="mb-4 text-sm text-muted-foreground">
              Paste a previously exported PsycheAgent profile JSON.
            </p>
            <textarea
              value={pastedText}
              onChange={e => setPastedText(e.target.value)}
              placeholder={`{
  "personality": { "extraversion": 35, "intuition": 72, ... },
  "moral": { "care": 80, "fairness": 75, ... },
  "metadata": { ... }
}`}
              rows={12}
              className="w-full rounded-lg border border-border bg-background p-4 font-mono text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/20 resize-y"
            />
            <button
              onClick={handlePaste}
              disabled={!pastedText.trim()}
              className="mt-4 w-full rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40 transition-opacity"
            >
              Import JSON
            </button>
          </div>
        )}

        {/* Upload Tab */}
        {activeTab === 'upload' && (
          <div className="rounded-xl border border-border bg-card p-8 text-center">
            <h2 className="mb-4 text-lg font-semibold">Upload Profile File</h2>
            <p className="mb-6 text-sm text-muted-foreground">
              Upload a .json file previously exported from PsycheAgent.
            </p>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 border-dashed border-border px-8 py-12 hover:border-primary/40 transition-colors">
              <div className="text-center">
                <div className="text-3xl mb-2">📁</div>
                <p className="text-sm font-medium">Click to select a JSON file</p>
                <p className="text-xs text-muted-foreground mt-1">or drag and drop</p>
              </div>
              <input
                type="file"
                accept=".json"
                onChange={handleUpload}
                className="hidden"
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}

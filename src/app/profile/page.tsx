'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  PersonalityProfile,
  MoralProfile,
  UnifiedProfile,
  PERSONALITY_DIMENSIONS,
  MORAL_FOUNDATIONS,
  deriveTypeCode,
  PersonalityDimension,
  MoralFoundation,
} from '@/types/profile';
import { loadProfile, saveProfile, downloadJSON } from '@/lib/storage';
import ProfileRadarChart from '@/components/profile/RadarChart';

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UnifiedProfile | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const p = loadProfile();
    setProfile(p);
  }, []);

  if (!profile) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="text-center">
          <div className="text-5xl mb-4">📊</div>
          <h1 className="mb-2 text-2xl font-bold">No Profile Yet</h1>
          <p className="mb-6 text-muted-foreground">
            Take an assessment or import your results to see your profile here.
          </p>
          <div className="flex gap-4 justify-center">
            <button
              onClick={() => router.push('/assess')}
              className="rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
            >
              Take Assessment
            </button>
            <button
              onClick={() => router.push('/import')}
              className="rounded-xl border border-border px-6 py-3 font-semibold hover:bg-muted transition-colors"
            >
              Import Results
            </button>
          </div>
        </div>
      </div>
    );
  }

  const typeCode = deriveTypeCode(profile.personality);

  const handlePersonalityChange = (dim: PersonalityDimension, value: number) => {
    const updated = {
      ...profile,
      personality: { ...profile.personality, [dim]: value },
      metadata: { ...profile.metadata, updatedAt: new Date().toISOString() },
    };
    setProfile(updated);
    saveProfile(updated);
  };

  const handleMoralChange = (f: MoralFoundation, value: number) => {
    const updated = {
      ...profile,
      moral: { ...profile.moral, [f]: value },
      metadata: { ...profile.metadata, updatedAt: new Date().toISOString() },
    };
    setProfile(updated);
    saveProfile(updated);
  };

  const handleExport = () => {
    downloadJSON(profile, `psyche-agent-profile-${typeCode.toLowerCase()}.json`);
  };

  // Prepare chart data
  const personalityChartData = PERSONALITY_DIMENSIONS.map(d => ({
    dimension: d.label,
    value: profile.personality[d.key],
  }));

  const moralChartData = MORAL_FOUNDATIONS.map(f => ({
    dimension: f.label.split(' / ')[0],
    value: profile.moral[f.key],
  }));

  return (
    <div className="flex flex-1 flex-col px-4 py-8">
      <div className="mx-auto max-w-5xl w-full">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold">Your Profile</h1>
            <p className="text-muted-foreground">
              Type: <span className="font-mono font-semibold text-primary">{typeCode}</span>
              {' · '}
              <span className="text-xs">Updated {new Date(profile.metadata.updatedAt).toLocaleDateString()}</span>
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setEditing(!editing)}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
            >
              {editing ? 'Done Editing' : 'Edit Scores'}
            </button>
            <button
              onClick={handleExport}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
            >
              Export JSON
            </button>
            <button
              onClick={() => router.push('/agent')}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
            >
              Generate Agent →
            </button>
          </div>
        </div>

        {/* Charts */}
        <div className="grid gap-6 lg:grid-cols-2 mb-8">
          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="mb-4 text-lg font-semibold">Personality Dimensions</h2>
            <ProfileRadarChart data={personalityChartData} color="#8b5cf6" />
          </div>
          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="mb-4 text-lg font-semibold">Moral Foundations</h2>
            <ProfileRadarChart data={moralChartData} color="#f59e0b" />
          </div>
        </div>

        {/* Score Details */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Personality Scores */}
          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="mb-4 text-lg font-semibold">Personality Scores</h2>
            <div className="space-y-4">
              {PERSONALITY_DIMENSIONS.map(dim => (
                <div key={dim.key}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-muted-foreground">{dim.left}</span>
                    <span className="text-sm font-medium">{profile.personality[dim.key]}</span>
                    <span className="text-xs text-muted-foreground">{dim.right}</span>
                  </div>
                  {editing ? (
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={profile.personality[dim.key]}
                      onChange={e => handlePersonalityChange(dim.key, Number(e.target.value))}
                      className="w-full"
                    />
                  ) : (
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary/70 transition-all duration-300"
                        style={{ width: `${profile.personality[dim.key]}%` }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Moral Scores */}
          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="mb-4 text-lg font-semibold">Moral Foundation Scores</h2>
            <div className="space-y-4">
              {MORAL_FOUNDATIONS.map(f => (
                <div key={f.key}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium">{f.label}</span>
                    <span className="text-sm font-medium">{profile.moral[f.key]}</span>
                  </div>
                  {editing ? (
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={profile.moral[f.key]}
                      onChange={e => handleMoralChange(f.key, Number(e.target.value))}
                      className="w-full"
                    />
                  ) : (
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-accent/70 transition-all duration-300"
                        style={{ width: `${profile.moral[f.key]}%` }}
                      />
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground mt-0.5">{f.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

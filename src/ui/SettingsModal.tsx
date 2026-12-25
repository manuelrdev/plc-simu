import type { ReactNode } from 'react';
import { desktop, openPage, REPO } from '../bridge';
import { exportBackup, importBackup, openProjectsFolder } from '../files';
import { SPEEDS } from '../settings';
import { useStore } from '../store';
import { checkForUpdates, installUpdate, useUpdates, type UpdatePhase } from '../updates';
import { Badge, Button, Dialog, ProgressBar, Segmented } from './controls';
import type { IconName } from './icons';
import { Icon } from './icons';

export function SettingsModal() {
  const settings = useStore((s) => s.settings);
  const { configure, setSettingsOpen, setTourOpen, resetLabs, resetExams, notify } = useStore.getState();
  const projectsDir = useUpdates((s) => s.info?.projectsDir);
  const reset = () => {
    if (!window.confirm('Start all 20 labs over? This removes every wire, every program, all passed marks and all ticked steps, and it cannot be undone. Sandboxes, exam scores and files you have saved are kept.')) return;
    resetLabs();
    notify('All 20 labs were reset.');
  };
  const forgetExams = () => {
    if (!window.confirm('Delete all exam scores and the list of missed questions? This cannot be undone.')) return;
    resetExams();
    notify('All exam scores were deleted.');
  };

  return (
    <Dialog title="Settings" onClose={() => setSettingsOpen(false)}>
      <div className="min-h-0 space-y-4 overflow-y-auto p-4">
        <Section icon="refresh" title="GitHub updates"><Updates /></Section>
        <Section icon="sliders" title="Appearance & editor">
          <Row label="Theme">
            <Segmented label="Theme" value={settings.theme} onChange={(theme) => configure({ theme })}
              options={[{ id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }, { id: 'system', label: 'System' }]} />
          </Row>
          <Row label="Wire style" note="How wires are drawn on the relay trainer">
            <Segmented label="Wire style" value={settings.wireStyle} onChange={(wireStyle) => configure({ wireStyle })}
              options={[{ id: 'duct', label: 'Neat Duct' }, { id: 'jumper', label: 'Jumper Leads' }]} />
          </Row>
          <Row label="Show live address badges" note="Labels such as I:0/5 PE1 on the machine">
            <Switch label="Show live address badges" on={settings.badges} onChange={(badges) => configure({ badges })} />
          </Row>
          <Row label="Default simulation speed">
            <select aria-label="Default simulation speed" value={settings.speed} onChange={(e) => configure({ speed: Number(e.target.value) })}
              className="h-7 rounded-md border border-line bg-surface-2 px-2 text-xs font-medium">
              {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
            </select>
          </Row>
        </Section>
        <Section icon="academy" title="Guided learning">
          <Row label={'Show "Think First" prompts'} note="A question before each step in the lab guide">
            <Switch label="Show Think First prompts" on={settings.socratic} onChange={(socratic) => configure({ socratic })} />
          </Row>
          <Row label="Intro tour">
            <Button icon="play" onClick={() => { setSettingsOpen(false); setTourOpen(true); }}>Replay Intro Tour</Button>
          </Row>
        </Section>
        <Section icon="folder" title="Files & storage">
          {desktop && (
            <Row label="Projects folder" note={projectsDir}>
              <Button icon="folder" onClick={() => void openProjectsFolder()}>Open Folder</Button>
            </Row>
          )}
          <Row label="Backup" note="All 20 labs, the sandboxes and your progress in one file">
            <Button icon="download" onClick={() => void exportBackup()}>Export All Labs Backup (.plcsimu)</Button>
            <Button icon="upload" onClick={() => void importBackup()}>Import Backup</Button>
          </Row>
          <Row label="Lab progress" note="Removes all wires, programs and passed marks from the 20 labs">
            <Button variant="danger" icon="trash" onClick={reset}>Reset Lab Progress</Button>
          </Row>
          <Row label="Exam scores" note="Deletes the results of all unit exams and the final">
            <Button variant="danger" icon="trash" onClick={forgetExams}>Reset Exam Scores</Button>
          </Row>
        </Section>
      </div>
    </Dialog>
  );
}

function Section({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-surface-elevated px-4 py-3">
      <h3 className="mb-1 flex items-center gap-2 text-sm font-bold"><Icon name={icon} className="text-accent" />{title}</h3>
      {children}
    </section>
  );
}

function Row({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-line py-2 first-of-type:border-t-0">
      <div className="min-w-40 flex-1">
        <div className="font-medium">{label}</div>
        {note && <div className="text-xs wrap-anywhere text-muted">{note}</div>}
      </div>
      {children}
    </div>
  );
}

function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative h-5 w-9 rounded-full border transition-colors ${on ? 'border-primary bg-primary' : 'border-muted bg-surface-2'}`}>
      <span className={`absolute top-0.5 size-3.5 rounded-full transition-[left] ${on ? 'left-[1.1rem] bg-white' : 'left-0.5 bg-muted'}`} />
    </button>
  );
}

const PHASE: Record<UpdatePhase, { text: string; tone: 'neutral' | 'accent' | 'live' | 'danger' }> = {
  idle: { text: 'Not checked yet', tone: 'neutral' },
  checking: { text: 'Checking…', tone: 'accent' },
  current: { text: 'Up to date', tone: 'live' },
  available: { text: 'Update available', tone: 'accent' },
  working: { text: 'Downloading / Pulling…', tone: 'accent' },
  ready: { text: 'Ready to restart', tone: 'live' },
  error: { text: 'Error', tone: 'danger' },
};

function Updates() {
  const { info, phase, check, percent, log, error } = useUpdates();
  if (!desktop) {
    return (
      <>
        <Row label={`PLC-SIMU ${__APP_VERSION__}`} note="Running in a browser">
          <Button variant="primary" icon="external" onClick={() => openPage(`${REPO}/releases/latest`)}>Open Latest Release</Button>
        </Row>
        <p className="border-t border-line pt-2 text-xs text-muted">
          A web page cannot install programs. Get the newest desktop app from the release page, or reload this page to get
          the newest web version.
        </p>
      </>
    );
  }
  const busy = phase === 'checking' || phase === 'working';
  const found = check?.status === 'available' ? check : null;
  const git = !!info?.gitCommit;
  return (
    <>
      <Row label={`PLC-SIMU ${info?.version ?? ''}`}
        note={git ? `Local Git Repo · ${info.gitBranch} · ${info.gitCommit}` : 'Desktop App'}>
        <Badge tone={PHASE[phase].tone}>{phase === 'ready' && !git ? 'Ready to install' : PHASE[phase].text}</Badge>
        <Button variant={found ? 'default' : 'primary'} icon="refresh" disabled={busy} onClick={() => void checkForUpdates()}>
          Check for Updates / Pull Latest from GitHub
        </Button>
      </Row>
      {/* Always one line, so the answer to a check at start-up does not move the buttons below */}
      {!found && !error && (
        <p className="text-xs text-muted">
          {phase === 'current' ? `${git ? 'Commit' : 'Version'} ${check?.latest} is the newest one.` : phase === 'checking' ? 'Asking GitHub…' : 'New versions come from GitHub.'}
        </p>
      )}
      {error && <p role="alert" className="mt-1 rounded-md bg-danger-soft px-3 py-2 text-xs text-danger select-text">{error}</p>}

      {found?.mode === 'release' && (
        <div className="mt-1 rounded-md border border-line bg-surface-1 p-3">
          <strong>{found.latest}</strong>
          <span className="ml-2 text-xs text-muted">{new Date(found.date).toLocaleDateString(undefined, { dateStyle: 'long' })}</span>
          <p className="mt-1 max-h-40 overflow-y-auto text-xs whitespace-pre-wrap text-muted select-text">{found.notes.replaceAll('**', '') || 'No release notes.'}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {found.asset && phase !== 'ready' && (
              <Button variant="primary" icon="download" disabled={busy} onClick={() => void installUpdate()}>Download & Open Installer</Button>
            )}
            <Button icon="external" onClick={() => openPage(`${REPO}/releases/latest`)}>View on GitHub</Button>
          </div>
          {!found.asset && <p className="mt-2 text-xs text-warn">This release has no installer for your computer. Look on GitHub instead.</p>}
          {phase === 'ready' && <p className="mt-2 text-xs font-medium text-live">The download is in your Downloads folder. Close PLC-SIMU, then use it to install the new version.</p>}
        </div>
      )}
      {found?.mode === 'git' && phase !== 'ready' && (
        <div className="mt-1 rounded-md border border-line bg-surface-1 p-3">
          <strong>{found.commits.length} new {found.commits.length === 1 ? 'commit' : 'commits'} on main</strong>
          <ul className="mt-1 max-h-32 overflow-y-auto font-mono text-xs text-muted select-text">{found.commits.map((c) => <li key={c}>{c}</li>)}</ul>
          {found.blocked && <p className="mt-2 flex gap-1.5 rounded-md bg-warn-soft px-2 py-1.5 text-xs text-warn"><Icon name="alert" />{found.blocked}</p>}
          <Button className="mt-2" variant="primary" icon="download" disabled={busy || !!found.blocked} onClick={() => void installUpdate()}>Pull Latest & Rebuild</Button>
        </div>
      )}
      {phase === 'working' && percent !== null && (
        <div className="mt-2 flex items-center gap-2">
          <div className="flex-1"><ProgressBar value={percent} max={100} label="Download" /></div>
          <span className="w-10 text-right font-mono text-xs">{Math.round(percent)}%</span>
        </div>
      )}
      {log.length > 0 && <pre className="mt-2 max-h-32 overflow-auto rounded-md bg-[#0b1220] p-2 font-mono text-[11px] text-[#c9d6e8] select-text">{log.join('\n')}</pre>}
      {phase === 'ready' && git && <Button className="mt-2" variant="success" icon="refresh" onClick={() => void desktop!.relaunchApp()}>Relaunch App</Button>}
    </>
  );
}

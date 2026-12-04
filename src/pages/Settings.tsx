import { useEffect, useRef, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  Field,
  Segmented,
  Slider,
  Switch,
  TextInput,
  useToast,
} from '../components/ui';
import { Icon } from '../components/Icon';
import { useStore } from '../lib/store';
import { useNav } from '../lib/nav';
import { APP_INFO, telegramUrl } from '../lib/app-info';
import { estimateUsage } from '../lib/db';
import { formatBytes } from '../lib/assets';
import { openExternalLink, requestNotificationPermission, saveFile } from '../lib/desktop';
import { notifySystem } from '../lib/desktop';
import { playChime } from '../lib/audio';
import type { AccentName, AppData, Theme } from '../lib/types';
import { cn, formatDate } from '../lib/utils';

type Section = 'appearance' | 'study' | 'notifications' | 'data' | 'about';

const SHORTCUTS: { keys: string; action: string }[] = [
  { keys: 'Ctrl + N', action: 'New note' },
  { keys: 'Ctrl + Shift + N', action: 'New task' },
  { keys: 'Ctrl + S', action: 'Save now' },
  { keys: 'Ctrl + F', action: 'Focus search in the current view' },
  { keys: 'Ctrl + H', action: 'Find and replace in VSnote' },
  { keys: 'Ctrl + P', action: 'Export the open note as PDF' },
  { keys: 'Ctrl + Z / Ctrl + Shift + Z', action: 'Undo / redo in VSnote' },
  { keys: 'Ctrl + B', action: 'Collapse or expand the sidebar' },
  { keys: 'Ctrl + Shift + M', action: 'Toggle MiniNote' },
  { keys: 'Ctrl + 1 … 8', action: 'Jump to a section' },
  { keys: 'F11', action: 'Toggle fullscreen' },
  { keys: 'Esc', action: 'Leave focus mode (with confirmation)' },
];

const ACCENTS: { value: AccentName; label: string; color: string }[] = [
  { value: 'sage', label: 'Sage', color: '#366a5d' },
  { value: 'slate', label: 'Slate', color: '#3f5f7e' },
  { value: 'clay', label: 'Clay', color: '#8a5740' },
];

export const SettingsPage = () => {
  const { data, updateSettings, resetData, replaceData, flushSave } = useStore();
  const { navigate } = useNav();
  const toast = useToast();
  const [section, setSection] = useState<Section>('appearance');
  const [usage, setUsage] = useState({ usage: 0, quota: 0 });
  const [resetOpen, setResetOpen] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const { settings } = data;

  useEffect(() => {
    void estimateUsage().then(setUsage);
  }, [data]);

  const exportBackup = async () => {
    const payload = JSON.stringify(data, null, 2);
    const result = await saveFile(`hafez-backup-${formatDate(new Date()).replace(/\s/g, '-')}.json`, payload, [
      { name: 'Hafez backup', extensions: ['json'] },
    ]);
    if (result.saved) {
      updateSettings({ lastBackupAt: new Date().toISOString() });
      toast('Backup saved', 'success');
    } else if (result.error) {
      toast(result.error, 'danger');
    }
  };

  const importBackup = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as Partial<AppData>;
      if (!parsed || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.documents) || !parsed.settings) {
        toast('That file is not a Hafez backup.', 'danger');
        return;
      }
      replaceData(parsed as AppData);
      toast('Backup restored', 'success');
    } catch {
      toast('Could not read that backup file.', 'danger');
    }
  };

  return (
    <div className="page settings-page">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">Preferences</p>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Appearance, study defaults, notifications, your local data and the creator of Hafez.</p>
        </div>
      </header>

      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {(
            [
              { id: 'appearance', label: 'Appearance', icon: 'sun' },
              { id: 'study', label: 'Study & Pomodoro', icon: 'timer' },
              { id: 'notifications', label: 'Notifications', icon: 'bell' },
              { id: 'data', label: 'Data & backup', icon: 'shield' },
              { id: 'about', label: 'About / Creator', icon: 'info' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className={cn('settings-nav__item', section === item.id && 'is-active')}
              onClick={() => setSection(item.id)}
            >
              <Icon name={item.icon} size={16} />
              {item.label}
            </button>
          ))}
        </nav>

        <div className="settings-body">
          {section === 'appearance' ? (
            <>
              <Card>
                <CardHeader title="Theme" icon="sun" subtitle="Both themes are tuned for long reading sessions" />
                <Segmented
                  value={settings.theme}
                  ariaLabel="Theme"
                  onChange={(theme: Theme) => updateSettings({ theme })}
                  options={[
                    { value: 'light', label: 'Light', icon: 'sun' },
                    { value: 'dark', label: 'Dark', icon: 'moon' },
                    { value: 'system', label: 'System', icon: 'monitor' },
                  ]}
                />
                <div className="theme-previews">
                  <div className="theme-preview theme-preview--light">
                    <span className="theme-preview__bar" />
                    <span className="theme-preview__line" />
                    <span className="theme-preview__line short" />
                    <small>Light · warm paper</small>
                  </div>
                  <div className="theme-preview theme-preview--dark">
                    <span className="theme-preview__bar" />
                    <span className="theme-preview__line" />
                    <span className="theme-preview__line short" />
                    <small>Dark · charcoal</small>
                  </div>
                </div>
                <Field label="Accent colour">
                  <div className="accent-row">
                    {ACCENTS.map((accent) => (
                      <button
                        key={accent.value}
                        type="button"
                        className={cn('accent-swatch', settings.accent === accent.value && 'is-active')}
                        aria-label={accent.label}
                        onClick={() => updateSettings({ accent: accent.value })}
                      >
                        <span style={{ background: accent.color }} />
                        {accent.label}
                      </button>
                    ))}
                  </div>
                </Field>
              </Card>

              <Card>
                <CardHeader title="Comfort" icon="eye" subtitle="Readability and motion" />
                <Slider
                  label="Interface scale"
                  min={0.85}
                  max={1.3}
                  step={0.05}
                  value={settings.uiScale}
                  format={(value) => `${Math.round(value * 100)}%`}
                  onChange={(value) => updateSettings({ uiScale: value })}
                />
                <div className="settings-rows">
                  <Switch
                    checked={settings.reduceMotion}
                    onChange={(value) => updateSettings({ reduceMotion: value })}
                    label="Reduce motion"
                    description="Turns off transitions and animated feedback"
                  />
                  <Switch
                    checked={settings.sidebarCollapsed}
                    onChange={(value) => updateSettings({ sidebarCollapsed: value })}
                    label="Start with the sidebar collapsed"
                  />
                </div>
                <Field label="Your name (used in the greeting)">
                  <TextInput
                    value={settings.profileName}
                    placeholder="Optional"
                    onChange={(event) => updateSettings({ profileName: event.target.value })}
                  />
                </Field>
              </Card>
            </>
          ) : null}

          {section === 'study' ? (
            <>
              <Card>
                <CardHeader
                  title="Pomodoro defaults"
                  icon="timer"
                  subtitle="Used when you start a new session"
                  action={
                    <Button size="sm" variant="ghost" onClick={() => navigate('study')}>
                      Open Study
                    </Button>
                  }
                />
                <div className="form-grid form-grid--4">
                  <Field label="Study">
                    <TextInput
                      type="number"
                      min={1}
                      value={settings.pomodoro.studyMinutes}
                      onChange={(event) =>
                        updateSettings({
                          pomodoro: { ...settings.pomodoro, studyMinutes: Number(event.target.value) },
                        })
                      }
                    />
                  </Field>
                  <Field label="Short break">
                    <TextInput
                      type="number"
                      min={1}
                      value={settings.pomodoro.shortBreakMinutes}
                      onChange={(event) =>
                        updateSettings({
                          pomodoro: { ...settings.pomodoro, shortBreakMinutes: Number(event.target.value) },
                        })
                      }
                    />
                  </Field>
                  <Field label="Long break">
                    <TextInput
                      type="number"
                      min={1}
                      value={settings.pomodoro.longBreakMinutes}
                      onChange={(event) =>
                        updateSettings({
                          pomodoro: { ...settings.pomodoro, longBreakMinutes: Number(event.target.value) },
                        })
                      }
                    />
                  </Field>
                  <Field label="Cycles">
                    <TextInput
                      type="number"
                      min={1}
                      value={settings.pomodoro.cycles}
                      onChange={(event) =>
                        updateSettings({ pomodoro: { ...settings.pomodoro, cycles: Number(event.target.value) } })
                      }
                    />
                  </Field>
                </div>
                <div className="settings-rows">
                  <Switch
                    checked={settings.pomodoro.autoStart}
                    onChange={(value) => updateSettings({ pomodoro: { ...settings.pomodoro, autoStart: value } })}
                    label="Automatic phase transitions"
                  />
                  <Switch
                    checked={settings.pomodoro.sound}
                    onChange={(value) => updateSettings({ pomodoro: { ...settings.pomodoro, sound: value } })}
                    label="Sounds at phase changes"
                  />
                </div>
              </Card>

              <Card>
                <CardHeader title="MiniNote" icon="pin" subtitle="Defaults for the floating study window" />
                <Slider
                  label="Default opacity"
                  min={0.45}
                  max={1}
                  step={0.01}
                  value={settings.mini.opacity}
                  format={(value) => `${Math.round(value * 100)}%`}
                  onChange={(value) => updateSettings({ mini: { ...settings.mini, opacity: value } })}
                />
                <Slider
                  label="Text scale"
                  min={0.7}
                  max={1.6}
                  step={0.05}
                  value={settings.mini.fontScale}
                  format={(value) => `${Math.round(value * 100)}%`}
                  onChange={(value) => updateSettings({ mini: { ...settings.mini, fontScale: value } })}
                />
                <div className="settings-rows">
                  <Switch
                    checked={settings.mini.alwaysOnTop}
                    onChange={(value) => updateSettings({ mini: { ...settings.mini, alwaysOnTop: value } })}
                    label="Keep MiniNote above other windows"
                  />
                  <Switch
                    checked={settings.mini.autoScroll}
                    onChange={(value) => updateSettings({ mini: { ...settings.mini, autoScroll: value } })}
                    label="Auto-scroll by default (familiarity reading)"
                  />
                </div>
                <div className="row row--between">
                  <span className="small muted">Keyboard shortcut</span>
                  <span className="kbd">Ctrl + Shift + M</span>
                </div>
              </Card>
            </>
          ) : null}

          {section === 'notifications' ? (
            <Card>
              <CardHeader title="Reminders and alerts" icon="bell" />
              <div className="settings-rows">
                <Switch
                  checked={settings.notificationsEnabled}
                  onChange={(value) => updateSettings({ notificationsEnabled: value })}
                  label="Enable reminders"
                  description="Task reminders use system notifications when available"
                />
              </div>
              <div className="row wrap">
                <Button
                  variant="secondary"
                  icon="bell"
                  onClick={async () => {
                    const permission = await requestNotificationPermission();
                    toast(
                      permission === 'granted'
                        ? 'System notifications are allowed'
                        : permission === 'denied'
                          ? 'Notifications are blocked in system settings'
                          : `Notification permission: ${permission}`,
                      permission === 'granted' ? 'success' : 'warning',
                    );
                  }}
                >
                  Check permission
                </Button>
                <Button
                  variant="ghost"
                  icon="send"
                  onClick={() => {
                    playChime('reminder');
                    void notifySystem('Hafez', 'This is what a reminder looks like.');
                    toast('Test notification sent', 'accent');
                  }}
                >
                  Send a test
                </Button>
                <Button
                  variant="ghost"
                  icon="play"
                  onClick={() => {
                    playChime('end');
                    toast('Sound test', 'accent');
                  }}
                >
                  Test sound
                </Button>
              </div>
              <div className="info-note">
                <Icon name="info" size={15} />
                <span>
                  On Windows, reminders appear in the notification area even when Hafez is in the background. Nothing is
                  sent to a server — the reminder is scheduled locally.
                </span>
              </div>
              <div className="divider" />
              <div className="row row--between">
                <div>
                  <span className="small">Reminder behaviour</span>
                  <p className="tiny muted">Reminders fire once and stay marked in the task history.</p>
                </div>
                <Badge>{data.tasks.filter((task) => task.reminderAt).length} scheduled</Badge>
              </div>
            </Card>
          ) : null}

          {section === 'data' ? (
            <>
              <Card>
                <CardHeader title="Local storage" icon="shield" />
                <div className="data-rows">
                  <div>
                    <span className="small">Storage used by Hafez</span>
                    <p className="tiny muted">
                      {formatBytes(usage.usage)}
                      {usage.quota ? ` of ${formatBytes(usage.quota)} available to the app` : ''}
                    </p>
                  </div>
                  <div>
                    <span className="small">Content</span>
                    <p className="tiny muted">
                      {data.tasks.length} tasks · {data.documents.length} notes · {data.sessions.length} sessions ·{' '}
                      {data.files.length} files
                    </p>
                  </div>
                  <div>
                    <span className="small">Last backup</span>
                    <p className="tiny muted">
                      {settings.lastBackupAt ? formatDate(settings.lastBackupAt) : 'No backup taken yet'}
                    </p>
                  </div>
                </div>
                <div className="row wrap">
                  <Button variant="secondary" icon="download" onClick={() => void exportBackup()}>
                    Export backup (JSON)
                  </Button>
                  <Button variant="ghost" icon="upload" onClick={() => importRef.current?.click()}>
                    Restore backup
                  </Button>
                  <input
                    ref={importRef}
                    type="file"
                    accept="application/json,.json"
                    hidden
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = '';
                      if (file) void importBackup(file);
                    }}
                  />
                  <Button
                    variant="ghost"
                    icon="check"
                    onClick={() => void flushSave().then(() => toast('Everything is written to disk', 'success'))}
                  >
                    Save now
                  </Button>
                </div>
                <div className="info-note">
                  <Icon name="info" size={15} />
                  <span>
                    Backups contain tasks, notes, sessions, calendar entries and settings. Attachments stay inside the app
                    database and are not included in the JSON file.
                  </span>
                </div>
              </Card>

              <Card>
                <CardHeader title="Reset" icon="warning" subtitle="This cannot be undone — export a backup first" />
                <Button variant="danger" icon="trash" onClick={() => setResetOpen(true)}>
                  Delete all local data
                </Button>
              </Card>
            </>
          ) : null}

          {section === 'about' ? (
            <>
              <Card className="about-card">
                <div className="about-creator">
                  <span className="about-creator__mark">G</span>
                  <div>
                    <span className="section-title">Creator</span>
                    <h2 className="about-creator__name">{APP_INFO.creator}</h2>
                    <p className="small muted">Design and development</p>
                  </div>
                </div>
                <div className="about-rows">
                  <div className="about-row">
                    <span className="section-title">Telegram</span>
                    <div className="row">
                      <span className="about-value">{APP_INFO.telegramHandle}</span>
                      {telegramUrl() ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          icon="external"
                          onClick={() => {
                            const url = telegramUrl();
                            if (url) openExternalLink(url);
                          }}
                        >
                          Open
                        </Button>
                      ) : (
                        <Badge tone="warning">Not configured</Badge>
                      )}
                    </div>
                  </div>
                  <div className="about-row">
                    <span className="section-title">Application</span>
                    <span className="about-value">
                      {APP_INFO.name} · {APP_INFO.tagline}
                    </span>
                  </div>
                  <div className="about-row">
                    <span className="section-title">Version</span>
                    <span className="about-value">{APP_INFO.version}</span>
                  </div>
                  <div className="about-row">
                    <span className="section-title">Credits</span>
                    <span className="about-value about-value--text">{APP_INFO.credits}</span>
                  </div>
                  <div className="about-row">
                    <span className="section-title">Copyright</span>
                    <span className="about-value">{APP_INFO.copyright}</span>
                  </div>
                </div>
                <div className="info-note">
                  <Icon name="shield" size={15} />
                  <span>
                    Hafez works fully offline. Study material is never uploaded, there is no account and no telemetry. Data
                    remains on this device until you export it.
                  </span>
                </div>
              </Card>

              <Card>
                <CardHeader title="Keyboard shortcuts" icon="columns" />
                <div className="shortcut-grid">
                  {SHORTCUTS.map((shortcut) => (
                    <div key={shortcut.keys} className="shortcut-row">
                      <span className="kbd">{shortcut.keys}</span>
                      <span className="small">{shortcut.action}</span>
                    </div>
                  ))}
                </div>
                <p className="tiny muted">
                  Shortcuts are fixed in this release; the settings model already stores them so custom bindings can be
                  added later.
                </p>
              </Card>
            </>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={resetOpen}
        title="Delete all local data?"
        message="Every task, note, session and file will be removed from this device. Sample content will be restored. Export a backup first if you might need it."
        confirmLabel="Delete everything"
        danger
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          setResetOpen(false);
          void resetData().then(() => toast('Local data reset', 'success'));
        }}
      />

      <span className="sr-only" aria-live="polite">
        {usage.usage ? `Using ${formatBytes(usage.usage)}` : ''}
      </span>
    </div>
  );
};

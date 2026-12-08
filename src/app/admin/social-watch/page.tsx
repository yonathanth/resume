"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Plus, RefreshCw, Send, Trash2 } from "lucide-react";
import {
  addSocialWatchAccount,
  checkSocialWatchAccount,
  getSocialWatch,
  removeSocialWatchAccount,
  saveSocialWatchConfig,
  saveSocialWatchSecrets,
  setSocialWatchAccountActive,
  testSocialWatchTelegram,
  type SocialPlatform,
  type SocialWatchAccount,
  type SocialWatchCheck,
  type SocialWatchConfig,
  type SocialWatchState,
} from "@/lib/admin-api";
import { useCan } from "@/components/admin/AdminShell";
import { Badge, Button, Card, DataTable, INPUT, LABEL, Note, PageHeader, StatCard, Toggle, type Column } from "@/components/admin/ui";
import { errorText, formatNumber, formatRelative } from "@/lib/admin-format";

// Social watch: Telegram alerts when watched YouTube channels and Instagram
// accounts post, and when a new post is "taking off" compared with the
// creator's usual numbers. Everything is set up here: the Telegram bot and
// channel, the watch list, the Instagram connection and the alert rules.
// Tokens are write-only: the page only ever learns whether one is set.

const QUERY_KEY = ["admin", "social-watch"];
const PLATFORM_LABEL: Record<SocialPlatform, string> = { youtube: "YouTube", instagram: "Instagram" };

type Feedback = { tone: "info" | "warn"; text: string } | null;

function profileUrl(a: Pick<SocialWatchAccount, "platform" | "handle">) {
  if (a.platform === "instagram") return `https://www.instagram.com/${a.handle}/`;
  return a.handle.startsWith("UC") ? `https://www.youtube.com/channel/${a.handle}` : `https://www.youtube.com/${a.handle}`;
}

function checkText(name: string, r: SocialWatchCheck) {
  if (!r.ok) return { tone: "warn" as const, text: `${name}: ${r.error}` };
  if (r.seeded) return { tone: "info" as const, text: `${name} is now watched. Its existing posts were stored; only new ones will be announced.` };
  return { tone: "info" as const, text: r.newPosts ? `${name}: ${r.newPosts} new post${r.newPosts === 1 ? "" : "s"}, ${r.alerted} sent to Telegram.` : `${name}: nothing new.` };
}

// ---------------------------------------------------------------- status

/** `now` is when the data was loaded: render stays pure, and "stale" is judged against that load. */
function Status({ data, now }: { data: SocialWatchState; now: number }) {
  const { config, secrets, status, accounts } = data;
  const active = accounts.filter((a) => a.active);
  const failing = active.filter((a) => a.lastError);
  const paused = status.instagramPausedUntil && new Date(status.instagramPausedUntil).getTime() > now;
  const igCount = active.filter((a) => a.platform === "instagram").length;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Alerts" value={config.enabled ? "On" : "Off"} tone={config.enabled ? "good" : "neutral"} hint={config.enabled ? "Sending to Telegram" : "Nothing is sent"} />
        <StatCard label="Alerts sent (24h)" value={formatNumber(status.alertsToday)} />
        <StatCard
          label="Accounts watched"
          value={formatNumber(active.length)}
          tone={failing.length ? "warn" : "neutral"}
          hint={`${active.length - igCount} YouTube, ${igCount} Instagram${failing.length ? ` · ${failing.length} with errors` : ""}`}
        />
        <StatCard
          label="Instagram"
          value={!secrets.instagramAccessToken ? "Not connected" : paused ? "Paused" : "Connected"}
          tone={!secrets.instagramAccessToken ? "neutral" : paused ? "warn" : "good"}
          hint={secrets.instagramUsername ? `via @${secrets.instagramUsername}` : undefined}
        />
      </div>
      {secrets.unreadable && (
        <Note tone="warn">The saved tokens can&apos;t be read any more (the server&apos;s secret key changed). Paste the Telegram bot token and the Instagram token again.</Note>
      )}
      {paused && status.instagramPauseReason && (
        <Note tone="warn">
          Instagram checks are paused until {formatRelative(status.instagramPausedUntil)}: {status.instagramPauseReason}
        </Note>
      )}
      {config.enabled && status.lastTickAt && now - new Date(status.lastTickAt).getTime() > 5 * 60_000 && (
        <Note tone="warn">The watcher last ran {formatRelative(status.lastTickAt)}. Check that the API server is running.</Note>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Telegram

function TelegramCard({ data, canWrite, onSaved }: { data: SocialWatchState; canWrite: boolean; onSaved: () => void }) {
  const [token, setToken] = useState("");
  const [chatId, setChatId] = useState(data.config.telegramChatId);
  const [feedback, setFeedback] = useState<Feedback>(null);
  // Follow the saved channel when it changes on the server (adjusting state during render, not in an effect).
  const [savedChat, setSavedChat] = useState(data.config.telegramChatId);
  if (savedChat !== data.config.telegramChatId) {
    setSavedChat(data.config.telegramChatId);
    setChatId(data.config.telegramChatId);
  }

  const saveToken = useMutation({
    mutationFn: (value: string | null) => saveSocialWatchSecrets({ telegramBotToken: value }),
    onSuccess: (_r, value) => {
      setToken("");
      setFeedback({ tone: "info", text: value ? "Bot token saved." : "Bot token removed. Alerts stop until a new one is saved." });
      onSaved();
    },
    onError: (err) => setFeedback({ tone: "warn", text: errorText(err) }),
  });
  const test = useMutation({
    mutationFn: () => testSocialWatchTelegram(chatId.trim() || undefined),
    onSuccess: (r) => setFeedback({ tone: "info", text: `Test message sent to "${r.chatTitle}" (ID ${r.chatId}).` }),
    onError: (err) => setFeedback({ tone: "warn", text: errorText(err) }),
  });
  const saveChat = useMutation({
    mutationFn: () => saveSocialWatchConfig({ ...data.config, telegramChatId: chatId.trim() }),
    onSuccess: () => {
      setFeedback({ tone: "info", text: "Channel saved." });
      onSaved();
    },
    onError: (err) => setFeedback({ tone: "warn", text: errorText(err) }),
  });
  const toggle = useMutation({
    mutationFn: (enabled: boolean) => saveSocialWatchConfig({ ...data.config, enabled }),
    onSuccess: (_r, enabled) => {
      setFeedback({ tone: "info", text: enabled ? "Alerts are on. New posts are checked within a few minutes." : "Alerts are off." });
      onSaved();
    },
    onError: (err) => setFeedback({ tone: "warn", text: errorText(err) }),
  });

  const chatChanged = chatId.trim() !== data.config.telegramChatId;
  return (
    <Card
      title="Telegram"
      description="Where alerts are posted. Create a bot with @BotFather, add it to your channel as an admin, then save both here."
      actions={
        canWrite && (
          <Toggle
            checked={data.config.enabled}
            disabled={toggle.isPending}
            onChange={(v) => toggle.mutate(v)}
            label={data.config.enabled ? "Turn alerts off" : "Turn alerts on"}
          />
        )
      }
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div>
          <span className={LABEL}>Bot token</span>
          {data.secrets.telegramBotToken && !token ? (
            <div className="flex items-center gap-2">
              <Badge tone="good">Saved</Badge>
              <span className="text-xs text-neutral-500">Hidden. Paste a new one to replace it.</span>
            </div>
          ) : null}
          {canWrite && (
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (token.trim()) saveToken.mutate(token.trim());
              }}
            >
              <input
                type="password"
                autoComplete="off"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="123456789:AA..."
                className={INPUT}
              />
              <Button type="submit" size="sm" variant="primary" loading={saveToken.isPending && saveToken.variables !== null} disabled={!token.trim()}>
                Save
              </Button>
              {data.secrets.telegramBotToken && (
                <Button size="sm" variant="danger-outline" loading={saveToken.isPending && saveToken.variables === null} onClick={() => saveToken.mutate(null)}>
                  Remove
                </Button>
              )}
            </form>
          )}
        </div>
        <div>
          <label className={LABEL} htmlFor="sw-chat">
            Channel
          </label>
          <div className="flex gap-2">
            <input
              id="sw-chat"
              value={chatId}
              onChange={(e) => setChatId(e.target.value)}
              placeholder="-1001234567890 or @yourchannel"
              className={INPUT}
              disabled={!canWrite}
            />
            {canWrite && (
              <>
                <Button size="sm" loading={test.isPending} disabled={!data.secrets.telegramBotToken || !chatId.trim()} onClick={() => test.mutate()}>
                  <Send className="h-3.5 w-3.5" /> Test
                </Button>
                <Button size="sm" variant="primary" loading={saveChat.isPending} disabled={!chatChanged} onClick={() => saveChat.mutate()}>
                  Save
                </Button>
              </>
            )}
          </div>
          <p className="mt-1.5 text-xs text-neutral-500">The channel&apos;s ID, or @username for a public channel. &ldquo;Test&rdquo; sends a message so you can check.</p>
        </div>
      </div>
      {feedback && (
        <div className="mt-4">
          <Note tone={feedback.tone}>{feedback.text}</Note>
        </div>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- watch list

function AddAccount({ onDone }: { onDone: (f: Feedback) => void }) {
  const [platform, setPlatform] = useState<SocialPlatform>("youtube");
  const [handle, setHandle] = useState("");
  const add = useMutation({
    mutationFn: () => addSocialWatchAccount(platform, handle.trim()),
    onSuccess: (r) => {
      setHandle("");
      onDone(checkText(r.handle, r.check));
    },
    onError: (err) => onDone({ tone: "warn", text: errorText(err) }),
  });
  return (
    <form
      className="flex w-full flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (handle.trim()) add.mutate();
      }}
    >
      <label className="flex flex-col gap-1 text-xs font-semibold text-neutral-600">
        Platform
        <select value={platform} onChange={(e) => setPlatform(e.target.value as SocialPlatform)} className={`${INPUT} w-auto`}>
          <option value="youtube">YouTube</option>
          <option value="instagram">Instagram</option>
        </select>
      </label>
      <label className="flex min-w-[240px] flex-1 flex-col gap-1 text-xs font-semibold text-neutral-600">
        {platform === "youtube" ? "Channel @handle or link" : "Username or profile link"}
        <input
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          placeholder={platform === "youtube" ? "@AdviceWithErin" : "joblessaaron"}
          className={INPUT}
          required
        />
      </label>
      <Button type="submit" variant="primary" size="sm" loading={add.isPending} disabled={!handle.trim()}>
        <Plus className="h-3.5 w-3.5" /> Add
      </Button>
    </form>
  );
}

function WatchList({ data, canWrite, onChanged }: { data: SocialWatchState; canWrite: boolean; onChanged: () => void }) {
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const done = (f: Feedback) => {
    setFeedback(f);
    onChanged();
  };
  const check = useMutation({
    mutationFn: (a: SocialWatchAccount) => checkSocialWatchAccount(a.id),
    onSuccess: (r, a) => done(checkText(a.displayName ?? a.handle, r)),
    onError: (err) => done({ tone: "warn", text: errorText(err) }),
  });
  const toggle = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => setSocialWatchAccountActive(id, active),
    onSuccess: () => done(null),
    onError: (err) => done({ tone: "warn", text: errorText(err) }),
  });
  const remove = useMutation({
    mutationFn: (a: SocialWatchAccount) => removeSocialWatchAccount(a.id),
    onSuccess: (_r, a) => {
      setConfirmRemove(null);
      done({ tone: "info", text: `Stopped watching ${a.displayName ?? a.handle}.` });
    },
    onError: (err) => done({ tone: "warn", text: errorText(err) }),
  });

  const columns: Column<SocialWatchAccount>[] = [
    {
      key: "account",
      header: "Account",
      cell: (a) => (
        <div className="min-w-[180px]">
          <div className="flex items-center gap-1.5 font-semibold text-neutral-900">
            {a.displayName ?? a.handle}
            <a href={profileUrl(a)} target="_blank" rel="noopener noreferrer" className="text-neutral-400 hover:text-neutral-800" title="Open the profile">
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
          <div className="text-xs text-neutral-500">
            {PLATFORM_LABEL[a.platform]} · {a.handle}
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (a) =>
        !a.active ? (
          <Badge tone="neutral">Off</Badge>
        ) : a.lastError ? (
          <Badge tone="bad" title={a.lastError}>
            Error
          </Badge>
        ) : a.seeded ? (
          <Badge tone="good">Watching</Badge>
        ) : (
          <Badge tone="info">Not checked yet</Badge>
        ),
    },
    {
      key: "error",
      header: "Last error",
      cell: (a) => <span className="line-clamp-2 max-w-[280px] text-xs text-neutral-500">{a.active ? a.lastError : ""}</span>,
    },
    { key: "post", header: "Latest post", cell: (a) => <span className="text-xs text-neutral-600">{a.lastPostAt ? formatRelative(a.lastPostAt) : "–"}</span> },
    { key: "checked", header: "Checked", cell: (a) => <span className="text-xs text-neutral-600">{a.lastCheckedAt ? formatRelative(a.lastCheckedAt) : "Never"}</span> },
    { key: "alerts", header: "Alerts", className: "text-right tabular-nums", cell: (a) => formatNumber(a.alerts) },
    {
      key: "actions",
      header: "",
      cell: (a) =>
        canWrite ? (
          <div className="flex items-center justify-end gap-2">
            <Button size="sm" loading={check.isPending && check.variables?.id === a.id} disabled={!a.active || check.isPending} onClick={() => check.mutate(a)}>
              <RefreshCw className="h-3.5 w-3.5" /> Check now
            </Button>
            <Toggle checked={a.active} disabled={toggle.isPending} onChange={(active) => toggle.mutate({ id: a.id, active })} label={a.active ? "Pause" : "Resume"} />
            {confirmRemove === a.id ? (
              <>
                <Button size="sm" variant="danger" loading={remove.isPending} onClick={() => remove.mutate(a)}>
                  Remove
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmRemove(null)}>
                  Cancel
                </Button>
              </>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => setConfirmRemove(a.id)} title="Stop watching">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        ) : null,
    },
  ];

  return (
    <Card
      title="Watch list"
      description="Accounts checked for new posts. A new account's existing posts are stored without alerts; only posts after that are announced."
      padded={false}
    >
      {canWrite && (
        <div className="border-b border-neutral-200 px-4 py-3">
          <AddAccount onDone={done} />
        </div>
      )}
      {feedback && (
        <div className="px-4 pt-3">
          <Note tone={feedback.tone}>{feedback.text}</Note>
        </div>
      )}
      <DataTable
        columns={columns}
        rows={data.accounts}
        rowKey={(a) => a.id}
        emptyTitle="No accounts yet"
        emptyDescription="Add a YouTube channel or an Instagram account above."
      />
    </Card>
  );
}

// ---------------------------------------------------------------- Instagram

function InstagramCard({ data, canWrite, onSaved }: { data: SocialWatchState; canWrite: boolean; onSaved: () => void }) {
  const [token, setToken] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(null);
  const save = useMutation({
    mutationFn: (value: string | null) => saveSocialWatchSecrets({ instagramAccessToken: value }),
    onSuccess: (r) => {
      setToken("");
      setFeedback(r.instagramAccessToken ? { tone: "info", text: `Connected through @${r.instagramUsername}.` } : { tone: "info", text: "Instagram disconnected." });
      onSaved();
    },
    onError: (err) => setFeedback({ tone: "warn", text: errorText(err) }),
  });
  return (
    <Card
      title="Instagram connection"
      description="Instagram accounts are read through the official Graph API, using the Page token of the Facebook Page linked to our Instagram professional account."
    >
      <div className="space-y-3">
        {data.secrets.instagramAccessToken ? (
          <div className="flex items-center gap-2 text-sm">
            <Badge tone="good">Connected</Badge>
            {data.secrets.instagramUsername && <span className="text-neutral-700">via @{data.secrets.instagramUsername}</span>}
          </div>
        ) : (
          <Badge tone="neutral">Not connected</Badge>
        )}
        {canWrite && (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (token.trim()) save.mutate(token.trim());
            }}
          >
            <input
              type="password"
              autoComplete="off"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder={data.secrets.instagramAccessToken ? "Paste a new Page token to replace it" : "Page access token"}
              className={INPUT}
            />
            <Button type="submit" size="sm" variant="primary" loading={save.isPending && save.variables !== null} disabled={!token.trim()}>
              Connect
            </Button>
            {data.secrets.instagramAccessToken && (
              <Button size="sm" variant="danger-outline" loading={save.isPending && save.variables === null} onClick={() => save.mutate(null)}>
                Disconnect
              </Button>
            )}
          </form>
        )}
        <p className="text-xs text-neutral-500">
          Looking up other accounts needs the Meta app to have Advanced Access (Business Verification and App Review). Until then, Instagram checks pause and
          the channel gets one notice; YouTube is unaffected.
        </p>
        {feedback && <Note tone={feedback.tone}>{feedback.text}</Note>}
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- rules

function NumberField({ label, value, onChange, min, max, suffix, disabled }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; suffix: string; disabled: boolean }) {
  return (
    <label className="block">
      <span className={LABEL}>{label}</span>
      <div className="flex items-center gap-2">
        <input type="number" min={min} max={max} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} className={`${INPUT} w-24`} />
        <span className="text-xs text-neutral-500">{suffix}</span>
      </div>
    </label>
  );
}

function RulesCard({ data, canWrite, onSaved }: { data: SocialWatchState; canWrite: boolean; onSaved: () => void }) {
  const [draft, setDraft] = useState<SocialWatchConfig>(data.config);
  const [feedback, setFeedback] = useState<Feedback>(null);
  // Start again from the saved rules whenever they change on the server.
  const savedKey = JSON.stringify(data.config);
  const [seenKey, setSeenKey] = useState(savedKey);
  if (seenKey !== savedKey) {
    setSeenKey(savedKey);
    setDraft(data.config);
  }
  const save = useMutation({
    // Only the rules: on/off and the channel are saved by their own controls.
    mutationFn: () => saveSocialWatchConfig({ ...draft, enabled: data.config.enabled, telegramChatId: data.config.telegramChatId }),
    onSuccess: () => {
      setFeedback({ tone: "info", text: "Rules saved." });
      onSaved();
    },
    onError: (err) => setFeedback({ tone: "warn", text: errorText(err) }),
  });
  const set = <K extends keyof SocialWatchConfig>(key: K, value: SocialWatchConfig[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const setThreshold = (i: number, patch: Partial<{ hours: number; ratio: number }>) =>
    set(
      "hotThresholds",
      draft.hotThresholds.map((t, j) => (j === i ? { ...t, ...patch } : t)),
    );
  const dirty = JSON.stringify(draft) !== JSON.stringify(data.config);
  const disabled = !canWrite;

  return (
    <Card
      title="Alert rules"
      actions={
        canWrite && (
          <>
            <Button size="sm" variant="ghost" disabled={save.isPending} onClick={() => setDraft({ ...data.defaults, enabled: data.config.enabled, telegramChatId: data.config.telegramChatId })}>
              Use defaults
            </Button>
            <Button size="sm" variant="primary" loading={save.isPending} disabled={!dirty} onClick={() => save.mutate()}>
              Save rules
            </Button>
          </>
        )
      }
    >
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <NumberField label="Check YouTube every" value={draft.youtubePollMinutes} min={1} max={60} suffix="minutes" disabled={disabled} onChange={(v) => set("youtubePollMinutes", v)} />
        <NumberField label="Check each Instagram account every" value={draft.instagramCycleMinutes} min={5} max={240} suffix="minutes" disabled={disabled} onChange={(v) => set("instagramCycleMinutes", v)} />
        <NumberField label="Announce posts up to" value={draft.maxAgeHours} min={1} max={168} suffix="hours old" disabled={disabled} onChange={(v) => set("maxAgeHours", v)} />
        <NumberField label="Watch for taking off for" value={draft.trackHours} min={1} max={72} suffix="hours" disabled={disabled} onChange={(v) => set("trackHours", v)} />
      </div>
      <div className="mt-5">
        <span className={LABEL}>&ldquo;Taking off&rdquo; checkpoints</span>
        <p className="mb-2 text-xs text-neutral-500">
          A new post is announced again once, at any checkpoint, its views (YouTube) or likes + comments (Instagram) reach the given share of the creator&apos;s usual
          post (the median of their posts older than two days).
        </p>
        <div className="space-y-2">
          {draft.hotThresholds.map((t, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 text-sm text-neutral-700">
              <span>At</span>
              <input type="number" min={0.25} max={72} step={0.25} value={t.hours} disabled={disabled} onChange={(e) => setThreshold(i, { hours: Number(e.target.value) })} className={`${INPUT} w-20`} />
              <span>hours, at least</span>
              <input
                type="number"
                min={1}
                max={2000}
                value={Math.round(t.ratio * 100)}
                disabled={disabled}
                onChange={(e) => setThreshold(i, { ratio: Number(e.target.value) / 100 })}
                className={`${INPUT} w-20`}
              />
              <span>% of usual</span>
              {canWrite && (
                <Button size="sm" variant="ghost" onClick={() => set("hotThresholds", draft.hotThresholds.filter((_, j) => j !== i))} title="Remove checkpoint">
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          ))}
          {canWrite && draft.hotThresholds.length < 6 && (
            <Button size="sm" onClick={() => set("hotThresholds", [...draft.hotThresholds, { hours: 12, ratio: 1 }])}>
              <Plus className="h-3.5 w-3.5" /> Add checkpoint
            </Button>
          )}
          {draft.hotThresholds.length === 0 && <p className="text-xs text-neutral-500">No checkpoints: only new-post alerts are sent.</p>}
        </div>
      </div>
      {feedback && (
        <div className="mt-4">
          <Note tone={feedback.tone}>{feedback.text}</Note>
        </div>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- recent alerts

function RecentAlerts({ data }: { data: SocialWatchState }) {
  return (
    <Card title="Recent alerts" description="The last 30 posts announced in Telegram." padded={false}>
      {data.recent.length === 0 ? (
        <p className="px-5 py-4 text-sm text-neutral-500">No alerts yet.</p>
      ) : (
        <ul className="divide-y divide-neutral-100">
          {data.recent.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 font-semibold text-neutral-900 hover:underline">
                  <span className="truncate">{p.title || `${PLATFORM_LABEL[p.platform]} ${p.kind}`}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                </a>
                <div className="truncate text-xs text-neutral-500">
                  {p.account} · {PLATFORM_LABEL[p.platform]} {p.kind} · posted {formatRelative(p.publishedAt)}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {p.hotAlertedAt && <Badge tone="accent">Taking off</Badge>}
                {p.alertedAt && <Badge tone="info">New</Badge>}
                <span className="text-xs tabular-nums text-neutral-500">
                  {p.views != null ? `${formatNumber(p.views)} views` : p.likes != null || p.comments != null ? `${formatNumber((p.likes ?? 0) + (p.comments ?? 0))} likes + comments` : ""}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function AdminSocialWatchPage() {
  const canWrite = useCan("settings:write");
  const queryClient = useQueryClient();
  const { data, isPending, error, refetch, dataUpdatedAt } = useQuery({ queryKey: QUERY_KEY, queryFn: getSocialWatch, refetchInterval: 60_000 });
  const refresh = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Social watch"
        description="Telegram alerts when watched YouTube channels and Instagram accounts post, and when a new post is taking off."
        actions={
          <Button size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        }
      />
      {isPending ? (
        <div className="h-28 animate-pulse rounded-lg bg-neutral-100" />
      ) : error || !data ? (
        <Note tone="warn">{errorText(error, "Couldn't load Social watch.")}</Note>
      ) : (
        <>
          <Status data={data} now={dataUpdatedAt} />
          <TelegramCard data={data} canWrite={canWrite} onSaved={refresh} />
          <WatchList data={data} canWrite={canWrite} onChanged={refresh} />
          <RecentAlerts data={data} />
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <InstagramCard data={data} canWrite={canWrite} onSaved={refresh} />
            <RulesCard data={data} canWrite={canWrite} onSaved={refresh} />
          </div>
        </>
      )}
    </div>
  );
}

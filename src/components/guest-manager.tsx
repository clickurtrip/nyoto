'use client';
import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown, ClipboardPaste, Copy, Download, FileSpreadsheet, Keyboard, Loader2, Pencil, Plus, Search, Trash2, TriangleAlert, Upload } from 'lucide-react';
import { api } from '@/components/api-client';
import { Badge, Button, Card, EmptyState, Field, Input, ProgressBar, Select, inputClass } from '@/components/ui';
import { Modal } from '@/components/modal';
import { toast } from '@/components/toast';
import { formatPhone, normalizePhone } from '@/lib/phone';

export type GuestRow = {
  id: string;
  name: string;
  phone: string | null;
  pax: number;
  family: boolean;
  group: string | null;
  address: string | null;
  table: string | null;
  sent: boolean;
  opened: boolean;
  rsvp: 'pending' | 'yes' | 'no' | 'maybe';
  rsvpMode: 'on' | 'off' | null;
  asked: boolean;
  token: string;
};

type Draft = { name: string; phone: string; pax: number; family: boolean; group: string; address: string; table: string };
type AddRes = { added: number; skippedDuplicates: number; skippedOverCap: number; badPhones: number };

export function GuestManager({ eventId, cap, baseUrl, initial }: { eventId: string; cap: number; baseUrl: string; initial: GuestRow[] }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const [numberFilter, setNumberFilter] = useState<'' | 'none' | 'has'>('');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [addOpen, setAddOpen] = useState(false);
  const [edit, setEdit] = useState<GuestRow | null>(null);
  const [busy, setBusy] = useState(false);
  const groups = useMemo(() => [...new Set(initial.map((g) => g.group).filter(Boolean) as string[])].sort(), [initial]);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return initial.filter((g) => (!group || g.group === group) && (numberFilter !== 'none' || !g.phone) && (numberFilter !== 'has' || !!g.phone) && (!t || g.name.toLowerCase().includes(t) || (g.phone ?? '').includes(t.replace(/\D/g, '') || '§')));
  }, [initial, q, group, numberFilter]);
  const noNumberCount = useMemo(() => initial.filter((g) => !g.phone).length, [initial]);
  const allShownSelected = shown.length > 0 && shown.every((g) => sel.has(g.id));
  const headcount = initial.reduce((n, g) => n + (g.family ? 0 : g.pax), 0);

  async function remove(ids: string[]) {
    if (!confirm(`Remove ${ids.length} guest${ids.length === 1 ? '' : 's'}? Their invitation links will stop working.`)) return;
    setBusy(true);
    try {
      await api(`/api/events/${eventId}/guests`, { method: 'DELETE', json: { ids } });
      setSel(new Set());
      toast(`Removed ${ids.length} guest${ids.length === 1 ? '' : 's'}`);
      router.refresh();
    } catch (e) {
      toast((e as Error).message, 'err');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-56 flex-1">
            <div className="flex items-baseline gap-2">
              <span className="tabular font-display text-3xl text-night">{initial.length}</span>
              <span className="text-mute">of {cap} guests · {headcount} people</span>
            </div>
            <div className="mt-2 max-w-xs"><ProgressBar value={initial.length} max={cap} tone={initial.length >= cap ? 'gold' : 'rani'} /></div>
          </div>
          <Button variant="accent" onClick={() => setAddOpen(true)}>
            <Plus className="size-4" /> Add guests
          </Button>
        </div>
      </Card>

      {initial.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FileSpreadsheet className="size-6" />}
            title="Add your guest list"
            body="Upload an Excel or CSV file, paste a list of names, or type them in. Each guest gets their own invitation link."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="accent" onClick={() => setAddOpen(true)}><Upload className="size-4" /> Upload Excel or CSV</Button>
                <a href="/api/sample/guests.xlsx" className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-white px-5 text-[15px] font-semibold hover:bg-[#f6eef3]"><Download className="size-4" /> Sample file</a>
              </div>
            }
          />
        </Card>
      ) : (
        <Card>
          <div className="flex flex-wrap items-center gap-2 border-b border-line p-3 sm:p-4">
            <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:w-auto lg:flex-1">
              <label className="relative min-w-0 sm:flex-1 lg:max-w-xs">
                <span className="sr-only">Search guests</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or number" className={`${inputClass} pl-9`} />
              </label>
              {groups.length > 0 ? (
                <FilterSelect label="Filter by group" value={group} onChange={setGroup}>
                  <option value="">All groups</option>
                  {groups.map((g) => <option key={g} value={g}>{g}</option>)}
                </FilterSelect>
              ) : null}
              <FilterSelect label="Filter by WhatsApp number" value={numberFilter} onChange={(v) => setNumberFilter(v as '' | 'none' | 'has')}>
                <option value="">All numbers</option>
                <option value="none">No number ({noNumberCount})</option>
                <option value="has">Has a number ({initial.length - noNumberCount})</option>
              </FilterSelect>
            </div>
            <div className="ml-auto flex items-center gap-2">
              {sel.size > 0 ? (
                <Select aria-label="Reply question for the selected guests" value="" disabled={busy} className="w-auto"
                  onChange={async (e) => {
                    const mode = e.target.value as 'default' | 'on' | 'off'; if (!mode) return;
                    setBusy(true);
                    try {
                      await api(`/api/events/${eventId}/guests/rsvp-mode`, { method: 'POST', json: { ids: [...sel], mode } });
                      toast(mode === 'off' ? 'Reply question hidden for the selected guests' : mode === 'on' ? 'Reply question shown for the selected guests' : 'Selected guests follow the event setting');
                      setSel(new Set()); router.refresh();
                    } catch (e2) { toast((e2 as Error).message, 'err'); } finally { setBusy(false); }
                  }}>
                  <option value="">Reply question…</option>
                  <option value="off">Hide for selected</option>
                  <option value="on">Show for selected</option>
                  <option value="default">Follow event setting</option>
                </Select>
              ) : null}
              {sel.size > 0 ? (
                <Button variant="danger" size="sm" onClick={() => remove([...sel])} disabled={busy}>
                  <Trash2 className="size-4" /> Remove {sel.size}
                </Button>
              ) : null}
              <a href={`/api/events/${eventId}/export.xlsx`} className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-semibold hover:bg-[#f6eef3]"><Download className="size-4" /> Export</a>
            </div>
          </div>
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[15px]">
              <thead>
                <tr className="border-b border-line text-sm text-mute">
                  <th className="w-10 py-2.5 pl-4"><input type="checkbox" aria-label="Select all shown" checked={allShownSelected} onChange={(e) => setSel(e.target.checked ? new Set(shown.map((g) => g.id)) : new Set())} className="size-4 accent-[#d81b60]" /></th>
                  <th className="py-2.5 pr-3 font-medium">Name</th>
                  <th className="py-2.5 pr-3 font-medium">WhatsApp</th>
                  <th className="py-2.5 pr-3 font-medium">People</th>
                  <th className="py-2.5 pr-3 font-medium">Group</th>
                  <th className="py-2.5 pr-3 font-medium">Status</th>
                  <th className="w-24 py-2.5 pr-4" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((g) => (
                  <tr key={g.id} className="hover:bg-[#fcf6fa]">
                    <td className="py-2.5 pl-4"><input type="checkbox" aria-label={`Select ${g.name}`} checked={sel.has(g.id)} onChange={(e) => { const n = new Set(sel); if (e.target.checked) n.add(g.id); else n.delete(g.id); setSel(n); }} className="size-4 accent-[#d81b60]" /></td>
                    <td className="max-w-64 py-2.5 pr-3 font-medium"><span className="line-clamp-2">{g.name}</span></td>
                    <td className="tabular py-2.5 pr-3 text-ink">{g.phone ? formatPhone(g.phone) : <Badge tone="amber"><TriangleAlert className="size-3" /> No number</Badge>}</td>
                    <td className="tabular py-2.5 pr-3">{g.family ? <Badge tone="green">With Family (All)</Badge> : g.pax}</td>
                    <td className="py-2.5 pr-3 text-mute">{g.group ?? ''}</td>
                    <td className="py-2.5 pr-3">
                      <div className="flex flex-wrap gap-1">
                        {g.rsvp === 'yes' ? <Badge tone="green">Coming</Badge> : g.rsvp === 'no' ? <Badge tone="red">Can't come</Badge> : g.rsvp === 'maybe' ? <Badge tone="amber">Maybe</Badge> : g.opened ? <Badge tone="pink">Opened</Badge> : g.sent ? <Badge tone="blue">Sent</Badge> : <Badge>Not sent</Badge>}
                      </div>
                    </td>
                    <td className="py-2.5 pr-4">
                      <div className="flex justify-end gap-1">
                        <CopyLink url={`${baseUrl}/i/${g.token}`} />
                        <button aria-label={`Edit ${g.name}`} onClick={() => setEdit(g)} className="grid size-8 place-items-center rounded-lg text-mute hover:bg-[#f1e7ee] hover:text-ink"><Pencil className="size-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {shown.length === 0 ? <p className="py-10 text-center text-mute">No guests match your search.</p> : null}
        </Card>
      )}

      <AddGuestsModal open={addOpen} onClose={() => setAddOpen(false)} eventId={eventId} remaining={Math.max(0, cap - initial.length)} />
      <EditGuestModal guest={edit} onClose={() => setEdit(null)} eventId={eventId} onDelete={(id) => remove([id])} />
    </div>
  );
}

function FilterSelect({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <label className="relative sm:w-48 sm:shrink-0">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={`${inputClass} cursor-pointer appearance-none truncate pr-9`}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-mute" />
    </label>
  );
}

function CopyLink({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      aria-label="Copy invitation link"
      title="Copy invitation link"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          toast('Could not copy. Select the link and copy it by hand.', 'err');
        }
      }}
      className="grid size-8 place-items-center rounded-lg text-mute hover:bg-[#f1e7ee] hover:text-ink"
    >
      {done ? <Check className="size-4 text-mehendi" /> : <Copy className="size-4" />}
    </button>
  );
}

function EditGuestModal({ guest, onClose, eventId, onDelete }: { guest: GuestRow | null; onClose: () => void; eventId: string; onDelete: (id: string) => void }) {
  const router = useRouter();
  const [f, setF] = useState<{ name: string; phone: string; pax: number; family: boolean; group: string; address: string; table: string; rsvp: 'default' | 'on' | 'off' } | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [lastId, setLastId] = useState<string | null>(null);
  if (guest && guest.id !== lastId) {
    setLastId(guest.id);
    setF({ name: guest.name, phone: guest.phone ?? '', pax: guest.pax, family: guest.family, group: guest.group ?? '', address: guest.address ?? '', table: guest.table ?? '', rsvp: guest.rsvpMode ?? 'default' });
    setErr(null);
  }
  if (!guest || !f) return null;
  return (
    <Modal open onClose={onClose} title="Edit guest">
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          setErr(null);
          try {
            await api(`/api/events/${eventId}/guests/${guest.id}`, { method: 'PATCH', json: { name: f.name, phone: f.phone, pax: f.pax, family: f.family, group: f.group, address: f.address, table: f.table, rsvp: f.rsvp } });
            toast('Saved. If the name or number of people changed, make the invitations again.');
            router.refresh();
            onClose();
          } catch (e2) {
            setErr((e2 as Error).message);
          } finally {
            setSaving(false);
          }
        }}
      >
        <Field label="Name as it should appear on the card"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required maxLength={120} /></Field>
        <Field label="WhatsApp number" hint="10 digits for India, or include the country code"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} inputMode="tel" placeholder="98200 12345" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="People invited"><Input type="number" min={1} max={50} value={f.pax} disabled={f.family} onChange={(e) => setF({ ...f, pax: Math.max(1, Number(e.target.value) || 1) })} /></Field>
          <Field label="Group"><Input value={f.group} onChange={(e) => setF({ ...f, group: e.target.value })} maxLength={60} placeholder="Bride side" /></Field>
          <Field label="Postal address" hint="For printed labels. Optional."><textarea value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} maxLength={300} rows={3} className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[15px] focus:border-rani focus:outline-none focus:ring-2 focus:ring-rani/20" placeholder={'12 Hill Road\nBandra West, Mumbai 400050'} /></Field>
          <Field label="Table" hint="For seat cards. Optional."><Input value={f.table} onChange={(e) => setF({ ...f, table: e.target.value })} maxLength={40} placeholder="5" /></Field>
        </div>
        <FamilyBox checked={f.family} onChange={(v) => setF({ ...f, family: v })} />
        <Field label="Reply question" hint={'"Will you join us?" on this guest\'s invitation'}>
          <Select value={f.rsvp} onChange={(e) => setF({ ...f, rsvp: e.target.value as 'default' | 'on' | 'off' })}>
            <option value="default">Same as the event setting</option>
            <option value="on">Show it</option>
            <option value="off">Hide it</option>
          </Select>
        </Field>
        {err ? <p role="alert" className="text-sm font-medium text-[#a3202a]">{err}</p> : null}
        <div className="flex items-center justify-between gap-2 pt-1">
          <Button type="button" variant="danger" onClick={() => { onClose(); onDelete(guest.id); }}><Trash2 className="size-4" /> Remove</Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="accent" disabled={saving}>{saving ? <Loader2 className="size-4 animate-spin" /> : null} Save</Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

// ---------------- Adding guests ----------------

type Tab = 'file' | 'paste' | 'type';

function summarize(r: AddRes) {
  const parts = [`Added ${r.added} guest${r.added === 1 ? '' : 's'}`];
  if (r.skippedDuplicates) parts.push(`${r.skippedDuplicates} already in the list`);
  if (r.skippedOverCap) parts.push(`${r.skippedOverCap} not added because the package limit is reached`);
  if (r.badPhones) parts.push(`${r.badPhones} number${r.badPhones === 1 ? '' : 's'} could not be read, so those guests have no WhatsApp number yet`);
  return parts.join('. ') + '.';
}

function AddGuestsModal({ open, onClose, eventId, remaining }: { open: boolean; onClose: () => void; eventId: string; remaining: number }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('file');
  const [busy, setBusy] = useState(false);
  async function commit(items: Draft[], keepOpen = false) {
    setBusy(true);
    try {
      const r = await api<AddRes>(`/api/events/${eventId}/guests`, { method: 'POST', json: { guests: items.map((i) => ({ name: i.name, phone: i.phone, pax: i.pax, family: i.family, group: i.group, address: i.address, table: i.table })) } });
      toast(summarize(r), r.added ? 'ok' : 'err');
      router.refresh();
      if (r.added && !keepOpen) onClose();
      return r;
    } catch (e) {
      toast((e as Error).message, 'err');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Add guests" wide>
      <div role="tablist" aria-label="How to add guests" className="mb-5 grid grid-cols-3 gap-2">
        {([
          ['file', 'Excel or CSV', FileSpreadsheet],
          ['paste', 'Paste a list', ClipboardPaste],
          ['type', 'Type them in', Keyboard],
        ] as const).map(([k, label, Icon]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex flex-col items-center gap-1 rounded-xl border-2 px-2 py-3 text-sm font-semibold transition ${tab === k ? 'border-rani bg-rani-soft/60 text-night' : 'border-line text-mute hover:bg-[#faf3f7]'}`}>
            <Icon className="size-5" /> {label}
          </button>
        ))}
      </div>
      {remaining < 50 ? <p className="mb-4 rounded-lg bg-marigold-soft px-3 py-2 text-sm text-[#7a4f00]">Your package has room for {remaining} more guest{remaining === 1 ? '' : 's'}.</p> : null}
      {tab === 'file' ? <FileTab busy={busy} commit={commit} eventId={eventId} /> : tab === 'paste' ? <PasteTab busy={busy} commit={commit} /> : <TypeTab busy={busy} commit={commit} />}
    </Modal>
  );
}

type Commit = (items: Draft[], keepOpen?: boolean) => Promise<AddRes | undefined>;

const FAMILY_RE = /family|parivar|kutumb/i;

function toDraft(name: string, phone: string, pax: string, group: string, family = false, address = '', table = ''): Draft {
  return { name: name.trim(), phone: phone.trim(), pax: Math.max(1, Math.round(Number(pax) || 1)), family: family || FAMILY_RE.test(pax), group: group.trim(), address: address.trim(), table: table.trim() };
}

function FileTab({ busy, commit, eventId }: { busy: boolean; commit: Commit; eventId: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<{ headers: string[]; rows: string[][]; mapping: Record<string, number | null>; truncated: boolean; fileName: string } | null>(null);
  const [map, setMap] = useState<Record<string, number | null>>({});
  const [err, setErr] = useState<string | null>(null);

  async function pick(file: File) {
    setLoading(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`/api/events/${eventId}/guests/parse`, { method: 'POST', body: fd });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'That file could not be read');
      setData({ ...j, fileName: file.name });
      setMap(j.mapping);
    } catch (e) {
      setErr((e as Error).message);
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  const drafts = useMemo(() => {
    if (!data) return [];
    const get = (r: string[], i: number | null | undefined) => (i == null || i < 0 ? '' : r[i] ?? '');
    return data.rows.map((r) => toDraft(get(r, map.name), get(r, map.phone), get(r, map.pax), get(r, map.group), false, get(r, map.address), get(r, map.table))).filter((d) => d.name);
  }, [data, map]);
  const stats = useMemo(() => {
    let ok = 0, noPhone = 0, bad = 0;
    const seen = new Set<string>();
    let dup = 0;
    for (const d of drafts) {
      if (!d.phone) { noPhone++; continue; }
      const p = normalizePhone(d.phone);
      if (!p.ok) { bad++; continue; }
      if (seen.has(p.phone)) { dup++; continue; }
      seen.add(p.phone);
      ok++;
    }
    return { ok, noPhone, bad, dup };
  }, [drafts]);

  if (!data) {
    return (
      <div>
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) pick(f); }}
          className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-[#d9c4d3] bg-[#fcf6fa] px-6 py-10 text-center hover:border-rani"
        >
          {loading ? <Loader2 className="size-8 animate-spin text-rani" /> : <Upload className="size-8 text-rani" />}
          <span className="font-semibold">{loading ? 'Reading your file…' : 'Choose an Excel or CSV file'}</span>
          <span className="text-sm text-mute">or drop it here. Up to 5,000 rows.</span>
          <input ref={inputRef} type="file" accept=".xlsx,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); }} />
        </label>
        {err ? <p role="alert" className="mt-3 rounded-lg bg-[#fde7e9] px-3 py-2 text-sm font-medium text-[#a3202a]">{err}</p> : null}
        <p className="mt-4 text-sm text-mute">
          Needs a column for the guest's name. A WhatsApp number column is needed to send, and People and Group columns are optional. <a className="font-semibold text-rani-deep hover:underline" href="/api/sample/guests.xlsx">Download a sample file</a>.
        </p>
      </div>
    );
  }
  const opts = data.headers.map((h, i) => (<option key={i} value={i}>{h}</option>));
  const sel = (key: string, label: string, required?: boolean) => (
    <Field label={label + (required ? '' : ' (optional)')}>
      <Select value={map[key] ?? ''} onChange={(e) => setMap({ ...map, [key]: e.target.value === '' ? null : Number(e.target.value) })}>
        <option value="">{required ? 'Choose a column' : 'Not in my file'}</option>
        {opts}
      </Select>
    </Field>
  );
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 rounded-xl bg-[#faf3f7] px-3.5 py-2.5 text-sm">
        <span className="min-w-0 truncate"><b>{data.fileName}</b> · {data.rows.length} rows</span>
        <button className="shrink-0 font-semibold text-rani-deep hover:underline" onClick={() => setData(null)}>Choose another</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {sel('name', 'Guest name', true)}
        {sel('phone', 'WhatsApp number')}
        {sel('pax', 'Number of people (or "With Family")')}
        {sel('group', 'Group')}
        {sel('address', 'Address (for printed labels)')}
        {sel('table', 'Table (for seat cards)')}
      </div>
      <div className="scrollbar-thin max-h-56 overflow-auto rounded-xl border border-line">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-[#faf3f7] text-mute"><tr><th className="px-3 py-2 font-medium">Name</th><th className="px-3 py-2 font-medium">Number</th><th className="px-3 py-2 font-medium">People</th><th className="px-3 py-2 font-medium">Group</th></tr></thead>
          <tbody className="divide-y divide-line">
            {drafts.slice(0, 8).map((d, i) => {
              const p = d.phone ? normalizePhone(d.phone) : null;
              return (
                <tr key={i}>
                  <td className="px-3 py-1.5">{d.name}</td>
                  <td className="tabular px-3 py-1.5">{p ? (p.ok ? formatPhone(p.phone) : <span className="text-[#a3202a]">{d.phone} ({p.reason})</span>) : <span className="text-mute">none</span>}</td>
                  <td className="tabular px-3 py-1.5">{d.family ? 'With Family (All)' : d.pax}</td>
                  <td className="px-3 py-1.5 text-mute">{d.group}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2 text-sm">
        <Badge tone="green">{stats.ok} ready to send</Badge>
        {stats.noPhone ? <Badge tone="amber">{stats.noPhone} without a number</Badge> : null}
        {stats.bad ? <Badge tone="red">{stats.bad} numbers to fix</Badge> : null}
        {stats.dup ? <Badge>{stats.dup} repeated in the file</Badge> : null}
      </div>
      {data.truncated ? <p className="text-sm text-[#7a4f00]">Only the first 5,000 rows are used.</p> : null}
      {map.name == null ? <p className="text-sm font-medium text-[#a3202a]">Choose which column has the guest names.</p> : null}
      <div className="flex justify-end">
        <Button variant="accent" disabled={busy || map.name == null || drafts.length === 0} onClick={() => commit(drafts)}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : null} Add {drafts.length} guest{drafts.length === 1 ? '' : 's'}
        </Button>
      </div>
    </div>
  );
}

function PasteTab({ busy, commit }: { busy: boolean; commit: Commit }) {
  const [text, setText] = useState('');
  const drafts = useMemo(() => {
    return text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const parts = l.split(/\t|,|;|\|/).map((s) => s.trim());
        // Accept "Name, phone, people" in any order: the cell with 10+ digits is the phone, a small number is the people count.
        let name = '', phone = '', pax = '1', family = false;
        for (const p of parts) {
          if (/^\+?[\d\s-]{10,}$/.test(p)) phone = p;
          else if (/^\d{1,2}$/.test(p)) pax = p;
          else if (FAMILY_RE.test(p) && name) family = true;
          else if (!name) name = p;
        }
        return toDraft(name, phone, pax, '', family);
      })
      .filter((d) => d.name);
  }, [text]);
  return (
    <div className="space-y-4">
      <Field label="One guest per line" hint="Name, then the WhatsApp number, then how many people (optional)">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={9} className={`${inputClass} font-[inherit]`} placeholder={'Mr. & Mrs. Anil Sharma, 98200 12345, 4\nसुनीता वर्मा, 9876501234, 3\nRamesh Patel, 9898012345'} />
      </Field>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-mute">{drafts.length} guest{drafts.length === 1 ? '' : 's'} found</span>
        <Button variant="accent" disabled={busy || !drafts.length} onClick={() => commit(drafts)}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : null} Add {drafts.length || ''} guest{drafts.length === 1 ? '' : 's'}
        </Button>
      </div>
    </div>
  );
}

function TypeTab({ busy, commit }: { busy: boolean; commit: Commit }) {
  const [f, setF] = useState({ name: '', phone: '', pax: '1', family: false, group: '' });
  const nameRef = useRef<HTMLInputElement>(null);
  const [count, setCount] = useState(0);
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await commit([toDraft(f.name, f.phone, f.pax, f.group, f.family)], true);
        if (r?.added) {
          setCount((c) => c + 1);
          setF({ ...f, name: '', phone: '', pax: '1', family: false });
          nameRef.current?.focus();
        }
      }}
    >
      <Field label="Name as it should appear on the card"><Input ref={nameRef} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required maxLength={120} autoFocus placeholder="Mr. & Mrs. Anil Sharma" /></Field>
      <div className="grid gap-3 sm:grid-cols-[1.4fr_.7fr_1fr]">
        <Field label="WhatsApp number"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} inputMode="tel" placeholder="98200 12345" /></Field>
        <Field label="People"><Input type="number" min={1} max={50} value={f.pax} disabled={f.family} onChange={(e) => setF({ ...f, pax: e.target.value })} /></Field>
        <Field label="Group"><Input value={f.group} onChange={(e) => setF({ ...f, group: e.target.value })} maxLength={60} placeholder="Bride side" /></Field>
      </div>
      <FamilyBox checked={f.family} onChange={(v) => setF({ ...f, family: v })} />
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-mute">{count ? `${count} added in this session` : ''}</span>
        <Button type="submit" variant="accent" disabled={busy || !f.name.trim()}>{busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Add guest</Button>
      </div>
    </form>
  );
}

function FamilyBox({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-[#fcf6fa] p-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-4 accent-[#b0245f]" />
      <span>
        <span className="block text-sm font-semibold">Invite with family</span>
        <span className="block text-xs text-mute">The card says "With Family (All)" instead of a number, so you don't have to count.</span>
      </span>
    </label>
  );
}

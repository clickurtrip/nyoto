import { NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import Papa from 'papaparse';
import { eventGuard, jsonError } from '@/lib/api';

export const runtime = 'nodejs';

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 5000;

function cellText(v: ExcelJS.CellValue): string {
  if (v == null) return '';
  if (typeof v === 'object') {
    if ('richText' in v) return v.richText.map((r) => r.text).join('');
    if ('text' in v && typeof v.text === 'string') return v.text;
    if ('result' in v && v.result != null) return String(v.result);
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    return '';
  }
  return String(v);
}

const PATTERNS: Record<'name' | 'phone' | 'pax' | 'group' | 'address' | 'table', RegExp[]> = {
  name: [/^(guest\s*)?name$/i, /^full\s*name$/i, /invitee/i, /^guest$/i, /name|naam|नाम|નામ/i],
  phone: [/whats\s*app/i, /mobile|cell/i, /phone|contact|number|मोबाइल|ફોન/i],
  pax: [/^(pax|people|persons?|members?|count|guests)$/i, /pax|no\.?\s*of|family\s*size|persons?|members?|heads/i],
  group: [/^group$/i, /side|category|relation|tag|group/i],
  address: [/^(postal\s*|mailing\s*|full\s*)?address$/i, /address|addr|पता|સરનામ/i],
  table: [/^table(\s*(no\.?|number|#))?$/i, /table|seat/i],
};

function suggest(headers: string[]) {
  const used = new Set<number>();
  const out: Record<string, number | null> = { name: null, phone: null, pax: null, group: null, address: null, table: null };
  for (const field of ['address', 'table', 'name', 'phone', 'pax', 'group'] as const) {
    outer: for (const re of PATTERNS[field]) {
      for (let i = 0; i < headers.length; i++) {
        if (!used.has(i) && re.test(headers[i])) {
          out[field] = i;
          used.add(i);
          break outer;
        }
      }
    }
  }
  return out;
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await eventGuard(ctx.params, req);
  if (g.err) return g.err;
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonError('Choose a file to upload');
  }
  const file = form.get('file');
  if (!(file instanceof File)) return jsonError('Choose a file to upload');
  if (file.size > MAX_BYTES) return jsonError('That file is larger than 5 MB. Remove extra columns or images and try again.');
  const buf = Buffer.from(await file.arrayBuffer());
  const isZip = buf.length > 3 && buf[0] === 0x50 && buf[1] === 0x4b; // .xlsx is a zip file
  let table: string[][] = [];
  try {
    if (isZip) {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(buf as unknown as ArrayBuffer);
      const ws = wb.worksheets.find((w) => w.actualRowCount > 0) ?? wb.worksheets[0];
      if (!ws) return jsonError('That workbook has no sheets');
      ws.eachRow({ includeEmpty: false }, (row) => {
        const cells: string[] = [];
        for (let c = 1; c <= Math.max(row.cellCount, 1); c++) cells.push(cellText(row.getCell(c).value).trim());
        table.push(cells);
      });
    } else if (/\.xls$/i.test(file.name)) {
      return jsonError('Old .xls files are not supported. In Excel choose Save As, then Excel Workbook (.xlsx) or CSV.');
    } else {
      const text = buf.toString('utf8').replace(/^﻿/, '');
      const parsed = Papa.parse<string[]>(text, { skipEmptyLines: 'greedy' });
      table = parsed.data.map((r) => r.map((c) => String(c ?? '').trim()));
    }
  } catch {
    return jsonError('That file could not be read. Check it is an Excel (.xlsx) or CSV file.');
  }
  table = table.filter((r) => r.some((c) => c));
  if (table.length < 1) return jsonError('That file is empty');
  const width = Math.max(...table.map((r) => r.length));
  const norm = table.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ''));
  // First row is the header unless it looks like data (a phone number in it).
  const first = norm[0];
  const looksLikeData = first.some((c) => /^\+?\d[\d\s-]{8,}$/.test(c));
  const headers = looksLikeData ? first.map((_, i) => `Column ${i + 1}`) : first.map((c, i) => c || `Column ${i + 1}`);
  const rows = (looksLikeData ? norm : norm.slice(1)).slice(0, MAX_ROWS);
  const mapping = looksLikeData ? { name: 0, phone: first.findIndex((c) => /^\+?\d[\d\s-]{8,}$/.test(c)), pax: null, group: null } : suggest(headers);
  return NextResponse.json({ headers, rows, mapping, truncated: norm.length - (looksLikeData ? 0 : 1) > MAX_ROWS });
}

import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

type RegionItem = { id: string; name: string };
type PostalItem = { v: string; d: string; c: string; p: string; z: string };

const MIRRORS = [
  "https://emsifa.github.io/api-wilayah-indonesia/api",
  "https://raw.githubusercontent.com/emsifa/api-wilayah-indonesia/master/static/api",
  "https://www.emsifa.com/api-wilayah-indonesia/api",
];

const memCache = new Map<string, RegionItem[]>();
let localRows: PostalItem[] | null = null;

function norm(v: string): string {
  return String(v || "")
    .toUpperCase()
    .replace(/^(KABUPATEN|KAB\.|KOTA ADMINISTRASI|KOTA|KECAMATAN|KEC\.|KELURAHAN|KEL\.|DESA)\s+/g, "")
    .replace(/[^A-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getLocalRows(): PostalItem[] {
  if (localRows) return localRows;
  try {
    const p = path.join(process.cwd(), "data", "kodepos-indonesia.json");
    if (fs.existsSync(p)) {
      localRows = JSON.parse(fs.readFileSync(p, "utf8"));
      return localRows || [];
    }
  } catch {}
  return [];
}

async function fetchEmsifa(endpoint: string): Promise<RegionItem[]> {
  if (memCache.has(endpoint)) return memCache.get(endpoint) || [];
  for (const base of MIRRORS) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4000);
      const res = await fetch(base + endpoint, { cache: "force-cache", signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const clean = data.map((x: any) => ({ id: String(x.id), name: String(x.name) }));
        memCache.set(endpoint, clean);
        return clean;
      }
    } catch {}
  }
  return [];
}

function matchName(list: RegionItem[], query: string): RegionItem | undefined {
  const qUpper = query.toUpperCase().trim();
  const qNorm = norm(query);
  return (
    list.find((x) => x.name.toUpperCase().trim() === qUpper) ||
    list.find((x) => norm(x.name) === qNorm)
  );
}

function localHierarchyFallback(type: string, rawId: string, parentHint: string): RegionItem[] {
  const rows = getLocalRows();
  if (!rows.length) return [];
  const q = norm(rawId);
  const hint = norm(parentHint);

  if (type === "provinces") {
    return Array.from(new Set(rows.map((r) => r.p).filter(Boolean))).sort().map((name) => ({ id: name, name }));
  }
  if (type === "regencies") {
    const sub = rows.filter((r) => r.p === q || r.p.includes(q));
    return Array.from(new Set(sub.map((r) => r.c).filter(Boolean))).sort().map((name) => ({ id: name, name }));
  }
  if (type === "districts") {
    const sub = rows.filter((r) => (r.c === q || r.c.includes(q)) && (!hint || r.p === hint));
    return Array.from(new Set(sub.map((r) => r.d).filter(Boolean))).sort().map((name) => ({ id: name, name }));
  }
  if (type === "villages") {
    const sub = rows.filter((r) => (r.d === q || r.d.includes(q)) && (!hint || r.c === hint || r.p === hint));
    return Array.from(new Set(sub.map((r) => r.v).filter(Boolean))).sort().map((name) => ({ id: name, name }));
  }
  return [];
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = (searchParams.get("type") || "").trim();
  const rawId = (searchParams.get("id") || "").trim();
  const parentHint = (searchParams.get("parent") || "").trim();
  const rows = getLocalRows();

  if (type === "provinces") {
    const list = await fetchEmsifa("/provinces.json");
    return NextResponse.json(list.length ? list : localHierarchyFallback("provinces", "", ""));
  }

  if (!rawId) return NextResponse.json([]);
  const isNumeric = /^[0-9.]+$/.test(rawId);
  const qNorm = norm(rawId);

  if (type === "regencies") {
    let provId = isNumeric ? rawId.replace(/\./g, "") : "";
    if (!provId) {
      const provs = await fetchEmsifa("/provinces.json");
      const hit = matchName(provs, rawId);
      if (hit) provId = hit.id;
    }
    if (provId) {
      const list = await fetchEmsifa("/regencies/" + provId + ".json");
      if (list.length) return NextResponse.json(list);
    }
    return NextResponse.json(localHierarchyFallback("regencies", rawId, parentHint));
  }

  if (type === "districts") {
    let cityId = isNumeric ? rawId.replace(/\./g, "") : "";
    if (!cityId) {
      const provHint = parentHint || (rows.find((r) => r.c === qNorm)?.p || "");
      const provs = await fetchEmsifa("/provinces.json");
      const targetProvs = provHint ? provs.filter((p) => matchName([p], provHint)) : provs;
      for (const p of (targetProvs.length ? targetProvs : provs)) {
        const regs = await fetchEmsifa("/regencies/" + p.id + ".json");
        const hit = matchName(regs, rawId);
        if (hit) { cityId = hit.id; break; }
      }
    }
    if (cityId) {
      const list = await fetchEmsifa("/districts/" + cityId + ".json");
      if (list.length) return NextResponse.json(list);
    }
    return NextResponse.json(localHierarchyFallback("districts", rawId, parentHint));
  }

  if (type === "villages") {
    let distId = isNumeric ? rawId.replace(/\./g, "") : "";
    if (!distId) {
      const localHint = rows.find((r) => r.d === qNorm && (!parentHint || r.c === norm(parentHint) || r.p === norm(parentHint)));
      const provHint = localHint?.p || "";
      const cityHint = parentHint || localHint?.c || "";
      const provs = await fetchEmsifa("/provinces.json");
      const targetProvs = provHint ? provs.filter((p) => matchName([p], provHint)) : provs;
      for (const p of (targetProvs.length ? targetProvs : provs)) {
        const regs = await fetchEmsifa("/regencies/" + p.id + ".json");
        const targetRegs = cityHint ? regs.filter((r) => matchName([r], cityHint)) : regs;
        for (const r of (targetRegs.length ? targetRegs : regs)) {
          const dists = await fetchEmsifa("/districts/" + r.id + ".json");
          const hit = matchName(dists, rawId);
          if (hit) { distId = hit.id; break; }
        }
        if (distId) break;
      }
    }
    if (distId) {
      const list = await fetchEmsifa("/villages/" + distId + ".json");
      if (list.length) return NextResponse.json(list);
    }
    return NextResponse.json(localHierarchyFallback("villages", rawId, parentHint));
  }

  return NextResponse.json([]);
}
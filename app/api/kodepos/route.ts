import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

type PostalItem = { v: string; d: string; c: string; p: string; z: string };
let cachedList: PostalItem[] | null = null;

function norm(val: string | null | undefined): string {
  return (val || "")
    .toUpperCase()
    .replace(/^(KABUPATEN|KAB\.|KOTA ADMINISTRASI|KOTA|KECAMATAN|KEC\.|KELURAHAN|KEL\.|DESA)\s+/g, "")
    .replace(/[^A-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function loadPostalData(): PostalItem[] {
  if (cachedList) return cachedList;
  try {
    const filePath = path.join(process.cwd(), "data", "kodepos-indonesia.json");
    if (fs.existsSync(filePath)) {
      cachedList = JSON.parse(fs.readFileSync(filePath, "utf8"));
      return cachedList || [];
    }
  } catch {}
  return [];
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const village = norm(searchParams.get("village"));
  const district = norm(searchParams.get("district"));
  const city = norm(searchParams.get("city"));
  const province = norm(searchParams.get("province"));

  if (!village) return NextResponse.json({ postalCode: "" });

  const list = loadPostalData();
  let bestCode = "";
  let bestScore = -1;

  for (const item of list) {
    let score = 0;
    if (item.v === village) score += 6;
    else if (item.v.includes(village) || village.includes(item.v)) score += 2;
    else continue;

    if (district) {
      if (item.d === district) score += 5;
      else if (item.d.includes(district) || district.includes(item.d)) score += 1;
    }
    if (city) {
      if (item.c === city) score += 4;
      else if (item.c.includes(city) || city.includes(item.c)) score += 1;
    }
    if (province && item.p === province) score += 1;

    if (score > bestScore) {
      bestScore = score;
      bestCode = item.z;
    }
  }

  return NextResponse.json({ postalCode: bestScore >= 6 ? bestCode : "" });
}
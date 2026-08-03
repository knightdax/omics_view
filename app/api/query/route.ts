import { NextRequest, NextResponse } from "next/server";
import {
  COHORTS,
  MODALITIES,
  annotationPath,
  matrixPath,
  sourceUrl,
  type Cohort,
  type DatasetVersion,
  type Modality,
} from "../../../lib/mlomics";

export const runtime = "edge";
export const maxDuration = 60;

type MatrixRow = {
  feature: string;
  values: Array<number | null>;
};

type MatrixResult = {
  modality: Modality;
  path: string;
  url: string;
  sampleIds: string[];
  rows: MatrixRow[];
  missing: string[];
  bytesRead: number;
};

const versions = new Set<DatasetVersion>(["Top", "Aligned", "Original"]);
const modalityIds = new Set(MODALITIES.map((item) => item.id));

function parseNumber(value: string): number | null {
  if (!value || value === "NA" || value === "NaN" || value === "null") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

async function scanMatrix(
  cohort: Cohort,
  version: DatasetVersion,
  modality: Modality,
  features: string[],
): Promise<MatrixResult> {
  const path = matrixPath(cohort, version, modality);
  const url = sourceUrl(path);
  const response = await fetch(url, {
    headers: { Accept: "text/csv" },
    next: { revalidate: 60 * 60 * 24 * 7 },
  });

  if (!response.ok || !response.body) {
    throw new Error(`${modality} 数据读取失败（HTTP ${response.status}）`);
  }

  const wanted = new Map(features.map((feature) => [feature.toLocaleLowerCase(), feature]));
  const found = new Map<string, MatrixRow>();
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let sampleIds: string[] = [];
  let headerSeen = false;
  let bytesRead = 0;
  let done = false;

  const consumeLine = (rawLine: string) => {
    const line = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;
    if (!headerSeen) {
      headerSeen = true;
      const header = line.split(",");
      sampleIds = header.slice(1);
      return;
    }
    const comma = line.indexOf(",");
    if (comma < 1) return;
    const feature = line.slice(0, comma);
    const key = feature.toLocaleLowerCase();
    if (!wanted.has(key)) return;
    const values = line.slice(comma + 1).split(",").map(parseNumber);
    found.set(key, { feature, values });
  };

  while (!done) {
    const chunk = await reader.read();
    done = chunk.done;
    if (chunk.value) {
      bytesRead += chunk.value.byteLength;
      buffer += decoder.decode(chunk.value, { stream: !done });
    }
    let newline = buffer.indexOf("\n");
    while (newline >= 0) {
      consumeLine(buffer.slice(0, newline));
      buffer = buffer.slice(newline + 1);
      if (found.size === wanted.size) {
        await reader.cancel();
        done = true;
        buffer = "";
        break;
      }
      newline = buffer.indexOf("\n");
    }
  }
  if (buffer) consumeLine(buffer);

  const rows = features
    .map((feature) => found.get(feature.toLocaleLowerCase()))
    .filter((row): row is MatrixRow => Boolean(row));
  const missing = features.filter((feature) => !found.has(feature.toLocaleLowerCase()));

  return { modality, path, url, sampleIds, rows, missing, bytesRead };
}

async function loadAnnotations(cohort: Cohort, version: DatasetVersion) {
  const path = annotationPath(cohort, version);
  const url = sourceUrl(path);
  const response = await fetch(url, { next: { revalidate: 60 * 60 * 24 * 7 } });
  if (!response.ok) return null;
  const lines = (await response.text()).trim().split(/\r?\n/);

  if (cohort.task === "classification") {
    return {
      type: "labels" as const,
      path,
      url,
      labels: lines.slice(1).map((line) => line.trim()),
    };
  }

  return {
    type: "survival" as const,
    path,
    url,
    records: lines.slice(1).map((line) => {
      const [sampleId, eventObserved, survivalTimes] = line.split(",");
      return {
        sampleId,
        eventObserved: Number(eventObserved),
        survivalDays: Number(survivalTimes),
      };
    }).filter((row) => row.sampleId && Number.isFinite(row.survivalDays)),
  };
}

export async function POST(request: NextRequest) {
  const started = Date.now();
  try {
    const body = await request.json();
    const cohort = COHORTS.find((item) => item.id === String(body.cohort ?? "").toUpperCase());
    const version = body.version as DatasetVersion;
    const modalities = Array.isArray(body.modalities)
      ? [...new Set(body.modalities.filter((item: unknown): item is Modality => modalityIds.has(item as Modality)))]
      : [];
    const features = Array.isArray(body.features)
      ? [...new Set(body.features.map((item: unknown) => String(item).trim()).filter(Boolean))].slice(0, 8)
      : [];

    if (!cohort) return NextResponse.json({ error: "未知队列" }, { status: 400 });
    if (!versions.has(version)) return NextResponse.json({ error: "未知数据版本" }, { status: 400 });
    if (!modalities.length) return NextResponse.json({ error: "请至少选择一种组学" }, { status: 400 });
    if (!features.length) return NextResponse.json({ error: "请至少输入一个特征" }, { status: 400 });

    const [matrices, annotations] = await Promise.all([
      Promise.all(modalities.map((modality) => scanMatrix(cohort, version, modality, features))),
      loadAnnotations(cohort, version),
    ]);

    return NextResponse.json({
      cohort,
      version,
      requestedFeatures: features,
      matrices,
      annotations,
      elapsedMs: Date.now() - started,
      fetchedAt: new Date().toISOString(),
      provenance: {
        dataset: "AIBIC/MLOmics",
        repository: "https://huggingface.co/datasets/AIBIC/MLOmics",
        paper: "https://www.nature.com/articles/s41597-025-05235-x",
        license: "CC BY 4.0",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "查询失败";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

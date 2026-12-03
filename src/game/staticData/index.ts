import { StaticDataSchema } from "./types";

let globalStaticData: StaticDataSchema = {} as StaticDataSchema;

export function setStaticData(data: StaticDataSchema) {
  globalStaticData = data;
}

export function getStaticData<T = any>(path: string): T {
  return path
    .split(".")
    .reduce((obj: any, key) => obj?.[key], globalStaticData) as T;
}

/** Replace one value in the loaded static data, at a dotted path. */
export function setStaticDataPath(path: string, value: unknown) {
  const keys = path.split(".");
  const last = keys.pop()!;
  let node = globalStaticData as unknown as Record<string, unknown>;
  for (const k of keys) {
    if (!node[k] || typeof node[k] !== "object") node[k] = {};
    node = node[k] as Record<string, unknown>;
  }
  node[last] = value;
}

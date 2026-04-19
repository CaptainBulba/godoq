import { API_BASE, branch } from "./config.js";
import { TreeEntry } from "./types/tree.js";
let index: Map<string, string[]> | null = null;

async function fetchTree(): Promise<TreeEntry[]> {
  const url = `${API_BASE}/git/trees/${branch}?recursive=1`;
  const res = await fetch(url);

  if (!res.ok) {
    throw new Error(`Failed to fetch tree: ${res.status} - ${res.statusText}`);
  }
  const data = (await res.json()) as {
    tree: TreeEntry[];
  };

  return data.tree.filter(
    (entry) => entry.type === "blob" && entry.path.endsWith(".rst")
  );
}

export async function getIndex(): Promise<Map<string, string[]>> {
  if (index) return index;
  const entries = await fetchTree();

  index = new Map();

  for (const entry of entries) {
    const filename = entry.path.replace(".rst", "").split("/").pop()!;
    const paths = index.get(filename) || [];

    paths.push(entry.path.replace(".rst", ""));
    index.set(filename, paths);
  }

  return index;
}

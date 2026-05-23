const promptCache = new Map<string, string>();

export async function loadPrompt(name: string): Promise<string> {
  const cached = promptCache.get(name);
  if (cached) return cached;

  try {
    const res = await fetch(`/prompts/${name}.md`);
    if (!res.ok) throw new Error(`Prompt ${name} not found`);
    const text = await res.text();
    promptCache.set(name, text);
    return text;
  } catch {
    throw new Error(`Failed to load prompt: ${name}`);
  }
}

import { DEFAULT_PROMPT } from "@/types/maa";

interface PromptVars {
  pauta: string;
  fonte_conteudo1: string;
  idioma: string;
  pais: string;
  estilo: string;
}

export function buildPrompt(template: string | undefined, vars: PromptVars): string {
  const tpl = template && template.trim().length > 0 ? template : DEFAULT_PROMPT;
  return tpl
    .replace(/\{\{pauta\}\}/g, vars.pauta)
    .replace(/\{\{fonte_conteudo1\}\}/g, vars.fonte_conteudo1)
    .replace(/\{\{idioma\}\}/g, vars.idioma)
    .replace(/\{\{pais\}\}/g, vars.pais)
    .replace(/\{\{estilo\}\}/g, vars.estilo);
}

export function parseAiJson(text: string): { title: string; subtitle: string; content_html: string } {
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  const obj = JSON.parse(cleaned);
  return {
    title: String(obj.title || "").trim(),
    subtitle: String(obj.subtitle || "").trim(),
    content_html: String(obj.content_html || "").trim(),
  };
}

export interface Feed {
  id: string;
  name: string;
  url: string;
  active: boolean;
  interval_minutes: number;
  active_from: string;
  active_to: string;
  max_age_hours: number;
  topic: string;
  source_brand: string;
  category: string;
  items_per_run: number;
  pub_mode: "ai" | "source";
  img_mode: "source" | "ai" | "none";
  ai_provider: "gemini" | "openai";
  ai_model: string;
  style: string;
  lang: string;
  country: string;
  post_status: "published" | "draft" | "pending";
  auto_publish: boolean;
  portal_ids: string[];
  last_run_at: string | null;
  next_run_at: string | null;
  created_at: string;
}

export interface Article {
  id: string;
  feed_id: string | null;
  feed_name: string | null;
  source_url: string;
  source_domain: string | null;
  title: string;
  subtitle: string | null;
  content_html: string | null;
  image_url: string | null;
  category: string;
  topic: string | null;
  lang: string;
  country: string;
  ai_provider: string | null;
  ai_model: string | null;
  pub_mode: string;
  status: "published" | "draft" | "pending";
  word_count: number;
  collected_at: string;
  published_at: string;
}

export interface CollectionLog {
  id: string;
  feed_id: string | null;
  feed_name: string | null;
  event: "started" | "success" | "error" | "duplicate" | "no_news";
  message: string | null;
  article_id: string | null;
  created_at: string;
}

export interface AppSettings {
  gemini_api_key: string;
  openai_api_key: string;
  diffbot_token: string;
  default_ai_provider: string;
  default_gemini_model: string;
  default_openai_model: string;
  default_lang: string;
  default_country: string;
  default_style: string;
  default_img_mode: string;
  history_max: string;
  prompt_template: string;
  buffer_api_key: string;
  apify_token: string;
  apify_token_backup: string;
  apify_tiktok_actor: string;
  apify_instagram_actor: string;
}

export const DEFAULT_PROMPT = `(Pauta={{pauta}})
(fonte_conteudo1={{fonte_conteudo1}})
(tipo={{estilo}})
(estilo={{estilo}})

## Você é um jornalista que escreve notícias no idioma {{idioma}} do país {{pais}} com base em fontes recebidas. Pegue o conteúdo acima e produza uma matéria original e fácil de entender.

## Para a pauta e o conteúdo acima, elabore um título de cauda longa altamente chamativo e otimizado para SEO para o Google Discover.

## Escreva uma notícia original estruturada em título h1, subtítulo h2 e até 4 subtítulos h3. Escreva de forma fácil de compreender e otimizada para as pessoas lerem até o final.

## Comece com subtítulo h2, depois uma introdução/lead de 3 parágrafos curtos, depois os subtítulos h3 com o conteúdo.

## Cite a fonte no início do texto, ex: "conforme informação divulgada pelo [domínio da fonte]".

## Parágrafos curtos, de 150 a 250 caracteres cada.

## Em hipótese alguma coloque h1 no content_html.

## Use linguagem clara, acessível, termos fáceis de entender para pessoas que moram no {{pais}}.

## Para negritos use a tag html <b>, nunca use ** ou outro tipo de marcação.

## Retorne EXCLUSIVAMENTE JSON com as chaves: title, subtitle, content_html.
## content_html deve conter HTML (<h2>, <h3>, <p>, <b>, <em>), sem <html>, <body> ou <script>.

## RESPOSTA (JSON):
{
  "title": "...",
  "subtitle": "...",
  "content_html": "<p>...</p>"
}`;

export const DEFAULT_IMAGE_PROMPT = `Use the attached photograph as the absolute visual reference. Recreate the EXACT SAME scene as a new hyper-realistic photograph, but shot from a DIFFERENT camera angle / perspective / focal length{{angle_hint}}.

CRITICAL — you MUST faithfully preserve every visible detail from the reference:
- Same exact people: same faces, same skin tone, same hair color and hairstyle, same body type, same age, same expressions.
- Same exact clothing and uniforms: identical colors, identical patterns, identical sponsor logos, identical jersey numbers, identical text/letters, identical shoes, identical accessories (gloves, armbands, tattoos, jewelry).
- Same exact environment: same stadium / location, same crowd, same lighting conditions (day/night, color temperature), same advertising boards and brand logos visible, same field/ground surface.
- Same moment in time and same mood/action.

Only the camera viewpoint changes. Do NOT invent new people, new logos, new text or new clothing. Do NOT alter jersey numbers, names on the back, or sponsor logos. Keep all written text identical to the reference.

Scene context (news headline for additional context only): "{{prompt}}".
Style: {{style}}. Photojournalistic sports/news photography. Format: {{format}}. No watermark, no captions, no added text overlays.`;

export const DEFAULT_IMAGE_PROMPT_NO_REF = `Generate a hyper-realistic photograph illustrating this news headline: "{{prompt}}".
Style: {{style}}. Photojournalistic, no text overlays, no watermarks, no logos. Format: {{format}}.`;

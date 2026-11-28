// The SHAPE a dictation comes out in (Tom, 2026-11-28): "maybe we're recording
// and want the text to come out a certain way — an email, or some kind of
// markdown", and a grocery list that comes out as a list.
//
// Format is separate from style: style is the tone (formal … casual), format is
// the shape (paragraphs, a list, an email, Markdown, bullet notes). Any style
// goes with any format. Absent or unknown → "text", which is exactly what
// /dictate always produced, so no existing caller changes.
//
// Pure, like style.ts: the prompt builder, the route and tests import it.

export type DictateFormat = "text" | "list" | "email" | "markdown" | "bullets";

export const DICTATE_FORMATS: readonly DictateFormat[] = ["text", "list", "email", "markdown", "bullets"];

export const DEFAULT_DICTATE_FORMAT: DictateFormat = "text";

export function resolveDictateFormat(value: unknown): DictateFormat {
  return typeof value === "string" && (DICTATE_FORMATS as readonly string[]).includes(value)
    ? (value as DictateFormat)
    : DEFAULT_DICTATE_FORMAT;
}

/**
 * The prompt line for a format. "text" adds nothing: the house prompt already
 * describes it. The list shapes use "- " on purpose — the app reads those
 * lines as checklist items.
 */
export function formatLine(format: DictateFormat): string {
  switch (format) {
    case "text":
      return "";
    case "list":
      return (
        `Shape it as a LIST: one item per line, each line starting with "- ". Each item is short — ` +
        `the thing itself with its quantity or detail ("- 2 lb chicken thighs"), not a sentence. ` +
        `Items appear in the order spoken. Nothing before or after the list. `
      );
    case "email":
      return (
        `Shape it as an EMAIL: the first line is "Subject: " followed by a short subject; then a ` +
        `blank line; then the email. Open with a greeting and close with a sign-off that suit the ` +
        `style. Use the recipient's name only where it was spoken, and sign with the speaker's ` +
        `name only where it was spoken. Paragraphs for the body. `
      );
    case "markdown":
      return (
        `Shape it as MARKDOWN: a first line "# " with a short title for the topic; "## " headings ` +
        `where the content falls into sections; "- " bullets for lists and steps; **bold** for the ` +
        `few key terms. Output raw Markdown. `
      );
    case "bullets":
      return (
        `Shape it as BULLET NOTES: the content as short points, one per line starting with "- ", ` +
        `in the order spoken. Each point keeps its facts and drops the extra words. Nothing before ` +
        `or after the points. `
      );
  }
}

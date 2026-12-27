/** Plain text as editor paragraphs, so characters like "<" are never read as HTML. */
export const textToContent = (text: string) =>
  text
    .split(/\n+/)
    .filter((line) => line.trim())
    .map((line) => ({ type: "paragraph", content: [{ type: "text", text: line }] }));

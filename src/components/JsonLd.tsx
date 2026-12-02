// Structured data (schema.org JSON-LD) for search engines. Rendered on the
// server; every "<" is written as the JSON escape \u003c (six characters,
// not the character itself), so no value can close the script tag.
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

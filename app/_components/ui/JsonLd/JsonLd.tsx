/**
 * Structured data for search engines. The JSON is built from our own data,
 * and "<" is escaped so no value can close the script tag early.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

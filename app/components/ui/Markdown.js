import { markdownToHtml } from "@/lib/markdown";

export default function Markdown({ text, names, className = "" }) {
  return <div className={`md-body ${className}`} dangerouslySetInnerHTML={{ __html: markdownToHtml(text, names) }} />;
}

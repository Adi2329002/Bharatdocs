import type { JSONContent } from "@tiptap/react";
import { cn } from "@/lib/utils";

function Node({ node }: { node: JSONContent }) {
  const children = node.content?.map((child, index) => <Node key={index} node={child} />);
  switch (node.type) {
    case "text": {
      const color = node.marks?.find((mark) => mark.type === "textStyle")?.attrs?.color;
      const has = (type: string) => node.marks?.some((mark) => mark.type === type);
      return <span className={cn(has("bold") && "font-bold", has("italic") && "italic")} style={{ color }}>{node.text}</span>;
    }
    case "heading":
      return <div className={cn("font-semibold", node.attrs?.level === 1 ? "mb-2 text-[22px]" : "mb-1 mt-3 text-[15px]")}>{children}</div>;
    case "horizontalRule":
      return <div className="my-2 border-t border-current opacity-30" />;
    case "bulletList":
      return <div className="list-disc pl-5">{children}</div>;
    case "listItem":
      return <div className="list-item">{children}</div>;
    case "tableRow":
      return <div className="flex gap-4">{children}</div>;
    case "tableCell":
      return <div style={{ flex: node.attrs?.colwidth?.[0] ?? 1 }}>{children}</div>;
    default:
      return <div className="min-h-[1.4em] whitespace-pre-wrap">{children}</div>;
  }
}

/** A small picture of what a template really contains. */
export function TemplatePreview({ content }: { content: JSONContent[] }) {
  return (
    <span aria-hidden className="absolute left-0 top-0 block w-[400px] origin-top-left scale-[0.38] p-7 text-left text-[13px] leading-[1.4]">
      {content.map((node, index) => <Node key={index} node={node} />)}
    </span>
  );
}

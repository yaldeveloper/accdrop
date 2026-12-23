import Link from "next/link";
import { readMinutes, type Post } from "@/lib/blog";
import { fa, faDate } from "@/lib/format";

export function PostCard({ p }: { p: Post }) {
  return (
    <Link href={`/blog/${p.slug}`} className="bl-c">
      <small>{p.tags.join("، ")}</small><h2>{p.title}</h2><p>{p.excerpt}</p>
      <small>{faDate(p.createdAt, false)}، {fa(readMinutes(p.body))} دقیقه مطالعه</small>
    </Link>
  );
}

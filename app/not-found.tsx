import Link from "next/link";
import { EmptyState } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="wrap narrow err-pg"><EmptyState icon="search" title="این صفحه پیدا نشد" text="ممکن است نشانی تغییر کرده باشد یا این محصول دیگر عرضه نشود.">
      <div className="acts"><Link className="btn btn-main" href="/services">مشاهده سرویس‌ها</Link><Link className="btn btn-line" href="/">صفحه اصلی</Link></div></EmptyState></main>
  );
}

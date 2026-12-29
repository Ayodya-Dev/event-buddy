import Link from "next/link";
import { Container } from "./container";
import { site } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-border/60 py-10">
      <Container className="flex flex-col gap-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-medium text-foreground">{site.name}</p>
          <p className="text-xs">&copy; {new Date().getFullYear()} All rights reserved.</p>
        </div>
        <div className="flex items-center gap-5 text-xs">
          <Link href="/apply" className="hover:text-foreground">
            Award Registration
          </Link>
          <Link href="/track" className="hover:text-foreground">
            Track Status &amp; Upload Receipt
          </Link>
        </div>
      </Container>
    </footer>
  );
}

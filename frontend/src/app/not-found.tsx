import Link from "next/link";
import { Page, PageHeader } from "@/components/desk/page";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <Page>
      <PageHeader
        title="Bu adreste bir kayıt yok"
        lead="Bağlantı eskimiş ya da kayıt kaldırılmış olabilir. Ctrl K ile kayıtlarda arayabilirsin."
        actions={
          <Button variant="outline" nativeButton={false} render={<Link href="/" />}>
            Masaya dön
          </Button>
        }
      />
    </Page>
  );
}

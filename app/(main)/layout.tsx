import { Footer, SidebarLayout } from "@/app/_components/global";
import SidebarServer from "@/app/_components/global/SidebarServer";
import NavbarServer from "@/app/_components/global/NavbarServer";

export default function PagesLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarLayout
      sidebar={<SidebarServer />}
      navbar={<NavbarServer />}
      footer={<Footer />}
    >
      {children}
    </SidebarLayout>
  );
}

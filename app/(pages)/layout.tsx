import SidebarLayout from "@/components/global/SidebarLayout";
import NavbarServer from "@/components/global/NavbarServer";

export default function PagesLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarLayout navbar={<NavbarServer />}>
      {children}
    </SidebarLayout>
  );
}

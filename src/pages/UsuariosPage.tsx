import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import UsersManager from "@/components/UsersManager";

export default function UsuariosPage() {
  return (
    <div className="min-h-screen bg-background flex p-10">
      <Sidebar />
      <main className="flex-1 ml-32 overflow-x-hidden">
        <Header />
        <div className="mt-8">
          <UsersManager />
        </div>
        <Footer />
      </main>
    </div>
  );
}

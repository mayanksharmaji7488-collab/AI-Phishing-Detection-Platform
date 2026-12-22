import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import ChatWidget from "../chat/ChatWidget";

export default function MainLayout() {
  return (
    <div className="flex h-screen overflow-hidden bg-[#f5f7fb] dark:bg-slate-950">
      <div className="hidden md:block">
        <Sidebar />
      </div>

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Navbar />

        <div className="flex-1 overflow-y-auto p-5 sm:p-8">
          <Outlet />
        </div>
      </main>

      <ChatWidget />
    </div>
  );
}

import Sidebar from "./components/Sidebar";
import Dashboard from "./components/Dashboard";

export default function Page() {
  return (
    <div className="shell">
      <div className="shell-grid" aria-hidden="true" />
      <Sidebar />
      <Dashboard />
    </div>
  );
}

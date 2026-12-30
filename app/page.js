import AuthGate from "./components/AuthGate";

export default function Page() {
  return (
    <div className="shell">
      <div className="shell-grid" aria-hidden="true" />
      <AuthGate />
    </div>
  );
}

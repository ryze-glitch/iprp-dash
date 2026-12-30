import AuthGate from "./components/AuthGate";

export default function Page() {
  return (
    <div className="shell">
      <AuthGate />
    </div>
  );
}

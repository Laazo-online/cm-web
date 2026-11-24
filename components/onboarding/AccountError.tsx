import { WelcomeActions } from "./WelcomeActions";
export function AccountError({ message }: { message: string }) {
  return (
    <main className="min-h-screen bg-(--fern-800) p-8 text-(--paper-dim)">
      <div role="alert">{message}</div>
      <WelcomeActions available={false} />
    </main>
  );
}

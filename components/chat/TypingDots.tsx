export function TypingDots({ preview = false }: { preview?: boolean }) {
  return (
    <span aria-hidden="true" className="inline-flex items-center gap-[0.5em]" style={{ fontSize: preview ? 5 : 6 }}>
      {[0, 1, 2].map(index => (
        <span key={index} className="size-[1em] rounded-full bg-current opacity-50 chat-typing-dot"
          style={{ animationDelay: `${index * 160}ms` }} />
      ))}
    </span>
  );
}
